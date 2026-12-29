// Opens sign-ins in advance for people who agreed to it.
//   node ops/accounts.mjs people.txt      one username on each line
// The first passwords are written beside the list, in people.passwords.txt.
// Both files stay on this computer. The project's Secret key is asked for
// without being shown. Nothing is sent anywhere except the project itself.
// Only the sign-in is opened. At the first entry the person chooses a new
// password and a display name and accepts the rules, and only then exists as a
// member. An account that exists is never changed, so a rerun is safe.
import {
  appendFileSync,
  existsSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { randomInt } from "node:crypto";
import { createInterface } from "node:readline";
import { COMMUNITY } from "../supabase/functions/_shared/community.js";

const stop = (text) => {
  throw Error(text);
};
async function ask(prompt, variable, hidden) {
  if (process.env.JAWL_ACCOUNTS_TEST) return process.env[variable];
  const line = createInterface({
    input: process.stdin,
    output: process.stdout,
    terminal: true,
  });
  const answer = new Promise((done) => line.question(prompt, done));
  if (hidden) line._writeToOutput = () => {};
  const text = (await answer).trim();
  line.close();
  if (hidden) process.stdout.write("\n");
  return text;
}
// No letters or digits that look alike. Three groups are easy to copy by hand.
const letters = "abcdefghjkmnpqrstuvwxyz23456789";
const password = () =>
  Array.from({ length: 3 }, () =>
    Array.from({ length: 4 }, () => letters[randomInt(letters.length)]).join(
      "",
    ),
  ).join("-");

async function main() {
  const list = process.argv[2] ?? stop("Name the file with the usernames.");
  const names = readFileSync(list, "utf8")
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .map((line) => line.trim().toLowerCase())
    .filter(Boolean);
  const wrong = names.filter((name) => !/^[a-z0-9_]{3,30}$/.test(name));
  if (wrong.length)
    stop(
      "A username has 3 to 30 English letters, digits or _. Fix: " +
        wrong.join(", "),
    );
  const twice = names.filter((name, i) => names.indexOf(name) !== i);
  if (twice.length) stop("Listed twice: " + twice.join(", "));
  if (!names.length || names.length > 200) stop("List 1 to 200 usernames.");

  const out = list.replace(/(\.[^./\\]*)?$/, ".passwords.txt");
  // Written before the account is opened, so a crash never loses a password.
  const known = new Map(
    existsSync(out)
      ? readFileSync(out, "utf8")
          .split(/\r?\n/)
          .filter(Boolean)
          .map((line) => line.split("\t"))
      : [],
  );

  const url = await ask(
    "Project address (https://....supabase.co): ",
    "JAWL_URL",
    false,
  );
  const { origin, protocol, hostname } = new URL(url);
  if (protocol !== "https:" && hostname !== "127.0.0.1")
    stop("Use the https address of the project.");
  const key = await ask("Secret key (hidden): ", "JAWL_SECRET_KEY", true);
  const go = await ask(
    `Open ${names.length} accounts in ${hostname}? Type ${names.length}: `,
    "JAWL_CONFIRM",
    false,
  );
  if (go !== String(names.length)) stop("Cancelled. Nothing was opened.");

  const count = { opened: 0, existed: 0 };
  for (const name of names) {
    const first = known.get(name) ?? password();
    if (!known.has(name))
      appendFileSync(out, `${name}\t${first}\n`, { mode: 0o600 });
    const reply = await fetch(origin + "/auth/v1/admin/users", {
      method: "POST",
      headers: {
        apikey: key,
        Authorization: "Bearer " + key,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        email: name + "@users.jawl.invalid",
        password: first,
        email_confirm: true,
        app_metadata: { jawl_community: COMMUNITY },
        user_metadata: { first_password: true },
      }),
    });
    const body = await reply.json().catch(() => ({}));
    if (reply.ok) count.opened++;
    else if ((body.error_code ?? body.code) === "email_exists") {
      count.existed++;
      if (known.has(name))
        console.log(`${name}: was already open, not changed.`);
      else {
        // Not ours, so the password just written does not belong to it.
        const lines = readFileSync(out, "utf8").split("\n");
        writeFileSync(
          out,
          lines.filter((line) => line !== `${name}\t${first}`).join("\n"),
        );
        console.log(`${name}: TAKEN. Choose another username for this person.`);
      }
    } else
      stop(
        `${name}: not opened (${reply.status} ${body.error_code ?? body.msg ?? ""}). Fix this and run again.`,
      );
  }
  console.log(
    `Opened ${count.opened}, existed ${count.existed}.\nFirst passwords: ${out}\nDelete the file after the event.`,
  );
}
main().catch((error) => {
  console.error("STOPPED: " + error.message);
  process.exit(1);
});
