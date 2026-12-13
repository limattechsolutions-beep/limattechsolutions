import { requireAdmin } from "../../_shared/auth.js";
import { importLegacyContent } from "../../_shared/content-api.js";
import { errorResponse, json, readJson, requireSameOrigin } from "../../_shared/http.js";

export async function onRequestPost({ request, env }) {
    try {
        requireSameOrigin(request);
        await requireAdmin(request, env);
        const imported = await importLegacyContent(env, await readJson(request, 8 * 1024 * 1024));
        return json({ imported: true, counts: imported });
    } catch (error) {
        return errorResponse(error);
    }
}
