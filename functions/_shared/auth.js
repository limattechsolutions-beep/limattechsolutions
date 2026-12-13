import { HttpError } from "./http.js";

const COOKIE_NAME = "limat_admin_session";
const SESSION_SECONDS = 8 * 60 * 60;
const encoder = new TextEncoder();

function toBase64Url(bytes) {
    let binary = "";
    bytes.forEach(function (byte) {
        binary += String.fromCharCode(byte);
    });
    return btoa(binary).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}

function fromBase64Url(value) {
    const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64 + "=".repeat((4 - base64.length % 4) % 4);
    const binary = atob(padded);
    return Uint8Array.from(binary, function (character) {
        return character.charCodeAt(0);
    });
}

function sessionSecret(env) {
    if (typeof env.SESSION_SECRET !== "string" || env.SESSION_SECRET.length < 32) {
        throw new HttpError(503, "Admin login is not configured. Set the SESSION_SECRET in Cloudflare.");
    }
    return env.SESSION_SECRET;
}

async function signingKey(secret) {
    return crypto.subtle.importKey(
        "raw",
        encoder.encode(secret),
        { name: "HMAC", hash: "SHA-256" },
        false,
        ["sign", "verify"]
    );
}

export async function createSessionCookie(env) {
    const now = Math.floor(Date.now() / 1000);
    const payload = toBase64Url(encoder.encode(JSON.stringify({
        sub: "admin",
        iat: now,
        exp: now + SESSION_SECONDS
    })));
    const key = await signingKey(sessionSecret(env));
    const signature = new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(payload)));
    const token = payload + "." + toBase64Url(signature);
    return COOKIE_NAME + "=" + token + "; Path=/api; Max-Age=" + SESSION_SECONDS + "; HttpOnly; Secure; SameSite=Strict";
}

function getCookie(request) {
    const cookies = request.headers.get("Cookie") || "";
    const entry = cookies.split(";").map(function (part) {
        return part.trim();
    }).find(function (part) {
        return part.startsWith(COOKIE_NAME + "=");
    });
    return entry ? entry.slice(COOKIE_NAME.length + 1) : "";
}

export async function hasAdminSession(request, env) {
    const token = getCookie(request);
    if (!token || token.length > 2048) return false;

    const parts = token.split(".");
    if (parts.length !== 2) return false;

    try {
        const key = await signingKey(sessionSecret(env));
        const valid = await crypto.subtle.verify(
            "HMAC",
            key,
            fromBase64Url(parts[1]),
            encoder.encode(parts[0])
        );
        if (!valid) return false;

        const payload = JSON.parse(new TextDecoder().decode(fromBase64Url(parts[0])));
        const now = Math.floor(Date.now() / 1000);
        return payload.sub === "admin" &&
            Number.isSafeInteger(payload.exp) &&
            payload.exp > now &&
            Number.isSafeInteger(payload.iat) &&
            payload.iat <= now;
    } catch (error) {
        return false;
    }
}

export async function requireAdmin(request, env) {
    if (!await hasAdminSession(request, env)) {
        throw new HttpError(401, "Please sign in as the site administrator.");
    }
}

export function clearedSessionCookie() {
    return COOKIE_NAME + "=; Path=/api; Max-Age=0; HttpOnly; Secure; SameSite=Strict";
}
