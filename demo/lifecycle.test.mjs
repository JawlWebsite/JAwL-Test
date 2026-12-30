import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdir, mkdtemp, readFile, writeFile, rm } from "node:fs/promises";
import { resolve } from "node:path";
import test from "node:test";
import { createServer } from "vite";
import { COMMUNITY } from "../supabase/functions/_shared/community.js";
import { initialState, people } from "./seed.mjs";
import { starterAction } from "./catalog.mjs";
import { demoConfig } from "./vite.config.mjs";

test("isolated HTTP lifecycle keeps conversion, accounting, consent and snapshots across restarts", async () => {
  const root = resolve(".jawl-demo");
  await mkdir(root, { recursive: true });
  const directory = await mkdtemp(resolve(root, "verification-"));
  const file = resolve(directory, "state.json");
  const port = 4186;
  const origin = "http://127.0.0.1:" + port;
  const [founder, yael, amir, , , daniel] = people;
  const headers = (person) => ({
    Origin: origin,
    ...(person ? { Authorization: "Bearer " + person.token } : {}),
  });
  const request = (path, person, init = {}) =>
    fetch(origin + path, {
      ...init,
      headers: { ...headers(person), ...init.headers },
    });
  const post = (path, person, body) =>
    request(path, person, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  const data = async (response) => {
    assert.ok(response.ok, () => response.status + " " + response.url);
    return response.json();
  };
  const rpc = async (name, person, body = {}) =>
    data(await post("/rest/v1/rpc/" + name, person, { c: COMMUNITY, ...body }));
  const feed = () => rpc("spiral");
  const wallet = (person) => rpc("my_wallet", person);
  const proof = (id) =>
    "/storage/v1/object/jawl-proof/" + COMMUNITY + "/" + id + ".jpg";
  async function upload(person, id, filename) {
    const bytes = await readFile(
      new URL("./photos/" + filename, import.meta.url),
    );
    const form = new FormData();
    form.append("", new Blob([bytes], { type: "image/jpeg" }), "proof.jpg");
    assert.ok(
      (await request(proof(id), person, { method: "POST", body: form })).ok,
    );
    assert.equal(
      (
        await data(
          await post("/functions/v1/verify-proof", person, { request_id: id }),
        )
      ).verified,
      true,
    );
  }
  let server;
  async function start() {
    server = await createServer({
      ...demoConfig({ port, directory }),
      configFile: false,
      logLevel: "silent",
      server: { ...demoConfig({ port, directory }).server, watch: null },
    });
    await server.listen();
  }
  try {
    const legacy = initialState();
    legacy.versions[0].data.public = { title: "Existing custom title" };
    legacy.transfers = [
      {
        id: "demo-transfer-1",
        from: "amir",
        to: "yael",
        units: 1000,
        request: randomUUID(),
        created_at: "2026-12-19T00:00:00Z",
      },
    ];
    const originalTransfer = structuredClone(legacy.transfers[0]);
    await writeFile(file, JSON.stringify(legacy));
    await start();

    const report = randomUUID();
    const action = { a: starterAction.action_id, v: 1, inputs: { x1: 2 } };
    assert.equal((await rpc("estimate_action", yael, action)).points, "72");
    await upload(yael, report, "workshop-led.jpg");
    await rpc("submit_report", yael, {
      ...action,
      request_id: report,
      description: "Two hours",
      share_members: true,
      share_guests: false,
    });
    assert.equal((await request(proof(report), amir)).status, 403);
    assert.equal(
      (await feed()).photos.some((p) => p.key === report),
      false,
    );
    await rpc("publish_currency", founder, {
      expected: 1,
      confirmed: true,
      new_rate: "2000",
    });
    assert.equal((await rpc("estimate_action", yael, action)).points, "36");
    assert.equal(await rpc("review_quote", founder, { report_id: report }), 72);
    const approval = {
      report_id: report,
      decision: "approved",
      allow_photo: true,
      expected_points: 72,
    };
    assert.equal(await rpc("review_report", founder, approval), 72);
    assert.equal(await rpc("review_report", founder, approval), 72);
    assert.equal(
      (await feed()).photos.some((p) => p.key === report),
      false,
    );
    assert.equal((await wallet(yael)).assets[0].balance, "118");

    const discovery = randomUUID();
    await upload(daniel, discovery, "drying-rack.jpg");
    await rpc("submit_discovery", daniel, {
      request_id: discovery,
      description: "כלים שהתייבשו באוויר / Air-dried tools",
      share_members: true,
      share_guests: true,
    });
    await rpc("review_discovery_photo", founder, {
      event_id: discovery,
      approve: true,
      why: "No personal details",
    });
    assert.equal(
      (await feed()).photos.find((p) => p.key === discovery).assessment,
      "pending",
    );
    assert.equal((await wallet(daniel)).assets[0].balance, "0");
    const question = randomUUID();
    await rpc("submit_assessment", yael, {
      photo: discovery,
      request_id: question,
      kind: "question",
      evidence: { question: "How long?" },
    });
    await rpc("answer_assessment", daniel, {
      a: question,
      body: "Half an hour",
    });
    const assessment = randomUUID();
    const evidence = {
      formula: "15 W × 1800 s",
      measurements: "1800 s",
      assumptions: "Fan stayed off",
      references: "Synthetic watt meter",
    };
    await rpc("submit_assessment", amir, {
      photo: discovery,
      request_id: assessment,
      kind: "estimate",
      joules: "27000",
      evidence,
    });
    await rpc("publish_currency", founder, {
      expected: 2,
      confirmed: true,
      new_rate: "3000",
    });
    const amount = await rpc("discovery_quote", founder, {
      event_id: discovery,
      energy: "27000",
      expected: 1,
    });
    assert.equal(amount, "13.5");
    await rpc("decide_energy", founder, {
      event_id: discovery,
      decision: "approved",
      why: "Reviewed timer",
      sources: [assessment],
      calculation: evidence,
      expected: 1,
      energy: "27000",
      expected_points: amount,
      boundary: "electricity",
    });
    const promoted = randomUUID();
    const definition = {
      ...starterAction.definition,
      active: false,
      references: evidence.references,
      formula: ["*", "x1", 27000],
    };
    assert.equal(
      await rpc("promote_discovery", founder, {
        event_id: discovery,
        a: promoted,
        d: definition,
        inputs: { x1: 1 },
      }),
      1,
    );
    await rpc("save_action", founder, {
      a: promoted,
      d: { ...definition, active: true },
      inputs: { x1: 1 },
      expected_version: 1,
      publish: true,
    });
    assert.equal(
      (
        await rpc("estimate_action", daniel, {
          a: promoted,
          v: 2,
          inputs: { x1: 1 },
        })
      ).points,
      "9",
    );

    const p = randomUUID();
    await rpc("propose", daniel, {
      proposal_id: p,
      title: "Shade for the workshop",
      category: "Garden",
      description: "Install shade cloth",
      rationale: "Reduce fan use",
      submit: true,
    });
    await rpc("review_proposal", founder, { p, decision: "published" });
    await rpc("review_proposal", founder, { p, decision: "voting" });
    await rpc("vote", daniel, { p, choice: true });
    const transfer = {
      a: "demo-energy",
      recipient: yael.id,
      amt: "5",
      request_id: randomUUID(),
      reason: "Thanks",
    };
    const receipt = await rpc("transfer", daniel, transfer);
    assert.equal(await rpc("transfer", daniel, transfer), receipt);
    const correction = {
      report_id: discovery,
      expected_points: "13.5",
      corrected_points: "10",
      why: "Remove overlapping interval",
    };
    const debit = await rpc("correct_reward", founder, correction);
    assert.equal(await rpc("correct_reward", founder, correction), debit);
    assert.equal((await wallet(daniel)).assets[0].balance, "5");
    assert.equal((await rpc("tally", daniel, { p })).mine, 13.5);

    const draft = await rpc("save_config_draft", founder, {
      expected_version: 1,
      new_data: { public: { title: "Scheduled workshop" } },
    });
    await rpc("schedule_config", founder, {
      expected: draft,
      due_at: new Date(Date.now() + 1000).toISOString(),
    });
    await server.close();
    await new Promise((resolve) => setTimeout(resolve, 1050));
    await start();
    assert.equal((await rpc("read_config")).public.title, "Scheduled workshop");
    assert.equal((await wallet(yael)).assets[0].balance, "123");
    const after = await wallet(daniel);
    assert.equal(after.assets[0].balance, "5");
    assert.deepEqual(after.activity.map((row) => row.type).sort(), [
      "correction",
      "reward",
      "transfer",
    ]);
    assert.equal((await rpc("tally", daniel, { p })).choice, true);
    const photo = (await feed()).photos.find((row) => row.key === discovery);
    assert.equal(photo.joules, "27000");
    assert.equal(photo.points, "13.5");
    assert.equal(photo.name, undefined);
    assert.ok(
      (await post("/functions/v1/photo", undefined, { key: discovery })).ok,
    );
    await rpc("withdraw_discovery", daniel, { event_id: discovery });
    assert.equal(
      (await post("/functions/v1/photo", undefined, { key: discovery })).status,
      403,
    );
    assert.equal((await wallet(daniel)).assets[0].balance, "5");
    const persisted = JSON.parse(await readFile(file, "utf8"));
    assert.deepEqual(persisted.transfers[0], originalTransfer);
    assert.equal(
      persisted.versions.find((row) => row.version === 1).data.public.title,
      "Existing custom title",
    );
  } finally {
    await server?.close();
    await rm(directory, { recursive: true, force: true });
  }
});
