import test from "node:test";
import assert from "node:assert/strict";
import { validateLeadPayload } from "../src/validation.js";

test("accepts a valid website lead", () => {
    const result = validateLeadPayload({
        name: "Արման",
        email: "arman@example.com",
        phone: "+37499123456",
        industry: "technology",
        message: "Կցանկանայի ստանալ առաջարկ։",
        website: "",
    });

    assert.equal(result.ok, true);
    assert.equal(result.honeypotTriggered, false);
    assert.equal(result.lead.email, "arman@example.com");
});

test("rejects missing required fields", () => {
    const result = validateLeadPayload({});

    assert.equal(result.ok, false);
    assert.ok(result.errors.name);
    assert.ok(result.errors.email);
    assert.ok(result.errors.phone);
    assert.ok(result.errors.industry);
});

test("rejects unsupported industry", () => {
    const result = validateLeadPayload({
        name: "Test User",
        email: "test@example.com",
        phone: "+37499123456",
        industry: "unknown",
        message: "",
        website: "",
    });

    assert.equal(result.ok, false);
    assert.ok(result.errors.industry);
});

test("detects honeypot input", () => {
    const result = validateLeadPayload({
        name: "Test User",
        email: "test@example.com",
        phone: "+37499123456",
        industry: "technology",
        message: "",
        website: "spam.example",
    });

    assert.equal(result.honeypotTriggered, true);
});

test("enforces message limit", () => {
    const result = validateLeadPayload({
        name: "Test User",
        email: "test@example.com",
        phone: "+37499123456",
        industry: "technology",
        message: "x".repeat(2001),
        website: "",
    });

    assert.equal(result.ok, false);
    assert.ok(result.errors.message);
});

test("accepts all supported industries", () => {
    const industries = [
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
    ];

    for (const industry of industries) {
        const result = validateLeadPayload({
            name: "Test User",
            email: "test@example.com",
            phone: "+37499123456",
            industry,
            message: "",
            website: "",
        });

        assert.equal(
            result.ok,
            true,
            `Expected industry "${industry}" to be accepted`,
        );
    }
});

test("rejects legacy industries for new leads", () => {
    const legacyIndustries = [
        "media",
        "marketing",
        "services",
    ];

    for (const industry of legacyIndustries) {
        const result = validateLeadPayload({
            name: "Test User",
            email: "test@example.com",
            phone: "+37499123456",
            industry,
            message: "",
            website: "",
        });

        assert.equal(
            result.ok,
            false,
            `Expected legacy industry "${industry}" to be rejected`,
        );

        assert.ok(result.errors.industry);
    }
});

const VALID_LEAD = {
    name: "Test User",
    email: "test@example.com",
    phone: "+37499123456",
    industry: "other",
};

test("accepts common phone formats", () => {
    for (const phone of ["+374 99 123-456", "099123456", "(010) 12-34-56", "0037499123456", "+1 (415) 555-0100"]) {
        const result = validateLeadPayload({ ...VALID_LEAD, phone });
        assert.equal(result.ok, true, `Expected phone "${phone}" to be accepted`);
    }
});

test("rejects values that are not phone numbers", () => {
    for (const phone of ["abcdef", "------", "123456", "099123456 abc", "1234567890123456"]) {
        const result = validateLeadPayload({ ...VALID_LEAD, phone });
        assert.ok(result.errors.phone, `Expected phone "${phone}" to be rejected`);
    }
});

test("keeps a valid submission id and ignores anything else", () => {
    const submissionId = "3f2b8c1e-5d4a-4b6f-9e7d-1a2b3c4d5e6f";

    assert.equal(validateLeadPayload({ ...VALID_LEAD, submissionId }).submissionId, submissionId);
    assert.equal(validateLeadPayload({ ...VALID_LEAD, submissionId: "not-a-uuid" }).submissionId, null);
    assert.equal(validateLeadPayload(VALID_LEAD).submissionId, null);
    assert.equal(validateLeadPayload(VALID_LEAD).ok, true);
});
