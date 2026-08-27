import { config } from "./config.js";
import { pool } from "./db.js";
import { logger } from "./logger.js";
import { sendLeadNotification } from "./mailer.js";

let timer = null;
let stopped = true;
let running = false;

function retryDelayMs(attempts) {
    const minutes = Math.min(2 ** Math.max(attempts - 1, 0), 360);
    return minutes * 60 * 1000;
}

async function claimNotification() {
    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        const result = await client.query(
            `
                SELECT
                    n.lead_id,
                    n.attempts,
                    l.id,
                    l.name,
                    l.email,
                    l.phone,
                    l.industry,
                    l.message,
                    l.created_at
                FROM lead_notifications AS n
                JOIN leads AS l ON l.id = n.lead_id
                WHERE
                    (
                        n.status IN ('pending', 'retry')
                        AND n.next_attempt_at <= NOW()
                    )
                    OR (
                        n.status = 'sending'
                        AND n.locked_at < NOW() - ($1::bigint * INTERVAL '1 millisecond')
                    )
                ORDER BY n.next_attempt_at ASC, l.created_at ASC
                FOR UPDATE OF n SKIP LOCKED
                LIMIT 1
            `,
            [config.notificationLockTimeoutMs],
        );

        if (result.rowCount === 0) {
            await client.query("COMMIT");
            return null;
        }

        const row = result.rows[0];
        const attempts = Number(row.attempts) + 1;

        await client.query(
            `
                UPDATE lead_notifications
                SET
                    status = 'sending',
                    attempts = $2,
                    locked_at = NOW(),
                    updated_at = NOW()
                WHERE lead_id = $1
            `,
            [row.lead_id, attempts],
        );

        await client.query("COMMIT");

        return {
            ...row,
            attempts,
        };
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
}

async function markSent(leadId) {
    await pool.query(
        `
            UPDATE lead_notifications
            SET
                status = 'sent',
                sent_at = NOW(),
                locked_at = NULL,
                last_error = NULL,
                updated_at = NOW()
            WHERE lead_id = $1
        `,
        [leadId],
    );
}

async function markFailure(leadId, attempts, error) {
    const finalFailure = attempts >= config.notificationMaxAttempts;
    const nextAttemptAt = new Date(Date.now() + retryDelayMs(attempts));
    const safeError = String(error?.message || error || "SMTP error").slice(0, 1000);

    await pool.query(
        `
            UPDATE lead_notifications
            SET
                status = $2,
                next_attempt_at = $3,
                locked_at = NULL,
                last_error = $4,
                updated_at = NOW()
            WHERE lead_id = $1
        `,
        [leadId, finalFailure ? "failed" : "retry", nextAttemptAt, safeError],
    );

    return finalFailure;
}

async function processOne() {
    const notification = await claimNotification();

    if (!notification) {
        return false;
    }

    try {
        await sendLeadNotification(notification);
        await markSent(notification.lead_id);
        logger.info("lead_notification_sent", {
            lead_id: notification.lead_id,
            attempts: notification.attempts,
        });
    } catch (error) {
        const finalFailure = await markFailure(notification.lead_id, notification.attempts, error);
        logger.warn("lead_notification_failed", {
            lead_id: notification.lead_id,
            attempts: notification.attempts,
            final: finalFailure,
            error: String(error?.message || error).slice(0, 300),
        });
    }

    return true;
}

async function tick() {
    if (stopped || running) {
        return;
    }

    running = true;

    try {
        for (let i = 0; i < 10 && !stopped; i += 1) {
            const processed = await processOne();
            if (!processed) break;
        }
    } catch (error) {
        logger.error("notification_worker_error", {
            error: String(error?.message || error).slice(0, 500),
        });
    } finally {
        running = false;
    }
}

export function startNotificationWorker() {
    if (!stopped) return;

    stopped = false;
    void tick();
    timer = setInterval(() => void tick(), config.notificationPollMs);
    timer.unref();
}

export function stopNotificationWorker() {
    stopped = true;

    if (timer) {
        clearInterval(timer);
        timer = null;
    }
}
