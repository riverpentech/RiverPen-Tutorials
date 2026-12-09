import { httpError } from "";

// Safaricom Daraja (M-Pesa) client. Credentials are read from server-side
// secrets only — they are never sent to the browser, and no amount, phone
// number or transaction state is ever trusted from the client.

const SANDBOX = "https://sandbox.safaricom.co.ke";
const PRODUCTION = "https://api.safaricom.co.ke";

export function mpesaConfig() {
    const consumerKey = secrets.get("MPESA_CONSUMER_KEY");
    const consumerSecret = secrets.get("MPESA_CONSUMER_SECRET");
    const shortcode = secrets.get("MPESA_SHORTCODE") || secrets.get("MPESA_BUSINESS_SHORTCODE");
    const passkey = secrets.get("MPESA_PASSKEY");
    const environment = (secrets.get("MPESA_ENVIRONMENT") || "sandbox").toLowerCase();
    if (!consumerKey || !consumerSecret || !shortcode || !passkey) return null;
    return {
        consumerKey,
        consumerSecret,
        shortcode,
        passkey,
        environment: environment === "production" ? "production" : "sandbox",
        baseUrl: environment === "production" ? PRODUCTION : SANDBOX,
        callbackUrl: secrets.get("MPESA_CALLBACK_URL") || "",
    };
}

export function isMpesaConfigured() {
    return Boolean(mpesaConfig());
}

function nairobiTimestamp(date = new Date()) {
    const parts = new Intl.DateTimeFormat("en-GB", {
        timeZone: "Africa/Nairobi",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false,
    }).formatToParts(date);
    const get = (type) => parts.find((part) => part.type === type)?.value || "00";
    return `${get("year")}${get("month")}${get("day")}${get("hour")}${get("minute")}${get("second")}`;
}

async function accessToken(config) {
    const credentials = btoa(`${config.consumerKey}:${config.consumerSecret}`);
    const response = await fetch(`${config.baseUrl}/oauth/v1/generate?grant_type=client_credentials`, {
        headers: { Authorization: `Basic ${credentials}` },
    });
    if (!response.ok) {
        throw httpError("M-Pesa authorisation failed. Check the Daraja credentials.", 502);
    }
    const payload = await response.json();
    if (!payload?.access_token) throw httpError("M-Pesa returned no access token.", 502);
    return payload.access_token;
}

export function normalisePhone(input = "") {
    const digits = String(input).replace(/\D/g, "");
    if (digits.startsWith("254") && digits.length === 12) return digits;
    if (digits.startsWith("0") && digits.length === 10) return `254${digits.slice(1)}`;
    if (digits.startsWith("7") && digits.length === 9) return `254${digits}`;
    if (digits.startsWith("1") && digits.length === 9) return `254${digits}`;
    return null;
}

/** Initiates an STK push. Returns Daraja identifiers; never a payment outcome. */
export async function stkPush({ phone, amount, accountReference, description, callbackUrl }) {
    const config = mpesaConfig();
    if (!config) throw httpError("M-Pesa is not configured on this deployment.", 503);
    const msisdn = normalisePhone(phone);
    if (!msisdn) throw httpError("Enter a valid M-Pesa phone number, e.g. 0712 345 678.", 400);
    const roundedAmount = Math.max(1, Math.round(Number(amount)));
    const timestamp = nairobiTimestamp();
    const password = btoa(`${config.shortcode}${config.passkey}${timestamp}`);
    const token = await accessToken(config);

    const response = await fetch(`${config.baseUrl}/mpesa/stkpush/v1/processrequest`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({
            BusinessShortCode: config.shortcode,
            Password: password,
            Timestamp: timestamp,
            TransactionType: "CustomerPayBillOnline",
            Amount: roundedAmount,
            PartyA: msisdn,
            PartyB: config.shortcode,
            PhoneNumber: msisdn,
            CallBackURL: callbackUrl || config.callbackUrl,
            AccountReference: accountReference.slice(0, 12),
            TransactionDesc: description.slice(0, 60),
        }),
    });

    const payload = await response.json().catch(() => ({}));
    if (!response.ok || payload?.ResponseCode !== "0") {
        return {
            ok: false,
            reason: payload?.errorMessage || payload?.ResponseDescription || "The M-Pesa request was rejected.",
            raw: payload,
            phone: msisdn,
            environment: config.environment,
        };
    }
    return {
        ok: true,
        merchantRequestId: payload.MerchantRequestID,
        checkoutRequestId: payload.CheckoutRequestID,
        customerMessage: payload.CustomerMessage,
        phone: msisdn,
        environment: config.environment,
    };
}

/** Reconciliation: asks Daraja for the true state of a prompt. */
export async function stkQuery({ checkoutRequestId }) {
    const config = mpesaConfig();
    if (!config) throw httpError("M-Pesa is not configured on this deployment.", 503);
    const timestamp = nairobiTimestamp();
    const password = btoa(`${config.shortcode}${config.passkey}${timestamp}`);
    const token = await accessToken(config);
    const response = await fetch(`${config.baseUrl}/mpesa/stkpushquery/v1/query`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({
            BusinessShortCode: config.shortcode,
            Password: password,
            Timestamp: timestamp,
            CheckoutRequestID: checkoutRequestId,
        }),
    });
    const payload = await response.json().catch(() => ({}));
    return { ok: response.ok, raw: payload };
}

export function mpesaEnvironment() {
    return mpesaConfig()?.environment || "unconfigured";
}