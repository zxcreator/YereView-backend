import crypto from "node:crypto";
import express from "express";
import { rateLimit } from "express-rate-limit";
import { config } from "./config.js";
import { databaseReady } from "./db.js";
import { createLead } from "./leads.js";
import { validateLeadPayload } from "./validation.js";
import { logger } from "./logger.js";

export function createApp() {
    const app = express();

    app.disable("x-powered-by");
    app.set("trust proxy", config.trustProxy);

    app.use((req, res, next) => {
        const requestId = req.get("x-request-id") || crypto.randomUUID();
        req.requestId = requestId;

        res.set({
            "X-Request-Id": requestId,
            "X-Content-Type-Options": "nosniff",
            "Cache-Control": "no-store",
        });

        next();
    });

    app.use(express.json({ limit: "16kb", strict: true }));

    app.get("/healthz", (req, res) => {
        res.status(200).json({ ok: true });
    });

    app.get("/readyz", async (req, res) => {
        try {
            const ok = await databaseReady();
            res.status(ok ? 200 : 503).json({ ok });
        } catch {
            res.status(503).json({ ok: false });
        }
    });

    function rejectRateLimited(req, res) {
        logger.warn("lead_rate_limited", {
            request_id: req.requestId,
            ip: req.ip,
        });

        res.status(429).json({
            ok: false,
            code: "RATE_LIMITED",
            message: "Չափազանց շատ հարցումներ են ուղարկվել։ Խնդրում ենք փորձել մի փոքր ուշ։",
        });
    }

    // Generous limit on every attempt, so automated traffic is still stopped.
    const attemptLimiter = rateLimit({
        windowMs: config.leadRateLimitWindowMs,
        limit: config.leadAttemptLimitMax,
        standardHeaders: false,
        legacyHeaders: false,
        handler: rejectRateLimited,
    });

    // Strict limit on accepted leads only: mistyped forms do not use it up.
    const leadLimiter = rateLimit({
        windowMs: config.leadRateLimitWindowMs,
        limit: config.leadRateLimitMax,
        standardHeaders: "draft-7",
        legacyHeaders: false,
        skipFailedRequests: true,
        handler: rejectRateLimited,
    });

    app.post("/api/leads", attemptLimiter, leadLimiter, async (req, res, next) => {
        try {
            if (!req.is("application/json")) {
                return res.status(415).json({
                    ok: false,
                    code: "UNSUPPORTED_MEDIA_TYPE",
                    message: "Հարցման ձևաչափը չի աջակցվում։",
                });
            }

            const origin = req.get("origin");
            if (origin && origin !== config.publicSiteOrigin) {
                logger.warn("lead_origin_rejected", {
                    request_id: req.requestId,
                    origin,
                });

                return res.status(403).json({
                    ok: false,
                    code: "ORIGIN_REJECTED",
                    message: "Հարցումը մերժվել է։",
                });
            }

            const validation = validateLeadPayload(req.body);

            if (validation.honeypotTriggered) {
                logger.info("lead_honeypot_dropped", {
                    request_id: req.requestId,
                    ip: req.ip,
                });

                return res.status(201).json({ ok: true });
            }

            if (!validation.ok) {
                return res.status(422).json({
                    ok: false,
                    code: "VALIDATION_ERROR",
                    message: "Խնդրում ենք ստուգել լրացված տվյալները։",
                    fields: validation.errors,
                });
            }

            const { id: leadId, duplicate } = await createLead({
                lead: validation.lead,
                submissionId: validation.submissionId,
                ip: req.ip,
                userAgent: req.get("user-agent")?.slice(0, 1000) || null,
            });

            logger.info(duplicate ? "lead_duplicate_ignored" : "lead_created", {
                request_id: req.requestId,
                lead_id: leadId,
            });

            return res.status(201).json({
                ok: true,
                id: leadId,
            });
        } catch (error) {
            return next(error);
        }
    });

    app.use((req, res) => {
        res.status(404).json({
            ok: false,
            code: "NOT_FOUND",
        });
    });

    app.use((error, req, res, next) => {
        if (res.headersSent) {
            return next(error);
        }

        logger.error("request_failed", {
            request_id: req.requestId,
            method: req.method,
            path: req.path,
            error: String(error?.message || error).slice(0, 1000),
        });

        if (error?.type === "entity.too.large") {
            return res.status(413).json({
                ok: false,
                code: "PAYLOAD_TOO_LARGE",
                message: "Հարցման ծավալը չափազանց մեծ է։",
            });
        }

        if (error instanceof SyntaxError && error?.status === 400 && "body" in error) {
            return res.status(400).json({
                ok: false,
                code: "INVALID_JSON",
                message: "Հարցման ձևաչափը սխալ է։",
            });
        }

        return res.status(500).json({
            ok: false,
            code: "INTERNAL_ERROR",
            message: "Տեխնիկական սխալ է տեղի ունեցել։ Խնդրում ենք փորձել կրկին։",
        });
    });

    return app;
}
