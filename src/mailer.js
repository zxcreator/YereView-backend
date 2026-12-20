import nodemailer from "nodemailer";
import { config } from "./config.js";

const mailTransport = process.env.MAIL_TRANSPORT || "smtp";

if (!["smtp", "json"].includes(mailTransport)) {
    throw new Error("Invalid MAIL_TRANSPORT");
}

const transporter = nodemailer.createTransport(
    mailTransport === "json"
        ? { jsonTransport: true }
        : {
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
    "technology": "ՏՏ և տեխնոլոգիաներ",
    "construction-real-estate": "Շինարարություն և անշարժ գույք",
    "finance": "Ֆինանսներ և ապահովագրություն",
    "retail": "Առևտուր և մանրածախ վաճառք",
    "food": "Ռեստորաններ և հանրային սնունդ",
    "tourism": "Զբոսաշրջություն և հյուրանոցային ծառայություններ",
    "healthcare": "Առողջապահություն և դեղագործություն",
    "automotive": "Ավտոմոբիլային ոլորտ",
    "education": "Կրթություն և ուսուցում",
    "beauty": "Գեղեցկություն և անձնական խնամք",
    "other": "Այլ ոլորտ",
});

function escapeHtml(value) {
    return String(value ?? "")
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#039;");
}

const YEREVAN_DATE_TIME_FORMATTER =
    new Intl.DateTimeFormat(
        "en-GB",
        {
            timeZone:
                "Asia/Yerevan",

            year:
                "numeric",

            month:
                "2-digit",

            day:
                "2-digit",

            hour:
                "2-digit",

            minute:
                "2-digit",

            hourCycle:
                "h23",
        },
    );


function formatYerevanDateTime(value) {

    const date =
        value instanceof Date
            ? value
            : new Date(value);


    if (
        Number.isNaN(
            date.getTime(),
        )
    ) {
        return String(
            value ?? "—",
        );
    }


    const parts =
        Object.fromEntries(
            YEREVAN_DATE_TIME_FORMATTER
                .formatToParts(date)
                .filter(
                    (part) =>
                        part.type !==
                        "literal",
                )
                .map(
                    (part) => [
                        part.type,
                        part.value,
                    ],
                ),
        );


    return `${parts.day}.${parts.month}.${parts.year} ${parts.hour}:${parts.minute}`;
}


export async function verifyMailer() {
    if (mailTransport === "json") {
        return true;
    }

    return transporter.verify();
}

export async function sendLeadNotification(lead) {
    const industry = INDUSTRY_LABELS[lead.industry] || lead.industry;
    const message = lead.message || "—";
    const createdAt =
        formatYerevanDateTime(
            lead.created_at,
        );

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
