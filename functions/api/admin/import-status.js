import { requireAdmin } from "../../_shared/auth.js";
import { errorResponse, json, requireDatabase } from "../../_shared/http.js";

export async function onRequestGet({ request, env }) {
    try {
        await requireAdmin(request, env);
        const db = requireDatabase(env);
        const imported = await db.prepare("SELECT value FROM app_state WHERE key = ?1")
            .bind("legacy_import_v1")
            .first();
        return json({ imported: Boolean(imported) });
    } catch (error) {
        return errorResponse(error);
    }
}
