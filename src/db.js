import pg from "pg";
import { config } from "./config.js";
import { logger } from "./logger.js";

const { Pool } = pg;

export const pool = new Pool({
    connectionString: config.databaseUrl,
    max: config.dbPoolMax,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 5000,
    ssl: config.dbSsl ? { rejectUnauthorized: true } : false,
    application_name: "yereview-api",
});

// Without "error" listeners a dropped PostgreSQL connection stops the whole process.
// The pool discards the broken client and opens a new one for the next query.
pool.on("connect", (client) => {
    client.on("error", (error) => {
        logger.warn("db_connection_lost", {
            error: String(error?.message || error).slice(0, 500),
        });
    });
});

// Already logged by the client listener above.
pool.on("error", () => {});

export async function databaseReady() {
    const result = await pool.query("SELECT 1 AS ok");
    return result.rows[0]?.ok === 1;
}
