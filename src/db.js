import pg from "pg";
import { config } from "./config.js";

const { Pool } = pg;

export const pool = new Pool({
    connectionString: config.databaseUrl,
    max: config.dbPoolMax,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 5000,
    ssl: config.dbSsl ? { rejectUnauthorized: true } : false,
    application_name: "yereview-api",
});

export async function databaseReady() {
    const result = await pool.query("SELECT 1 AS ok");
    return result.rows[0]?.ok === 1;
}
