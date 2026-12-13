import { requireAdmin } from "../../_shared/auth.js";
import { saveContent } from "../../_shared/content-api.js";
import { errorResponse, json, readJson, requireSameOrigin } from "../../_shared/http.js";

export async function onRequestPost({ request, env }) {
    try {
        requireSameOrigin(request);
        await requireAdmin(request, env);
        const project = await saveContent(env, "projects", null, await readJson(request));
        return json({ project }, 201);
    } catch (error) {
        return errorResponse(error);
    }
}
