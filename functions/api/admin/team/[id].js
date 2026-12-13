import { requireAdmin } from "../../../_shared/auth.js";
import { deleteContent, saveContent } from "../../../_shared/content-api.js";
import { errorResponse, json, readJson, requireSameOrigin } from "../../../_shared/http.js";

export async function onRequestPut({ request, env, params }) {
    try {
        requireSameOrigin(request);
        await requireAdmin(request, env);
        const member = await saveContent(env, "team", String(params.id || ""), await readJson(request));
        return json({ member });
    } catch (error) {
        return errorResponse(error);
    }
}

export async function onRequestDelete({ request, env, params }) {
    try {
        requireSameOrigin(request);
        await requireAdmin(request, env);
        await deleteContent(env, "team", String(params.id || ""));
        return json({ deleted: true });
    } catch (error) {
        return errorResponse(error);
    }
}
