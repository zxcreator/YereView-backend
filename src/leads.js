import crypto from "node:crypto";
import { pool } from "./db.js";

export async function createLead({ lead, ip, userAgent }) {
    const client = await pool.connect();
    const id = crypto.randomUUID();

    try {
        await client.query("BEGIN");

        await client.query(
            `
                INSERT INTO leads (
                    id,
                    name,
                    email,
                    phone,
                    industry,
                    message,
                    source,
                    ip_address,
                    user_agent
                )
                VALUES ($1, $2, $3, $4, $5, $6, 'website', $7, $8)
            `,
            [
                id,
                lead.name,
                lead.email,
                lead.phone,
                lead.industry,
                lead.message || null,
                ip || null,
                userAgent || null,
            ],
        );

        await client.query(
            `
                INSERT INTO lead_notifications (
                    lead_id,
                    status,
                    next_attempt_at
                )
                VALUES ($1, 'pending', NOW())
            `,
            [id],
        );

        await client.query("COMMIT");
        return id;
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
}
