BEGIN;

CREATE TABLE IF NOT EXISTS leads (
    id UUID PRIMARY KEY,
    name TEXT NOT NULL CHECK (char_length(name) BETWEEN 2 AND 100),
    email TEXT NOT NULL CHECK (char_length(email) BETWEEN 3 AND 254),
    phone TEXT NOT NULL CHECK (char_length(phone) BETWEEN 6 AND 30),
    industry TEXT NOT NULL CHECK (industry IN ('media', 'marketing', 'food', 'services', 'other')),
    message TEXT NULL CHECK (message IS NULL OR char_length(message) <= 2000),
    source TEXT NOT NULL DEFAULT 'website' CHECK (source IN ('website')),
    ip_address INET NULL,
    user_agent TEXT NULL,
    status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'contacted', 'qualified', 'closed', 'spam')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS leads_created_at_idx
    ON leads (created_at DESC);

CREATE INDEX IF NOT EXISTS leads_status_created_at_idx
    ON leads (status, created_at DESC);

CREATE TABLE IF NOT EXISTS lead_notifications (
    lead_id UUID PRIMARY KEY REFERENCES leads(id) ON DELETE CASCADE,
    status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'sending', 'retry', 'sent', 'failed')),
    attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
    next_attempt_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    locked_at TIMESTAMPTZ NULL,
    sent_at TIMESTAMPTZ NULL,
    last_error TEXT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS lead_notifications_queue_idx
    ON lead_notifications (status, next_attempt_at)
    WHERE status IN ('pending', 'retry', 'sending');

COMMIT;
