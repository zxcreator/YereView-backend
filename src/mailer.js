import nodemailer from "nodemailer";
import { config } from "./config.js";

const transporter = nodemailer.createTransport({
    host: config.mailHost,
    port: config.mailPort,
    secure: config.mailSecure,
    auth: {
        user: config.mailUser,
        pass: config.mailPass,
    },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
});

const INDUSTRY_LABELS = Object.freeze({
    media: "Մեդիա",
    marketing: "Մարկետինգ",
    food: "Սնունդ",
    services: "Ծառայություններ",
    other: "Այլ",
});

function escapeHtml(value) {
    return String(value ?? "")
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#039;");
}

export async function verifyMailer() {
    return transporter.verify();
}

export async function sendLeadNotification(lead) {
    const industry = INDUSTRY_LABELS[lead.industry] || lead.industry;
    const message = lead.message || "—";
    const createdAt = lead.created_at instanceof Date ? lead.created_at.toISOString() : String(lead.created_at);

    return transporter.sendMail({
        from: config.mailFrom,
        to: config.mailTo,
        replyTo: lead.email,
        subject: `YereView — նոր գովազդային հարցում (${lead.name})`,
        text: [
            "YereView կայքից ստացվել է նոր հարցում։",
            "",
            `ID: ${lead.id}`,
            `Անուն: ${lead.name}`,
            `Էլ. փոստ: ${lead.email}`,
            `Հեռախոս: ${lead.phone}`,
            `Ոլորտ: ${industry}`,
            `Հաղորդագրություն: ${message}`,
            `Ստեղծվել է: ${createdAt}`,
        ].join("\n"),
        html: `
            <h2>YereView կայքից նոր հարցում</h2>
            <table cellpadding="6" cellspacing="0" border="0">
                <tr><td><strong>ID</strong></td><td>${escapeHtml(lead.id)}</td></tr>
                <tr><td><strong>Անուն</strong></td><td>${escapeHtml(lead.name)}</td></tr>
                <tr><td><strong>Էլ. փոստ</strong></td><td>${escapeHtml(lead.email)}</td></tr>
                <tr><td><strong>Հեռախոս</strong></td><td>${escapeHtml(lead.phone)}</td></tr>
                <tr><td><strong>Ոլորտ</strong></td><td>${escapeHtml(industry)}</td></tr>
                <tr><td><strong>Հաղորդագրություն</strong></td><td>${escapeHtml(message).replaceAll("\n", "<br>")}</td></tr>
                <tr><td><strong>Ստեղծվել է</strong></td><td>${escapeHtml(createdAt)}</td></tr>
            </table>
        `,
    });
}
