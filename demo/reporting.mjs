import { checkRewardWindows } from "./reward-limits.mjs";
import { notify } from "./notifications.mjs";
import {
  activeAction,
  starterAction,
  actionQuote,
  currentCurrency,
  currencyPoints,
} from "./catalog.mjs";
import {
  balanceUnits,
  demoAsset,
  promises,
  transferActivity,
  transferPhotos,
} from "./wallet.mjs";
import { discoveryCredits, discoveryPhotos } from "./discovery.mjs";
import { demoProfile, people, photos } from "./seed.mjs";
import { decideTrusted, finishReport, similarReport } from "./trust.mjs";

const bucket = "/storage/v1/object/jawl-proof/";
const photoPath =
  /^00000000-0000-0000-0000-000000000001\/([a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})\.jpg$/;
const publicReports = (reports, person) =>
  reports.filter(
    (r) =>
      r.status === "approved" &&
      r.photo_approved &&
      r.share_members &&
      (person || r.share_guests),
  );

const maxPhotoBytes = 5 * 1024 * 1024;
export async function readPhoto(request) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > maxPhotoBytes + 65536)
      throw Error("Demo upload exceeds size limit");
    chunks.push(chunk);
  }
  const contentType = request.headers["content-type"] ?? "";
  const bytes = Buffer.concat(chunks);
  const image = contentType.startsWith("multipart/form-data")
    ? (
        await new Response(bytes, {
          headers: { "Content-Type": contentType },
        }).formData()
      ).get("")
    : new Blob([bytes], { type: contentType });
  if (!image || typeof image === "string" || image.type !== "image/jpeg")
    throw Error("JPEG required");
  const jpeg = Buffer.from(await image.arrayBuffer());
  if (jpeg.length > maxPhotoBytes)
    throw Error("Demo upload exceeds size limit");
  if (
    jpeg.length < 4 ||
    jpeg[0] !== 255 ||
    jpeg[1] !== 216 ||
    jpeg[2] !== 255 ||
    jpeg.at(-2) !== 255 ||
    jpeg.at(-1) !== 217
  )
    throw Error("Invalid demo JPEG");
  return jpeg.toString("base64");
}

export function reportApi({
  path,
  method,
  query,
  person,
  body,
  state,
  save,
  json,
  image,
  seedImage,
}) {
  const founder = person?.role === "founder";
  const reports = (state.reports ??= []);
  const uploads = (state.uploads ??= {});
  const visible = (person ? photos : photos.slice(0, 1)).map(
    ({ member, ...photo }) => ({
      ...photo,
      ...(person && member
        ? {
            name: people.find((p) => p.id === member).he,
            profile: demoProfile(member),
          }
        : {}),
    }),
  );
  const published = publicReports(reports, person);
  const rpc = (name) => method === "POST" && path === "/rest/v1/rpc/" + name;
  const deny = () => json({ message: "Demo record unavailable" }, 403);
  if (path.startsWith(bucket)) {
    const proof = path.slice(bucket.length);
    if (!person || !photoPath.test(proof)) return deny();
    if (method === "GET") {
      const upload = uploads[proof];
      const own =
        upload?.owner === person.id ||
        reports.some((r) => r.proof === proof && r.contributor === person.id);
      return upload && (founder || own)
        ? image(Buffer.from(upload.jpeg, "base64"), "image/jpeg")
        : deny();
    }
    if (method !== "POST" || uploads[proof] || !body.jpeg) return deny();
    const now = new Date().toISOString();
    const today = now.slice(0, 10);
    // Older receipts lack a timestamp. Prefer their preserved submission date.
    // Count unmatched receipts today once, including when this request is denied.
    let datedLegacy = false;
    const existing = Object.entries(uploads).filter(
      ([, u]) => u.owner === person.id,
    );
    for (const [key, upload] of existing) {
      if (upload.uploaded_at) continue;
      upload.uploaded_at =
        reports.find((r) => r.proof === key)?.submitted_at ??
        state.discovery?.rows.find((r) => r.proof === key)?.submitted_at ??
        now;
      datedLegacy = true;
    }
    if (
      existing.filter(([, u]) => u.uploaded_at.startsWith(today)).length >= 12
    ) {
      if (datedLegacy) save(state);
      throw Error("Demo photo limit");
    }
    uploads[proof] = { owner: person.id, jpeg: body.jpeg, uploaded_at: now };
    save(state);
    return json({ Key: "jawl-proof/" + proof });
  }
  if (path === "/functions/v1/verify-proof" || rpc("submit_report")) {
    const proof =
      "00000000-0000-0000-0000-000000000001/" + body.request_id + ".jpg";
    if (
      !person ||
      !photoPath.test(proof) ||
      uploads[proof]?.owner !== person.id
    )
      return deny();
    if (!rpc("submit_report")) {
      uploads[proof].verified = true;
      save(state);
      return json({ verified: true });
    }
    if (!uploads[proof].verified) return deny();
    if (state.discovery?.rows.some((row) => row.id === body.request_id))
      return deny();
    if (reports.some((r) => r.id === body.request_id))
      return json(body.request_id);
    const { description, inputs, share_members, share_guests } = body;
    if (
      typeof description !== "string" ||
      description.length > 1000 ||
      typeof share_members !== "boolean" ||
      typeof share_guests !== "boolean" ||
      (share_guests && !share_members)
    )
      throw Error("Invalid report details");
    const action = activeAction(state, body.a, body.v);
    const definition = action.definition;
    if (
      inputs &&
      definition.photoChecks?.some((key) => inputs?.["_" + key] !== true)
    )
      throw Error("Required photo check missing");
    const most = currentCurrency(state).per_day;
    const today = new Date().toISOString().slice(0, 10);
    if (
      most != null &&
      reports.filter(
        (r) =>
          r.contributor === person.id &&
          !r.recorded_by &&
          r.status !== "rejected" &&
          r.submitted_at.startsWith(today),
      ).length >= most
    )
      throw Error("daily report limit");
    const row = {
      id: body.request_id,
      proof,
      description,
      inputs: inputs ?? {},
      share_members,
      share_guests,
      contributor: person.id,
      status: "pending",
      version: action.version,
      action_id: action.action_id,
      profiles: { display_name: person.he },
      action_versions: { definition },
      // Without a quantity there is no estimate until the Founder enters one.
      estimate: inputs
        ? actionQuote(definition, inputs, currentCurrency(state))
        : null,
      submitted_at: new Date().toISOString(),
      photo_approved: false,
      awaiting: [],
    };
    if (row.estimate && decideTrusted(state, row, reports)) {
      notify(state, person.id, "approved", row.id, row.reviewed_at);
      if (row.points)
        notify(state, person.id, "reward", row.id, row.reviewed_at);
    }
    reports.unshift(row);
    save(state);
    return json(body.request_id);
  }
  // The same rules as 0062_founder_credit.sql, for the synthetic members only.
  if (rpc("credit_action")) {
    const member = people.find((p) => p.id === body.p);
    if (!founder || member?.role !== "member") return deny();
    const done = reports.find((r) => r.id === body.request_id);
    if (done) return done.recorded_by ? json(done.points) : deny();
    if (body.asked !== true) throw Error("ask the member first");
    if (!body.description?.trim() || body.description.length > 1000)
      throw Error("invalid credit");
    const proof = body.with_photo
      ? "00000000-0000-0000-0000-000000000001/" + body.request_id + ".jpg"
      : null;
    if (
      proof &&
      (uploads[proof]?.owner !== person.id || !uploads[proof].verified)
    )
      return deny();
    const action = activeAction(state, body.a, body.v);
    const definition = action.definition;
    const estimate = actionQuote(
      definition,
      body.inputs,
      currentCurrency(state),
    );
    const points = Number(estimate.points);
    if (!(points > 0)) throw Error("nothing to credit");
    if (Number(body.expected_points) !== points)
      throw Error("confirm exact reward");
    const now = new Date().toISOString();
    const row = {
      id: body.request_id,
      proof,
      recorded_by: person.id,
      description: body.description,
      inputs: body.inputs,
      share_members: !!proof,
      share_guests: false,
      named: !proof,
      contributor: member.id,
      status: "approved",
      version: action.version,
      action_id: action.action_id,
      profiles: { display_name: member.he },
      action_versions: { definition },
      estimate,
      submitted_at: now,
      reviewed_at: now,
      approved_j: Number(estimate.joules),
      points,
      photo_approved: !!proof,
      awaiting: [],
    };
    const mine = reports.filter(
      (r) =>
        r.contributor === member.id &&
        (r.action_id ?? starterAction.action_id) === row.action_id &&
        r.status !== "rejected",
    );
    if (mine.some((r) => !r.estimate) || similarReport(row, mine))
      throw Error("similar report exists");
    checkRewardWindows(
      mine
        .filter((r) => r.status === "approved")
        .map((r) => ({ ...r, points: r.points ?? r.estimate.points })),
      points,
      definition.dailyCap,
      definition.weeklyCap,
    );
    notify(state, member.id, "credited", row.id, now);
    notify(state, member.id, "reward", row.id, now);
    reports.unshift(row);
    save(state);
    return json(points);
  }
  if (path === "/rest/v1/reports" && method === "GET") {
    const rows = reports.filter(
      (r) =>
        ((founder && !query.has("contributor")) ||
          r.contributor === person?.id) &&
        (!query.has("id") || query.get("id") === "eq." + r.id) &&
        (!query.has("or") ||
          query.get("or").includes("submitted_at") ||
          (query.get("or").includes("share_members")
            ? (r.status === "pending" && r.share_members) ||
              r.awaiting?.includes("photo")
            : r.status === "pending" || !!r.awaiting?.length)) &&
        ["status", "share_members", "share_guests"].every(
          (key) => !query.has(key) || query.get(key) === "eq." + r[key],
        ) &&
        (!query.has("submitted_at") ||
          query
            .getAll("submitted_at")
            .every((value) =>
              value.startsWith("gte.")
                ? r.submitted_at >= value.slice(4)
                : r.submitted_at < value.slice(3),
            )),
    );
    const offset = Number(query.get("offset") ?? 0);
    const limit = Number(query.get("limit") ?? 20);
    return json(rows.slice(offset, offset + limit), 200, {
      "Content-Range": rows.length
        ? offset +
          "-" +
          Math.min(rows.length - 1, offset + limit - 1) +
          "/" +
          rows.length
        : "*/0",
    });
  }
  if (rpc("report_matches") && founder)
    return json(Object.fromEntries(body.ids.map((id) => [id, 1])));
  if (rpc("finish_report")) {
    const row = reports.find((r) => r.id === body.report_id);
    if (!founder || !row) return deny();
    finishReport(row, body);
    if (body.part === "issue" && body.accept)
      notify(state, row.contributor, "reward", row.id);
    save(state);
    return json(row.points);
  }
  if (rpc("evaluate_report")) {
    const row = reports.find((r) => r.id === body.report_id);
    if (!founder || row?.status !== "pending") return deny();
    if (row.recorded_by) return deny();
    row.estimate = actionQuote(
      row.action_versions.definition,
      body.inputs,
      currentCurrency(state),
    );
    const confirmed = Object.entries(row.inputs).filter(([k]) => k[0] === "_");
    const inputs = { ...body.inputs, ...Object.fromEntries(confirmed) };
    Object.assign(row, { inputs, evaluated_by: person.id });
    save(state);
    return json(row.estimate);
  }
  if (rpc("name_photo")) {
    const row = reports.find((r) => r.id === body.report_id);
    if (row?.contributor !== person?.id || !row?.share_members) return deny();
    row.named = true;
    save(state);
    return json(null);
  }
  if (rpc("review_quote") || rpc("review_report") || rpc("withdraw_photo")) {
    const row = reports.find((r) => r.id === body.report_id);
    if (!row) return deny();
    if (rpc("withdraw_photo")) {
      if (person?.id !== row.contributor) return deny();
      row.share_members = row.share_guests = false;
      row.awaiting = row.awaiting?.filter((key) => key !== "photo");
      save(state);
      return json(null);
    }
    if (!founder) return deny();
    if (
      rpc("review_report") &&
      row.status === "approved" &&
      body.decision === "approved"
    )
      return json(row.points);
    if (row.status !== "pending") return deny();
    if (!row.estimate && body.decision !== "rejected")
      throw Error("not evaluated");
    const joules = Number(body.joules ?? row.estimate?.joules ?? 0);
    if (!Number.isFinite(joules) || joules < 0 || joules > 1e12)
      throw Error("Invalid joules");
    const points =
      row.contributor === person.id
        ? 0
        : currencyPoints(
            {
              rate: row.estimate?.currencyRate,
              fixed: row.estimate?.fixedReward,
            },
            row.action_versions.definition,
            joules,
          );
    if (rpc("review_quote")) return json(points);
    if (!["approved", "rejected"].includes(body.decision))
      throw Error("Demo supports approval and rejection");
    if (
      (body.decision === "rejected" || body.joules != null) &&
      !body.reason?.trim()
    )
      throw Error("Review reason required");
    if (body.decision === "approved" && Number(body.expected_points) !== points)
      throw Error("Review quote changed");
    if (body.decision === "approved") {
      const { dailyCap, weeklyCap } = row.action_versions.definition;
      checkRewardWindows(
        reports.filter(
          (other) =>
            other.status === "approved" &&
            other.contributor === row.contributor &&
            (other.action_id ?? starterAction.action_id) ===
              (row.action_id ?? starterAction.action_id),
        ),
        points,
        dailyCap,
        weeklyCap,
      );
    }
    // An approved report is the single source for its credit and its activity receipt.
    Object.assign(row, {
      status: body.decision,
      note: body.reason,
      reviewed_at: new Date().toISOString(),
    });
    if (row.status === "approved")
      Object.assign(row, {
        approved_j: joules,
        points,
        photo_approved: body.allow_photo === true && row.share_members,
      });
    notify(state, row.contributor, row.status, row.id, row.reviewed_at);
    save(state);
    return json(points);
  }
  if (path === "/functions/v1/photo") {
    if (visible.some((p) => p.key === body.key))
      return image(seedImage(body.key));
    const row = published.find((r) => r.id === body.key);
    return row ? image(Buffer.from(uploads[row.proof].jpeg, "base64")) : deny();
  }
  if (rpc("spiral")) {
    const approved = [
      ...reports.filter((r) => r.status === "approved"),
      ...discoveryCredits(state),
    ];
    return json({
      photos: body.after_key
        ? []
        : [
            ...published.map((r) => ({
              key: r.id,
              action: r.action_versions.definition.name,
              ...(person
                ? {
                    submitted: r.submitted_at,
                    ...(r.named === false
                      ? {}
                      : {
                          name: r.profiles.display_name,
                          profile: demoProfile(r.contributor),
                        }),
                  }
                : {}),
              joules: String(r.approved_j),
              points: r.points === null ? null : String(r.points),
            })),
            ...discoveryPhotos(state, person),
            ...transferPhotos(state, person),
            ...visible,
          ],
      members: 5,
      actions: 4 + approved.length,
      issued: String(total(99 + sum(approved, "points"))),
      energy: savings(approved, 99000),
    });
  }
  if (rpc("my_wallet") && person) {
    const owned = reports.filter((r) => r.contributor === person.id);
    const approved = [
      ...owned.filter((r) => r.status === "approved"),
      ...discoveryCredits(state).filter((row) => row.contributor === person.id),
    ].sort((a, b) => b.reviewed_at.localeCompare(a.reviewed_at));
    const credit = sum(approved, "points");
    const activity = [
      ...transferActivity(state, person),
      ...(state.corrections ?? [])
        .filter((row) => row.contributor === person.id)
        .map((row) => ({
          id: row.id,
          type: "correction",
          symbol: "JAwL",
          amount: String(row.units / 1000),
          incoming: false,
          created_at: row.created_at,
        })),
      ...approved
        .filter((r) => r.points > 0)
        .map((r) => ({
          id: r.id,
          type: "reward",
          symbol: "JAwL",
          amount: String(r.points),
          created_at: r.reviewed_at,
          incoming: true,
        })),
    ].sort(
      (a, b) =>
        b.created_at.localeCompare(a.created_at) || b.id.localeCompare(a.id),
    );
    const previous = activity.findIndex((row) => row.id === body.before_id);
    return json({
      assets: [
        {
          id: demoAsset,
          symbol: "JAwL",
          balance: String(balanceUnits(state, person) / 1000),
          earned: String(
            total(
              ({ yael: 36, amir: 36, lior: 18, maya: 9 }[person.id] ?? 0) +
                credit,
            ),
          ),
          precision: 3,
          eligible: true,
          transferable: true,
        },
      ],
      activity: activity.slice(previous + 1, previous + 26),
      promises: promises(state, person),
      pending: String(
        total(
          owned
            .filter((r) => r.status === "pending" || r.points === null)
            .reduce((n, r) => n + Number(r.estimate?.points ?? 0), 0),
        ),
      ),
      savings: savings(approved),
    });
  }
  return false;
}

function total(value) {
  return Math.round(value * 1000) / 1000;
}
function sum(rows, key) {
  return total(rows.reduce((n, row) => n + row[key], 0));
}

function savings(rows, opening = 0) {
  const totals = { electricity: opening };
  for (const row of rows) {
    const boundary = row.boundary ?? row.estimate.boundary;
    totals[boundary] = (totals[boundary] ?? 0) + row.approved_j;
  }
  return Object.fromEntries(
    Object.entries(totals).map(([boundary, joules]) => [
      boundary,
      String(total(joules)),
    ]),
  );
}
