import http from "node:http";
import { createApp } from "./app.js";
import { config } from "./config.js";
import { databaseReady, pool } from "./db.js";
import { logger } from "./logger.js";
import { verifyMailer } from "./mailer.js";
import { startNotificationWorker, stopNotificationWorker } from "./notification-worker.js";

const app = createApp();
const server = http.createServer(app);
let shuttingDown = false;

server.requestTimeout = 15000;
server.headersTimeout = 10000;
server.keepAliveTimeout = 5000;

async function startupChecks() {
    if (!(await databaseReady())) {
        throw new Error("PostgreSQL readiness check failed");
    }

    try {
        await verifyMailer();
        logger.info("smtp_ready");
    } catch (error) {
        logger.warn("smtp_not_ready", {
            error: String(error?.message || error).slice(0, 500),
        });
    }
}

async function shutdown(signal, exitCode = 0) {
    if (shuttingDown) return;
    shuttingDown = true;

    logger.info("shutdown_started", { signal });
    stopNotificationWorker();

    const forceTimer = setTimeout(() => {
        logger.error("shutdown_forced");
        process.exit(1);
    }, 10000);
    forceTimer.unref();

    server.close(async (error) => {
        if (error) {
            logger.error("http_close_failed", {
                error: String(error?.message || error),
            });
        }

        try {
            await pool.end();
        } finally {
            clearTimeout(forceTimer);
            process.exit(error ? 1 : exitCode);
        }
    });
}

process.on("SIGTERM", () => void shutdown("SIGTERM"));
process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("uncaughtException", (error) => {
    logger.error("uncaught_exception", {
        error: String(error?.stack || error),
    });
    void shutdown("uncaughtException", 1);
});
process.on("unhandledRejection", (error) => {
    logger.error("unhandled_rejection", {
        error: String(error?.stack || error),
    });
});

try {
    await startupChecks();

    server.listen(config.port, config.host, () => {
        logger.info("server_started", {
            host: config.host,
            port: config.port,
            node_env: config.nodeEnv,
        });

        startNotificationWorker();
    });
} catch (error) {
    logger.error("startup_failed", {
        error: String(error?.stack || error),
    });
    await pool.end().catch(() => {});
    process.exit(1);
}
