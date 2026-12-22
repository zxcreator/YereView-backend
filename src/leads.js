import crypto from "node:crypto";
import { pool } from "./db.js";

export async function createLead({ lead, submissionId, ip, userAgent }) {
    const client = await pool.connect();
    const id = submissionId || crypto.randomUUID();

    try {
        await client.query("BEGIN");

        const inserted = await client.query(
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
                ON CONFLICT (id) DO NOTHING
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

        // The same submission was already stored: do not queue a second email.
        if (inserted.rowCount === 0) {
            await client.query("COMMIT");
            return { id, duplicate: true };
        }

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
        return { id, duplicate: false };
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
}
