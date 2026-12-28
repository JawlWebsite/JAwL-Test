import { correctionApi } from "./corrections.mjs";
import {
  publishDueConfigs,
  scheduleApi,
  supersedeSchedule,
} from "./schedule.mjs";
import { trustApi } from "./trust.mjs";
import { noticeApi } from "./notifications.mjs";
import { catalogApi } from "./catalog.mjs";
import { forumApi } from "./forum.mjs";
import { libraryApi } from "./library.mjs";
import { notesApi } from "./notes.mjs";
import { storeApi } from "./store.mjs";
import { governanceApi } from "./governance.mjs";
import { walletApi } from "./wallet.mjs";
import { discoveryApi } from "./discovery.mjs";
import { readPhoto, reportApi } from "./reporting.mjs";
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig } from "vite";
import { initialState, people } from "./seed.mjs";

const asset = (name) => readFileSync(new URL(name, import.meta.url));

function load(statePath) {
  try {
    const data = JSON.parse(readFileSync(statePath, "utf8"));
    if (data.schema !== 1) throw Error("Unsupported demo state version");
    const original = data.versions.find((version) => version.version === 1)
      ?.data.public;
    if (original?.title === "גינת השקד · Almond Garden") {
      const seed = initialState().versions[0].data.public;
      original.title = seed.title;
      original.welcome ??= seed.welcome;
    }
    return data;
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    return initialState();
  }
}

function save(directory, statePath, state) {
  mkdirSync(directory, { recursive: true });
  const temporary = statePath + ".tmp";
  writeFileSync(temporary, JSON.stringify(state, null, 2));
  renameSync(temporary, statePath);
}

async function readBody(request) {
  let body = "";
  for await (const chunk of request) {
    body += chunk;
    if (body.length > 200_000) throw Error("Demo request too large");
  }
  return JSON.parse(body || "{}");
}

const emptyTables = new Set([
  "action_versions",
  "audit_log",
  "catalog_rewards",
  "config_schedule",
  "discoveries",
  "discovery_rewards",
  "discovery_policies",
  "reports",
  "energy_assessments",
  "assessment_policies",
  "proposals",
  "voting_policies",
  "currency_rates",
  "upload_limits",
  "notices",
  "notifications",
  "safety_requests",
  "branches",
]);

function localDemo({ origin, directory }) {
  const statePath = resolve(directory, "state.json");
  const loadState = () => load(statePath);
  const saveState = (state) => save(directory, statePath, state);
  return {
    name: "jawl-local-demo",
    apply: "serve",
    transformIndexHtml() {
      return [
        {
          tag: "script",
          attrs: { src: "/__demo/boot.js" },
          injectTo: "head-prepend",
        },
      ];
    },
    configureServer(server) {
      const timer = setInterval(() => {
        try {
          publishDueConfigs(loadState(), saveState);
        } catch (error) {
          console.error("Demo publication:", error.message);
        }
      }, 1000);
      timer.unref();
      server.httpServer?.once("close", () => clearInterval(timer));
      server.middlewares.use(async (request, response, next) => {
        // Keep all browser resources and connections on this dedicated origin.
        response.setHeader(
          "Content-Security-Policy",
          `default-src 'self'; connect-src 'self' ${origin.replace("http:", "ws:")}; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; form-action 'self'; frame-ancestors 'none'; base-uri 'none'`,
        );
        const url = new URL(request.url, origin);
        const path = url.pathname;
        if (
          !/^\/(?:__demo\/|rest\/v1\/|auth\/v1\/|functions\/v1\/|storage\/v1\/)/.test(
            path,
          )
        )
          return next();

        const json = (data, status = 200, headers = {}) => {
          response.writeHead(status, {
            ...headers,
            "Content-Type": "application/json",
            "Cache-Control": "no-store",
          });
          response.end(JSON.stringify(data));
          return true;
        };
        if (request.method === "POST" && request.headers.origin !== origin)
          return json({ message: "Demo origin required" }, 403);
        const endpoint = path.split("/").at(-1);
        const person = people.find(
          (p) => request.headers.authorization === "Bearer " + p.token,
        );
        const founder = person?.role === "founder";
        try {
          if (path === "/__demo/boot.js") {
            response.writeHead(200, { "Content-Type": "text/javascript" });
            return response.end(
              "window.demoPeople = " +
                JSON.stringify(people) +
                ";\n" +
                asset("./boot.js"),
            );
          }
          if (path === "/__demo/reset" && request.method === "POST") {
            saveState(initialState());
            return json(true);
          }
          const upload =
            path.startsWith("/storage/v1/object/jawl-proof/") &&
            request.method === "POST";
          const body = upload
            ? { jpeg: await readPhoto(request) }
            : request.method === "POST"
              ? await readBody(request)
              : {};
          const state = loadState();
          publishDueConfigs(state, saveState);
          const image = (data, type = "application/octet-stream") => {
            response.writeHead(200, {
              "Content-Type": type,
              "Cache-Control": "no-store",
            });
            response.end(data);
            return true;
          };
          const args = {
            path,
            method: request.method,
            query: url.searchParams,
            person,
            body,
            state,
            save: saveState,
            json,
            image,
            seedImage: (key) => asset("./photos/" + key + ".jpg"),
          };
          if (
            correctionApi(args) ||
            trustApi(args) ||
            scheduleApi(args) ||
            noticeApi(args) ||
            walletApi(args) ||
            catalogApi(args) ||
            notesApi(args) ||
            storeApi(args) ||
            libraryApi(args) ||
            forumApi(args) ||
            governanceApi(args) ||
            discoveryApi(args) ||
            reportApi(args)
          )
            return;
          const { versions } = state;
          if (path === "/rest/v1/rpc/read_logo") {
            const live = versions.find((v) => v.state === "published");
            const shown = live.data.public?.appearance;
            return json(
              (founder ||
                (shown?.logo === "own" && shown.logoImage === body.p)) &&
                state.logos?.[body.p]
                ? state.logos[body.p]
                : null,
            );
          }
          if (founder && path === "/rest/v1/rpc/save_logo") {
            (state.logos ??= {})[body.p] = body.png;
            saveState(state);
            return json(body.p);
          }
          if (path === "/rest/v1/rpc/read_config") {
            const live = versions.find((v) => v.state === "published");
            return json({
              ...live.data,
              version: live.version,
              methods: { username: true, email: false, google: false },
            });
          }
          if (person && path === "/auth/v1/user" && request.method === "GET")
            return json({
              id: person.id,
              email: person.profile.username + "@users.jawl.invalid",
              factors: [],
            });
          if (person && path === "/rest/v1/rpc/me") return json(person.id);
          if (person && path === "/rest/v1/memberships") {
            const membership = (p) => ({
              profile_id: p.id,
              role: p.role,
              status: "active",
              welcomed_at: "2026-12-18",
              profiles: p.profile,
            });
            if (url.searchParams.has("profile_id"))
              return json(membership(person));
            if (founder) return json(people.map(membership));
          }
          if (person && path === "/rest/v1/profiles")
            return json(person.profile);
          if (founder && path.startsWith("/rest/v1/")) {
            if (endpoint === "config_versions") return json(versions);
            if (endpoint === "provider_readiness")
              return json(
                request.headers.accept?.includes("object")
                  ? { email: false, google: false }
                  : [],
              );
            if (endpoint === "founder_dashboard")
              return json({
                counts: { members: 5 },
                monthly: [],
                branches: [],
              });
            if (endpoint === "registration_backlog")
              return json({ overHour: 0, overMonth: 0 });
            if (endpoint === "list_invites") return json([]);
            if (endpoint === "validate_config") return json(body.candidate);
            if (
              [
                "save_config_draft",
                "publish_config",
                "rollback_config",
              ].includes(endpoint) &&
              request.method === "POST"
            ) {
              if (body.expected_version !== versions[0].version)
                return json({ message: "configuration changed, reload" }, 409);
              const data =
                endpoint === "rollback_config"
                  ? versions.find(
                      (v) =>
                        v.version === body.to_version && v.state === "retired",
                    )?.data
                  : body.new_data;
              if (!data || typeof data !== "object" || Array.isArray(data))
                return json({ message: "Invalid demo configuration" }, 400);
              supersedeSchedule(state);
              const draft = endpoint === "save_config_draft";
              if (!draft)
                for (const version of versions)
                  if (version.state === "published") version.state = "retired";
              const version = versions[0].version + 1;
              versions.unshift({
                version,
                state: draft ? "draft" : "published",
                data,
                created_at: new Date().toISOString(),
              });
              saveState(state);
              return json(version);
            }
          }
          if (
            request.method === "GET" &&
            path === "/rest/v1/" + endpoint &&
            emptyTables.has(endpoint)
          )
            return json([]);
          return json(
            { message: "This workflow is outside the current simulated demo" },
            501,
          );
        } catch (error) {
          console.error("Local demo:", error.message);
          return json({ message: error.message }, 400);
        }
      });
    },
  };
}

export function demoConfig({
  port = 4177,
  directory = resolve(".jawl-demo"),
} = {}) {
  const origin = "http://127.0.0.1:" + port;
  return defineConfig({
    envDir: false,
    define: {
      "import.meta.env.VITE_SUPABASE_URL": JSON.stringify(origin),
      "import.meta.env.VITE_SUPABASE_ANON_KEY":
        JSON.stringify("local-demo-only"),
      "import.meta.env.VITE_TURNSTILE_SITE_KEY":
        JSON.stringify("local-demo-only"),
    },
    plugins: [localDemo({ origin, directory })],
    server: {
      host: "127.0.0.1",
      port,
      strictPort: true,
      cors: false,
      fs: {
        deny: ["**/.jawl-demo/**", "**/.env*", "**/.git/**", "**/*.{crt,pem}"],
      },
    },
  });
}

export default demoConfig();
