import path from "node:path";

/**
 * The API for local work. It never talks to the hosted database: a local
 * PGlite folder is used unless you point DATA_DIR elsewhere yourself. A
 * `.data/innkeep.db` from before the move to Postgres is copied in once.
 */
delete process.env.DATABASE_URL;
process.env.DATA_DIR ??= path.join(import.meta.dirname, "..", ".data");

const { server } = await import("./app");
const port = Number(process.env.API_PORT ?? 3001);
Bun.serve({ port, fetch: server.fetch });
console.log(`Innkeep API on http://localhost:${port}`);
