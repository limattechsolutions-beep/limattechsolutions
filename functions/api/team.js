import { listContent } from "../_shared/content-api.js";
import { errorResponse, json, requireDatabase } from "../_shared/http.js";

export async function onRequestGet({ env }) {
    try {
        requireDatabase(env);
        return json(await listContent(env, "team"));
    } catch (error) {
        return errorResponse(error);
    }
}
