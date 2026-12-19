import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

test("Pages requires manual dispatch, main and a matching approved revision", () => {
  const dir = new URL("../.github/workflows/", import.meta.url);
  const deployments = readdirSync(dir)
    .filter((name) => /\.ya?ml$/.test(name))
    .map((name) => readFileSync(new URL(name, dir), "utf8").replace(/\r\n/g, "\n"))
    .filter((source) => source.includes("actions/deploy-pages@"));
  assert.equal(deployments.length, 1);
  const [workflow] = deployments;
  const triggers = workflow.split("permissions:")[0];
  assert.deepEqual(triggers.match(/^  \S.*$/gm), ["  workflow_dispatch:"]);
  assert.match(triggers, /approved_sha:[\s\S]*required: true/);
  assert.ok(workflow.includes(
    "  deploy:\n    if: github.event_name == 'workflow_dispatch' && github.ref == 'refs/heads/main' && inputs.approved_sha == github.sha && vars.JAWL_APPROVED_SHA == github.sha\n",
  ));
  assert.ok(workflow.includes("ref: ${{ github.sha }}"));
  assert.match(workflow, /environment: github-pages/);
});
