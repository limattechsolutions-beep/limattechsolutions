import { HttpError, requireMediaBucket } from "./http.js";

const MAX_IMAGE_BYTES = 400 * 1024;
const ID_PATTERN = /^[A-Za-z0-9_-]{1,100}$/;
const MEDIA_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const STATIC_IMAGE_PATTERN = /^images\/[A-Za-z0-9._% -]+\.(?:jpe?g|png|webp|svg)$/i;

function cleanText(value, label, maxLength) {
    if (typeof value !== "string") {
        throw new HttpError(400, label + " is required.");
    }
    const result = value.trim();
    if (!result || result.length > maxLength) {
        throw new HttpError(400, label + " must be between 1 and " + maxLength + " characters.");
    }
    return result;
}

function cleanId(value) {
    if (typeof value !== "string" || !ID_PATTERN.test(value)) {
        throw new HttpError(400, "The record ID is invalid.");
    }
    return value;
}

export function parseImageDataUrl(value) {
    if (typeof value !== "string" || value.length > Math.ceil(MAX_IMAGE_BYTES * 4 / 3) + 64) {
        throw new HttpError(400, "Choose an image no larger than 400 KB.");
    }

    const match = value.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/i);
    if (!match) {
        throw new HttpError(400, "Choose a JPG, PNG, or WebP image.");
    }

    let binary;
    try {
        binary = atob(match[2]);
    } catch (error) {
        throw new HttpError(400, "The selected image could not be read.");
    }
    if (binary.length < 1 || binary.length > MAX_IMAGE_BYTES) {
        throw new HttpError(400, "Choose an image no larger than 400 KB.");
    }

    const bytes = Uint8Array.from(binary, function (character) {
        return character.charCodeAt(0);
    });
    return { contentType: match[1].toLowerCase(), bytes: bytes };
}

function cleanImage(value, options) {
    if (value === null || typeof value === "undefined") {
        if (options.allowMissing) return null;
        throw new HttpError(400, "Choose an image for this entry.");
    }

    if (typeof value !== "string") {
        throw new HttpError(400, "The image data is invalid.");
    }
    if (value.startsWith("data:")) {
        parseImageDataUrl(value);
        return value;
    }
    if (options.allowStatic && STATIC_IMAGE_PATTERN.test(value) && !value.includes("..")) {
        return value;
    }
    throw new HttpError(400, "The image data is invalid.");
}

export function normalizeMember(value, options) {
    if (!value || typeof value !== "object" || Array.isArray(value)) {
        throw new HttpError(400, "The team member data is invalid.");
    }
    return {
        id: cleanId(value.id),
        name: cleanText(value.name, "Name", 80),
        designation: cleanText(value.designation, "Designation", 100),
        description: cleanText(value.description, "Description", 1000),
        image: cleanImage(value.image, options)
    };
}

function normalizeLinks(value) {
    if (!Array.isArray(value) || value.length < 1 || value.length > 10) {
        throw new HttpError(400, "Add between 1 and 10 project links.");
    }
    return value.map(function (link, index) {
        if (!link || typeof link !== "object" || typeof link.url !== "string") {
            throw new HttpError(400, "Project link " + (index + 1) + " is invalid.");
        }
        let url;
        try {
            url = new URL(link.url.trim());
        } catch (error) {
            throw new HttpError(400, "Project link " + (index + 1) + " must be a complete http(s) URL.");
        }
        if (url.protocol !== "http:" && url.protocol !== "https:") {
            throw new HttpError(400, "Project link " + (index + 1) + " must use http or https.");
        }
        const label = typeof link.label === "string" ? link.label.trim().slice(0, 80) : "";
        return {
            label: label || (index === 0 ? "Visit project" : "Project link " + (index + 1)),
            url: url.href
        };
    });
}

function normalizeStringList(value, label, maxItems, maxLength, minItems = 0) {
    if (!Array.isArray(value) || value.length < minItems || value.length > maxItems) {
        throw new HttpError(400, label + " data is invalid.");
    }
    const items = value.map(function (item) {
        return cleanText(item, label, maxLength);
    });
    return items;
}

export function normalizeProject(value, options) {
    if (!value || typeof value !== "object" || Array.isArray(value)) {
        throw new HttpError(400, "The project data is invalid.");
    }
    return {
        id: cleanId(value.id),
        name: cleanText(value.name, "Project title", 100),
        category: cleanText(value.category, "Category", 80),
        description: cleanText(value.description, "Description", 1200),
        technologies: normalizeStringList(value.technologies, "Technology", 30, 100, 1),
        links: normalizeLinks(value.links),
        achievements: normalizeStringList(value.achievements || [], "Achievement", 30, 300),
        image: cleanImage(value.image, options)
    };
}

export async function storeImage(env, image) {
    if (STATIC_IMAGE_PATTERN.test(image) && !image.includes("..")) {
        return { key: image, uploaded: false };
    }

    const parsed = parseImageDataUrl(image);
    const bucket = requireMediaBucket(env);
    const key = crypto.randomUUID();
    await bucket.put(key, parsed.bytes, {
        httpMetadata: { contentType: parsed.contentType },
        customMetadata: { contentType: parsed.contentType }
    });
    return { key: key, uploaded: true };
}

export async function deleteStoredImage(env, key) {
    if (!MEDIA_ID_PATTERN.test(key)) return;
    const bucket = requireMediaBucket(env);
    await bucket.delete(key);
}

export function publicImageUrl(key) {
    return MEDIA_ID_PATTERN.test(key) ? "/api/media/" + key : "/" + key;
}

export function serializeMember(row) {
    return {
        id: row.id,
        name: row.name,
        designation: row.designation,
        description: row.description,
        image: publicImageUrl(row.image_key)
    };
}

export function serializeProject(row) {
    return {
        id: row.id,
        name: row.name,
        category: row.category,
        description: row.description,
        technologies: JSON.parse(row.technologies_json),
        links: JSON.parse(row.links_json),
        achievements: JSON.parse(row.achievements_json),
        image: publicImageUrl(row.image_key)
    };
}
