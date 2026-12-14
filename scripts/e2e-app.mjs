// Starts Innkeep for the end-to-end tests: the API and the pages, on ports of
// their own and on a database that is created empty and deleted afterwards.
// Nothing here can reach the database of `bun run dev`, nor a hosted one.
//
//   PORT=4310 node scripts/e2e-app.mjs
//
// `e2e.config.ts` runs this with a free port; see CONTRIBUTING.md, “End-to-end tests”.
import { spawn } from "node:child_process";
import { mkdirSync, rmSync } from "node:fs";
import { createServer } from "node:net";
import path from "node:path";

const web = path.join(import.meta.dirname, "..", "web");
const port = Number(process.env.PORT ?? 4310);

/** A port nobody listens on, for the API the pages talk to. */
function freePort() {
  return new Promise((resolve, reject) => {
    const probe = createServer();
    probe.once("error", reject);
    probe.listen(0, "127.0.0.1", () => {
      const { port: found } = probe.address();
      probe.close(() => resolve(found));
    });
  });
}

const apiPort = await freePort();
const database = path.join(web, ".data", `e2e-${port}`);
const removeDatabase = () => rmSync(database, { recursive: true, force: true });
mkdirSync(path.dirname(database), { recursive: true });
removeDatabase();

const env = {
  ...process.env,
  PORT: String(port),
  API_PORT: String(apiPort),
  DATA_DIR: database,
  // No timer that fetches calendars while a test runs.
  SYNC_INTERVAL_MINUTES: "0",
  // The operator's page (`tests/admin.e2e.ts`), with values that exist only here.
  ADMIN_USERNAME: process.env.ADMIN_USERNAME || "operator",
  ADMIN_PASSWORD: process.env.ADMIN_PASSWORD || "innkeep-e2e-operator",
};
const children = [
  spawn("bun", ["--conditions=react-server", "server/dev.ts"], { cwd: web, env, stdio: "inherit" }),
  spawn("bunx", ["vite", "--host", "127.0.0.1", "--port", String(port), "--strictPort"], {
    cwd: web,
    env,
    stdio: "inherit",
  }),
];

let stopping = false;
function stop(code) {
  if (stopping) return;
  stopping = true;
  for (const child of children) child.kill("SIGTERM");
  removeDatabase();
  process.exit(code);
}
for (const child of children) child.on("exit", (code) => stop(code ?? 1));
process.on("SIGINT", () => stop(0));
process.on("SIGTERM", () => stop(0));
