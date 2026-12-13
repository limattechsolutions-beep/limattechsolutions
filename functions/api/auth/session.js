import { hasAdminSession } from "../../_shared/auth.js";
import { errorResponse, json } from "../../_shared/http.js";

export async function onRequestGet({ request, env }) {
    try {
        return json({ authenticated: await hasAdminSession(request, env) });
    } catch (error) {
        return errorResponse(error);
    }
}
