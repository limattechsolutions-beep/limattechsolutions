import { clearedSessionCookie } from "../../_shared/auth.js";
import { errorResponse, json, requireSameOrigin } from "../../_shared/http.js";

export async function onRequestPost({ request }) {
    try {
        requireSameOrigin(request);
        return json({ authenticated: false }, 200, {
            "Set-Cookie": clearedSessionCookie()
        });
    } catch (error) {
        return errorResponse(error);
    }
}
