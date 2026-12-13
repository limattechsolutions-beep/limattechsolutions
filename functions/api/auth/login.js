import { createSessionCookie } from "../../_shared/auth.js";
import { HttpError, errorResponse, json, readJson, requireDatabase, requireSameOrigin } from "../../_shared/http.js";

const encoder = new TextEncoder();
const ATTEMPT_WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 5;

async function hashIp(ip, secret) {
    const key = await crypto.subtle.importKey(
        "raw",
        encoder.encode(secret),
        { name: "HMAC", hash: "SHA-256" },
        false,
        ["sign"]
    );
    const signature = new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(ip)));
    return Array.from(signature).map(function (byte) {
        return byte.toString(16).padStart(2, "0");
    }).join("");
}

async function equalSecret(candidate, expected) {
    const candidateDigest = new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(candidate)));
    const expectedDigest = new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(expected)));
    let difference = 0;
    for (let index = 0; index < candidateDigest.length; index += 1) {
        difference |= candidateDigest[index] ^ expectedDigest[index];
    }
    return difference === 0;
}

async function recordAttempt(db, ipHash) {
    const now = Date.now();
    const result = await db.prepare(
        "INSERT INTO login_attempts (ip_hash, first_attempt_at, attempts) VALUES (?1, ?2, 1) " +
        "ON CONFLICT(ip_hash) DO UPDATE SET " +
        "attempts = CASE WHEN login_attempts.first_attempt_at <= ?3 THEN 1 ELSE login_attempts.attempts + 1 END, " +
        "first_attempt_at = CASE WHEN login_attempts.first_attempt_at <= ?3 THEN ?2 ELSE login_attempts.first_attempt_at END " +
        "RETURNING attempts"
    ).bind(ipHash, now, now - ATTEMPT_WINDOW_MS).first();
    return result.attempts;
}

function normalizeEmail(value) {
    return typeof value === "string" ? value.trim().toLowerCase() : "";
}

function isValidEmail(value) {
    return value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export async function onRequestPost({ request, env }) {
    try {
        requireSameOrigin(request);
        const db = requireDatabase(env);
        const adminEmail = normalizeEmail(env.ADMIN_EMAIL);
        if (!isValidEmail(adminEmail)) {
            throw new HttpError(503, "Admin login is not configured. Set a valid ADMIN_EMAIL secret in Cloudflare.");
        }
        if (typeof env.ADMIN_PASSWORD !== "string" || env.ADMIN_PASSWORD.length < 16) {
            throw new HttpError(503, "Admin login is not configured. Set a strong ADMIN_PASSWORD secret in Cloudflare.");
        }
        if (typeof env.SESSION_SECRET !== "string" || env.SESSION_SECRET.length < 32) {
            throw new HttpError(503, "Admin login is not configured. Set the SESSION_SECRET in Cloudflare.");
        }

        const ip = request.headers.get("CF-Connecting-IP") || "unknown";
        const ipHash = await hashIp(ip, env.SESSION_SECRET);
        const attempts = await recordAttempt(db, ipHash);
        if (attempts > MAX_ATTEMPTS) {
            return json({ error: "Too many sign-in attempts. Wait 15 minutes and try again." }, 429);
        }

        const body = await readJson(request, 2048);
        const suppliedEmail = normalizeEmail(body.email);
        const suppliedPassword = typeof body.password === "string" && body.password.length <= 256
            ? body.password
            : "";
        const [emailMatches, passwordMatches] = await Promise.all([
            equalSecret(suppliedEmail, adminEmail),
            equalSecret(suppliedPassword, env.ADMIN_PASSWORD)
        ]);
        if (!emailMatches || !passwordMatches) {
            return json({ error: "The email or password is incorrect." }, 401);
        }

        await db.prepare("DELETE FROM login_attempts WHERE ip_hash = ?1").bind(ipHash).run();
        return json({ authenticated: true }, 200, {
            "Set-Cookie": await createSessionCookie(env)
        });
    } catch (error) {
        return errorResponse(error);
    }
}
