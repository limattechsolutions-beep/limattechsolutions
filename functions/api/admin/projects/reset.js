import { requireAdmin } from "../../../_shared/auth.js";
import { resetContent } from "../../../_shared/content-api.js";
import { errorResponse, json, requireSameOrigin } from "../../../_shared/http.js";

export async function onRequestPost({ request, env }) {
    try {
        requireSameOrigin(request);
        await requireAdmin(request, env);
        return json({ projects: await resetContent(env, "projects") });
    } catch (error) {
        return errorResponse(error);
    }
}
