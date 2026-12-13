import { isMediaId } from "../../_shared/content-api.js";
import { errorResponse, HttpError, requireMediaBucket } from "../../_shared/http.js";

export async function onRequestGet({ env, params }) {
    try {
        const id = String(params.id || "");
        if (!isMediaId(id)) {
            throw new HttpError(404, "The image was not found.");
        }

        const object = await requireMediaBucket(env).get(id);
        if (!object) {
            throw new HttpError(404, "The image was not found.");
        }

        return new Response(object.body, {
            headers: {
                "Content-Type": object.httpMetadata && object.httpMetadata.contentType || "application/octet-stream",
                "Cache-Control": "public, max-age=86400, immutable",
                "X-Content-Type-Options": "nosniff"
            }
        });
    } catch (error) {
        return errorResponse(error);
    }
}
