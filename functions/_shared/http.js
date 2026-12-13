export class HttpError extends Error {
    constructor(status, message) {
        super(message);
        this.status = status;
    }
}

export function json(body, status = 200, headers = {}) {
    return new Response(JSON.stringify(body), {
        status,
        headers: Object.assign({
            "Content-Type": "application/json; charset=utf-8",
            "Cache-Control": "no-store"
        }, headers)
    });
}

export function errorResponse(error) {
    if (error instanceof HttpError) {
        return json({ error: error.message }, error.status);
    }

    console.error("Pages Function request failed.", error);
    return json({ error: "The request could not be completed. Please try again." }, 500);
}

export async function readJson(request, maxBytes = 600000) {
    const contentType = request.headers.get("Content-Type") || "";
    if (!contentType.toLowerCase().startsWith("application/json")) {
        throw new HttpError(415, "Send this request as JSON.");
    }

    const contentLength = Number(request.headers.get("Content-Length"));
    if (Number.isFinite(contentLength) && contentLength > maxBytes) {
        throw new HttpError(413, "The submitted data is too large.");
    }

    const text = await request.text();
    if (new TextEncoder().encode(text).byteLength > maxBytes) {
        throw new HttpError(413, "The submitted data is too large.");
    }

    let value;
    try {
        value = JSON.parse(text);
    } catch (error) {
        throw new HttpError(400, "The request body is not valid JSON.");
    }

    if (!value || typeof value !== "object" || Array.isArray(value)) {
        throw new HttpError(400, "The request body must be an object.");
    }
    return value;
}

export function requireDatabase(env) {
    if (!env.DB) {
        throw new HttpError(503, "The D1 database binding is not configured.");
    }
    return env.DB;
}

export function requireMediaBucket(env) {
    if (!env.MEDIA) {
        throw new HttpError(503, "The R2 media binding is not configured.");
    }
    return env.MEDIA;
}

export function requireSameOrigin(request) {
    const origin = request.headers.get("Origin");
    if (!origin || origin !== new URL(request.url).origin) {
        throw new HttpError(403, "This request is not allowed from this website.");
    }

    const fetchSite = request.headers.get("Sec-Fetch-Site");
    if (fetchSite && fetchSite !== "same-origin" && fetchSite !== "none") {
        throw new HttpError(403, "This request is not allowed from another website.");
    }
}
