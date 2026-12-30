// Encrypted backup of a JAwL project: database rows, logins and photos.
//   node ops/backup.mjs save            reads the project, writes one encrypted file
//   node ops/backup.mjs check FILE      opens a file and checks every photo
//   node ops/backup.mjs restore FILE    fills a NEW, EMPTY project at the same migration
// Setup and limits: docs/BACKUP.md. Needs `npm install --no-save pg`, not Docker.
// The structure is not in the file: it comes from supabase/migrations.
import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
  scryptSync,
} from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { createInterface } from "node:readline";
import { gunzipSync, gzipSync } from "node:zlib";

const magic = Buffer.from("JAWLBK1\n");
const sha = (data) => createHash("sha256").update(data).digest("hex");
const quote = (name) => '"' + name.replaceAll('"', '""') + '"';
const stop = (text) => {
  throw Error(text);
};

/** Reads one line. Secrets are not shown and are never taken from arguments. */
async function ask(prompt, variable, hidden = true) {
  if (process.env.JAWL_BACKUP_TEST) return process.env[variable];
  const line = createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  const answer = new Promise((done) => line.question(prompt, done));
  if (hidden) line._writeToOutput = () => {};
  const text = (await answer).trim();
  line.close();
  if (hidden) process.stdout.write("\n");
  return text;
}
const lock = (passphrase, salt) =>
  scryptSync(passphrase, salt, 32, { N: 131072, r: 8, p: 1, maxmem: 2 ** 28 });
function encrypt(text, passphrase) {
  const [salt, iv] = [randomBytes(16), randomBytes(12)];
  const cipher = createCipheriv("aes-256-gcm", lock(passphrase, salt), iv);
  cipher.setAAD(magic);
  const body = Buffer.concat([cipher.update(gzipSync(text)), cipher.final()]);
  return Buffer.concat([magic, salt, iv, cipher.getAuthTag(), body]);
}
function decrypt(file, passphrase) {
  if (!file.subarray(0, 8).equals(magic)) stop("This is not a JAwL backup.");
  const part = (from, to) => file.subarray(from, to);
  const cipher = createDecipheriv(
    "aes-256-gcm",
    lock(passphrase, part(8, 24)),
    part(24, 36),
  );
  cipher.setAAD(magic);
  cipher.setAuthTag(part(36, 52));
  try {
    return gunzipSync(Buffer.concat([cipher.update(part(52)), cipher.final()]));
  } catch {
    stop("Wrong passphrase, or the file was changed.");
  }
}

async function connect() {
  let pg;
  try {
    pg = createRequire(import.meta.url)("pg");
  } catch {
    stop("Run first: npm install --no-save pg");
  }
  console.log(
    "In the project's dashboard choose Connect, then Session pooler.",
  );
  const address = await ask(
    "Connection string, with [YOUR-PASSWORD] left in it: ",
    "JAWL_DB_URL",
    false,
  );
  const password = await ask(
    "Database password (hidden): ",
    "JAWL_DB_PASSWORD",
  );
  const url = new URL(address.replace(/\[YOUR-[A-Z-]*PASSWORD\]/, "x"));
  const local = url.hostname === "127.0.0.1";
  // Without the project's certificate another server could pose as the database.
  const certificate = local
    ? ""
    : await ask(
        "Path of the downloaded SSL certificate: ",
        "JAWL_DB_CERT",
        false,
      );
  // Every value stays the text PostgreSQL wrote, so nothing is rounded.
  const types = { getTypeParser: () => (value) => value };
  const db = new pg.Client({
    host: url.hostname,
    port: url.port || 5432,
    user: decodeURIComponent(url.username),
    password,
    database: url.pathname.slice(1) || "postgres",
    ssl: local
      ? false
      : { ca: readFileSync(certificate), rejectUnauthorized: true },
    types,
  });
  await db.connect();
  await db.query(
    "set datestyle='ISO,MDY'; set timezone='UTC'; set bytea_output='hex'",
  );
  return {
    db,
    project: local
      ? "local"
      : (/postgres\.([a-z0-9]+)/.exec(url.username)?.[1] ??
        url.hostname.split(".")[1]),
  };
}
async function storage(project) {
  const base = process.env.JAWL_BACKUP_TEST
    ? process.env.JAWL_URL
    : `https://${project}.supabase.co`;
  const key = await ask(
    "Secret key of the project, for the photos (hidden): ",
    "JAWL_SECRET_KEY",
  );
  const call = (path, init = {}) =>
    fetch(`${base}/storage/v1/object/${path}`, {
      ...init,
      headers: { apikey: key, Authorization: "Bearer " + key, ...init.headers },
    });
  const at = (o) =>
    [o.bucket, ...o.name.split("/")].map(encodeURIComponent).join("/");
  return {
    async get(o) {
      const r = await call("authenticated/" + at(o));
      return r.ok
        ? Buffer.from(await r.arrayBuffer())
        : stop(`Photo not read (${r.status}): ${o.name}`);
    },
    async put(o) {
      const r = await call(at(o), {
        method: "POST",
        headers: {
          "content-type": o.type,
          "cache-control": "max-age=0",
          "x-upsert": "true",
        },
        body: Buffer.from(o.data, "base64"),
      });
      if (!r.ok) stop(`Photo not written (${r.status}): ${o.name}`);
    },
  };
}

/** Tables with data that belongs to the community, never the services' own history. */
const tables = async (db) =>
  (
    await db.query(`select n.nspname as schema, c.relname as name,
      json_agg(json_build_object('name',a.attname,'type',format_type(a.atttypid,a.atttypmod)) order by a.attnum)::text as columns
     from pg_class c join pg_namespace n on n.oid=c.relnamespace
     join pg_attribute a on a.attrelid=c.oid and a.attnum>0 and not a.attisdropped and a.attgenerated=''
     where c.relkind='r' and (n.nspname in ('public','auth','storage') or n.nspname like 'jawl%')
      and (n.nspname,c.relname) not in (('auth','schema_migrations'),('storage','migrations'))
     group by 1,2 order by 1,2`)
  ).rows.map((t) => ({
    ...t,
    columns: JSON.parse(t.columns),
    full: `${quote(t.schema)}.${quote(t.name)}`,
  }));
async function rows(db, t, columns = t.columns) {
  const list = columns.map((c) => `${quote(c.name)}::text`).join(",");
  const { rows } = await db.query({
    text: `select ${list} from ${t.full}`,
    rowMode: "array",
  });
  // A stable order, so equal content always gives an equal digest.
  return rows.map((r) => JSON.stringify(r)).sort();
}
const version = async (db) =>
  Number(
    (
      await db.query(
        "select max(version)::text as v from public.schema_migrations",
      )
    ).rows[0].v,
  );

async function save() {
  const { db, project } = await connect();
  // One moment in time for all tables, and no way to write.
  await db.query("begin isolation level repeatable read read only");
  const data = {
    made: new Date().toISOString(),
    project,
    version: await version(db),
    tables: [],
    sequences: [],
    objects: [],
  };
  for (const t of await tables(db))
    data.tables.push({
      schema: t.schema,
      name: t.name,
      columns: t.columns,
      rows: await rows(db, t),
    });
  data.sequences = (
    await db.query(`select schemaname as schema, sequencename as name, last_value::text as value from pg_sequences
     where (schemaname in ('public','auth') or schemaname like 'jawl%') and last_value is not null`)
  ).rows;
  const objects = (
    await db.query(
      "select bucket_id as bucket, name, coalesce(metadata->>'mimetype','application/octet-stream') as type from storage.objects order by 1,2",
    )
  ).rows;
  await db.query("commit");
  await db.end();
  const files = objects.length ? await storage(project) : null;
  for (const o of objects) {
    const bytes = await files.get(o);
    data.objects.push({
      ...o,
      sha: sha(bytes),
      data: bytes.toString("base64"),
    });
  }
  const passphrase = await ask(
    "New passphrase, 12 characters or more (hidden): ",
    "JAWL_PASSPHRASE",
  );
  if (passphrase.length < 12) stop("The passphrase is too short.");
  if (passphrase !== (await ask("Repeat it (hidden): ", "JAWL_PASSPHRASE")))
    stop("The passphrases differ.");
  const text = JSON.stringify(data);
  const file = encrypt(text, passphrase);
  if (decrypt(file, passphrase).toString() !== text)
    stop("The encrypted copy could not be read back.");
  const name =
    process.argv[3] ??
    `JAwL-${project}-${data.made.slice(0, 16).replaceAll(/[:T]/g, "-")}.jawlbackup`;
  writeFileSync(name, file, { flag: "wx" });
  summary(data);
  console.log(`BACKUP OK\nFile: ${name}\nSHA-256: ${sha(file)}`);
}
function summary(data) {
  const count = (schema, name) =>
    data.tables.find((t) => t.schema === schema && t.name === name)?.rows
      .length ?? 0;
  console.log(
    `Project ${data.project}, ${data.made}, migration ${data.version}. Logins ${count("auth", "users")}, ` +
      `reports ${count("public", "reports")}, ledger entries ${count("public", "ledger")}, ` +
      `tables ${data.tables.length}, photos ${data.objects.length}.`,
  );
}
async function open() {
  if (!process.argv[3]) stop("Name the backup file.");
  const data = JSON.parse(
    decrypt(
      readFileSync(process.argv[3]),
      await ask("Passphrase (hidden): ", "JAWL_PASSPHRASE"),
    ),
  );
  for (const o of data.objects)
    if (sha(Buffer.from(o.data, "base64")) !== o.sha)
      stop("Damaged photo: " + o.name);
  return data;
}

async function restore() {
  const data = await open();
  summary(data);
  const { db, project } = await connect();
  if (project !== "local" && project === data.project)
    stop("This is the project the backup came from. Nothing was changed.");
  if ((await version(db)) !== data.version)
    stop(`The new project must be at migration ${data.version}.`);
  const target = await tables(db);
  const used = await db.query(
    "select (select count(*) from auth.users)+(select count(*) from storage.objects)+(select count(*) from public.ledger) as n",
  );
  if (used.rows[0].n !== "0")
    stop("The target is not empty. Nothing was changed.");
  const files = data.objects.length ? await storage(project) : null;
  if (
    !process.env.JAWL_BACKUP_TEST &&
    (await ask(`Type ${project} to fill it: `, "", false)) !== project
  )
    stop("Cancelled.");
  await db.query("begin");
  // The rows already passed every rule once. Triggers would issue rewards again.
  await db.query("set local session_replication_role=replica");
  const known = new Map(target.map((t) => [t.full, t]));
  const plan = data.tables.map((t) => {
    const full = `${quote(t.schema)}.${quote(t.name)}`;
    const found = known.get(full);
    if (!found && t.rows.length) stop("Missing table: " + full);
    const missing = t.columns.filter(
      (c, i) =>
        !found?.columns.some((x) => x.name === c.name) &&
        t.rows.some((r) => JSON.parse(r)[i] !== null),
    );
    if (missing.length)
      stop(`Missing column in ${full}: ${missing.map((c) => c.name)}`);
    return { ...t, full, found };
  });
  // Photo rows are created by the upload below, because Storage names its own files.
  const photos = plan.find(
    (t) => t.schema === "storage" && t.name === "objects",
  );
  for (const t of plan) {
    if (!t.found || t === photos) continue;
    // The migrations put a few rows in the application's tables and create the
    // buckets. The services' own tables are empty in a new project.
    const own = t.schema !== "auth" && t.schema !== "storage";
    if (own) await db.query(`delete from ${t.full}`);
    const use = t.columns
      .map((c, i) => ({ ...c, i }))
      .filter((c) => t.found.columns.some((x) => x.name === c.name));
    for (let from = 0; from < t.rows.length; from += 500) {
      const part = t.rows.slice(from, from + 500).map((r) => JSON.parse(r));
      await db.query(
        `insert into ${t.full}(${use.map((c) => quote(c.name))}) overriding system value select ${use.map((c, n) => `c${n}::${c.type}`)}
         from unnest(${use.map((_, n) => `$${n + 1}::text[]`)}) as u(${use.map((_, n) => "c" + n)}) ${own ? "" : "on conflict do nothing"}`,
        use.map((c) => part.map((r) => r[c.i])),
      );
    }
  }
  for (const s of data.sequences)
    await db.query("select setval($1::regclass,$2::bigint)", [
      `${quote(s.schema)}.${quote(s.name)}`,
      s.value,
    ]);
  await db.query("commit");
  for (const o of data.objects) await files.put(o);

  // Give each photo its owner, dates and identity back. Only the version stays new,
  // and the private receipt that names the version follows it.
  const col = (name) => photos.columns.findIndex((c) => c.name === name);
  const keep = photos.columns
    .map((c, i) => ({ ...c, i }))
    .filter(
      (c) =>
        !["version", "name", "bucket_id"].includes(c.name) &&
        photos.found.columns.some((x) => x.name === c.name),
    );
  await db.query("begin");
  await db.query("set local session_replication_role=replica");
  for (const text of photos.rows) {
    const row = JSON.parse(text);
    const done = await db.query(
      `update storage.objects set ${keep.map((c, n) => `${quote(c.name)}=$${n + 3}::${c.type}`)} where bucket_id=$1 and name=$2 returning version`,
      [row[col("bucket_id")], row[col("name")], ...keep.map((c) => row[c.i])],
    );
    if (done.rowCount !== 1) stop("Photo row missing: " + row[col("name")]);
    await db.query(
      "update jawl_proof_private.checked set revision=$1 where path=$2 and object_id=$3::uuid and revision is not distinct from $4",
      [
        done.rows[0].version,
        row[col("name")],
        row[col("id")],
        row[col("version")],
      ],
    );
  }
  await db.query("commit");

  const differs = [];
  for (const t of plan.filter((t) => t.found)) {
    // A photo's version is new, and a bucket keeps the date of the new project.
    const skip =
      t === photos
        ? ["version"]
        : t.name === "checked"
          ? ["revision"]
          : t.name === "buckets"
            ? ["created_at", "updated_at"]
            : [];
    const use = t.columns
      .map((c, i) => ({ ...c, i }))
      .filter(
        (c) =>
          !skip.includes(c.name) &&
          t.found.columns.some((x) => x.name === c.name),
      );
    const want = t.rows
      .map((r) => JSON.parse(r))
      .map((r) => JSON.stringify(use.map((c) => r[c.i])))
      .sort();
    if (sha(want.join("\n")) !== sha((await rows(db, t, use)).join("\n")))
      differs.push(t.full);
  }
  for (const o of data.objects)
    if (sha(await files.get(o)) !== o.sha) differs.push(o.name);
  await db.end();
  if (differs.length) stop("The copy differs: " + differs.join(", "));
  console.log("RESTORE OK. Every row and photo equals the backup.");
}

const actions = {
  save,
  restore,
  check: async () => (summary(await open()), console.log("FILE OK")),
};
try {
  await (
    actions[process.argv[2]] ??
    (() => stop("Use save, check FILE or restore FILE."))
  )();
} catch (error) {
  console.error("STOPPED: " + error.message);
  process.exit(1);
}
