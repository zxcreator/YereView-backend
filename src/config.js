function required(name) {
    const value = process.env[name];

    if (!value || !value.trim()) {
        throw new Error(`Missing required environment variable: ${name}`);
    }

    return value.trim();
}

function integer(name, fallback, { min = 0, max = Number.MAX_SAFE_INTEGER } = {}) {
    const raw = process.env[name];
    const value = raw === undefined || raw === "" ? fallback : Number.parseInt(raw, 10);

    if (!Number.isInteger(value) || value < min || value > max) {
        throw new Error(`Invalid integer environment variable: ${name}`);
    }

    return value;
}

function boolean(name, fallback = false) {
    const raw = process.env[name];

    if (raw === undefined || raw === "") {
        return fallback;
    }

    if (raw === "true") return true;
    if (raw === "false") return false;

    throw new Error(`Invalid boolean environment variable: ${name}`);
}

const nodeEnv = process.env.NODE_ENV || "production";

export const config = Object.freeze({
    nodeEnv,
    host: process.env.HOST || "127.0.0.1",
    port: integer("PORT", 3001, { min: 1, max: 65535 }),
    trustProxy: integer("TRUST_PROXY", 1, { min: 0, max: 10 }),
    publicSiteOrigin: required("PUBLIC_SITE_ORIGIN").replace(/\/$/, ""),

    databaseUrl: required("DATABASE_URL"),
    dbPoolMax: integer("DB_POOL_MAX", 10, { min: 1, max: 50 }),
    dbSsl: boolean("DB_SSL", false),

    leadRateLimitWindowMs: integer("LEAD_RATE_LIMIT_WINDOW_MS", 900000, { min: 60000, max: 86400000 }),
    leadRateLimitMax: integer("LEAD_RATE_LIMIT_MAX", 5, { min: 1, max: 100 }),
    leadAttemptLimitMax: integer("LEAD_ATTEMPT_LIMIT_MAX", 30, { min: 1, max: 1000 }),

    mailHost: required("MAIL_HOST"),
    mailPort: integer("MAIL_PORT", 465, { min: 1, max: 65535 }),
    mailSecure: boolean("MAIL_SECURE", true),
    mailUser: required("MAIL_USER"),
    mailPass: required("MAIL_PASS"),
    mailFrom: required("MAIL_FROM"),
    mailTo: required("MAIL_TO"),

    notificationPollMs: integer("NOTIFICATION_POLL_MS", 15000, { min: 5000, max: 300000 }),
    notificationMaxAttempts: integer("NOTIFICATION_MAX_ATTEMPTS", 10, { min: 1, max: 50 }),
    notificationLockTimeoutMs: integer("NOTIFICATION_LOCK_TIMEOUT_MS", 600000, { min: 60000, max: 3600000 }),
});
