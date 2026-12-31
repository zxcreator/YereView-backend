#Yereview.am 
advertising player

# YereView Backend

Production lead API for the YereView website.

## Endpoints

- `POST /api/leads` — stores a validated lead in PostgreSQL.
- `GET /healthz` — process liveness.
- `GET /readyz` — PostgreSQL readiness.

The API persists the lead before email delivery. Email notifications are processed by a durable PostgreSQL-backed retry queue in the same service, so an SMTP outage does not lose the lead.

## Secrets

Do **not** place production credentials inside this directory or Git. Use `/etc/yereview/backend.env` with mode `0640 root:yereview`.

Use a Zoho app password for `MAIL_PASS`. Verify the correct Zoho SMTP host/data center before deployment.
