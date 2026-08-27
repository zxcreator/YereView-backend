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

function cleanText(value) {
    return typeof value === "string" ? value.trim() : "";
}

function lengthBetween(value, min, max) {
    return value.length >= min && value.length <= max;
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

    const errors = {};

    if (!lengthBetween(lead.name, 2, 100)) {
        errors.name = "Անունը պետք է պարունակի 2-ից 100 նիշ։";
    }

    if (!lengthBetween(lead.email, 3, 254) || !EMAIL_RE.test(lead.email)) {
        errors.email = "Նշեք վավեր էլ. փոստի հասցե։";
    }

    if (!lengthBetween(lead.phone, 6, 30)) {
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
        errors,
        honeypotTriggered: lead.website.length > 0,
    };
}
