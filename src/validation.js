const INDUSTRIES = new Set([
    "technology",
    "construction-real-estate",
    "finance",
    "retail",
    "food",
    "tourism",
    "healthcare",
    "automotive",
    "education",
    "beauty",
    "other",
]);
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Keep in sync with isValidPhone() in the landing page's assets/js/lead-form.js.
const PHONE_CHARS_RE = /^\+?[\d\s().\-‑–]+$/;
const PHONE_MIN_DIGITS = 8;
const PHONE_MAX_DIGITS = 15;

function cleanText(value) {
    return typeof value === "string" ? value.trim() : "";
}

function lengthBetween(value, min, max) {
    return value.length >= min && value.length <= max;
}

function isValidPhone(value) {
    const digits = value.replace(/\D/g, "").length;
    return PHONE_CHARS_RE.test(value) && digits >= PHONE_MIN_DIGITS && digits <= PHONE_MAX_DIGITS;
}

export function validateLeadPayload(input) {
    const payload = input && typeof input === "object" && !Array.isArray(input) ? input : {};

    const lead = {
        name: cleanText(payload.name),
        email: cleanText(payload.email).toLowerCase(),
        phone: cleanText(payload.phone),
        industry: cleanText(payload.industry),
        message: cleanText(payload.message),
        website: cleanText(payload.website),
    };

    // Optional: lets a retried submission be recognised as the same lead.
    const submissionId = cleanText(payload.submissionId).toLowerCase();

    const errors = {};

    if (!lengthBetween(lead.name, 2, 100)) {
        errors.name = "Անունը պետք է պարունակի 2-ից 100 նիշ։";
    }

    if (!lengthBetween(lead.email, 3, 254) || !EMAIL_RE.test(lead.email)) {
        errors.email = "Նշեք վավեր էլ. փոստի հասցե։";
    }

    if (!lengthBetween(lead.phone, 6, 30) || !isValidPhone(lead.phone)) {
        errors.phone = "Նշեք վավեր հեռախոսահամար։";
    }

    if (!INDUSTRIES.has(lead.industry)) {
        errors.industry = "Ընտրեք գործունեության ոլորտը։";
    }

    if (lead.message.length > 2000) {
        errors.message = "Հաղորդագրությունը չի կարող գերազանցել 2000 նիշը։";
    }

    return {
        ok: Object.keys(errors).length === 0,
        lead,
        submissionId: UUID_RE.test(submissionId) ? submissionId : null,
        errors,
        honeypotTriggered: lead.website.length > 0,
    };
}
