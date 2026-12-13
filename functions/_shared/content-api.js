import { HttpError, requireDatabase } from "./http.js";
import {
    deleteStoredImage,
    normalizeMember,
    normalizeProject,
    publicImageUrl,
    serializeMember,
    serializeProject,
    storeImage
} from "./content.js";

const TEAM_SAMPLE = [
    {
        id: "sample-kavin",
        name: "Kavin.J",
        designation: "Founder & CEO",
        description: "Kavin leads LIMATtech with a focus on practical innovation, thoughtful digital solutions, and building a strong foundation for the team's growth.",
        image: "images/team-member-placeholder.svg"
    },
    {
        id: "sample-priya",
        name: "Priya S",
        designation: "UI/UX Designer",
        description: "Priya shapes clear, welcoming digital experiences. She brings user needs, visual design, and usability together in every interface.",
        image: "images/team-member-placeholder.svg"
    },
    {
        id: "sample-arun",
        name: "Arun K",
        designation: "Data Analyst",
        description: "Arun turns information into useful insights, helping the team make informed decisions and identify opportunities for improvement.",
        image: "images/team-member-placeholder.svg"
    },
    {
        id: "sample-deepa",
        name: "Deepa R",
        designation: "Software Developer",
        description: "Deepa builds reliable software features with care for quality, maintainability, and the people who use them.",
        image: "images/team-member-placeholder.svg"
    }
];

const DEFINITIONS = {
    team: {
        table: "team_members",
        select: "id, name, designation, description, image_key, position",
        serialize: serializeMember
    },
    projects: {
        table: "projects",
        select: "id, name, category, description, technologies_json, links_json, achievements_json, image_key, position",
        serialize: serializeProject
    }
};

function definition(kind) {
    const result = DEFINITIONS[kind];
    if (!result) throw new HttpError(404, "The requested content type was not found.");
    return result;
}

export async function listContent(env, kind) {
    const db = requireDatabase(env);
    const config = definition(kind);
    const result = await db.prepare(
        "SELECT " + config.select + " FROM " + config.table + " ORDER BY position ASC, id ASC"
    ).all();
    return result.results.map(config.serialize);
}

async function findRecord(db, kind, id) {
    const config = definition(kind);
    return db.prepare(
        "SELECT " + config.select + " FROM " + config.table + " WHERE id = ?1"
    ).bind(id).first();
}

function serializeInput(kind, record, imageKey, position) {
    if (kind === "team") {
        return serializeMember({
            id: record.id,
            name: record.name,
            designation: record.designation,
            description: record.description,
            image_key: imageKey,
            position: position
        });
    }
    return serializeProject({
        id: record.id,
        name: record.name,
        category: record.category,
        description: record.description,
        technologies_json: JSON.stringify(record.technologies),
        links_json: JSON.stringify(record.links),
        achievements_json: JSON.stringify(record.achievements),
        image_key: imageKey,
        position: position
    });
}

function insertStatement(db, kind, record, imageKey, position) {
    if (kind === "team") {
        return db.prepare(
            "INSERT INTO team_members (id, name, designation, description, image_key, position) VALUES (?1, ?2, ?3, ?4, ?5, ?6)"
        ).bind(record.id, record.name, record.designation, record.description, imageKey, position);
    }
    return db.prepare(
        "INSERT INTO projects (id, name, category, description, technologies_json, links_json, achievements_json, image_key, position) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)"
    ).bind(
        record.id,
        record.name,
        record.category,
        record.description,
        JSON.stringify(record.technologies),
        JSON.stringify(record.links),
        JSON.stringify(record.achievements),
        imageKey,
        position
    );
}

function updateStatement(db, kind, record, imageKey) {
    if (kind === "team") {
        return db.prepare(
            "UPDATE team_members SET name = ?1, designation = ?2, description = ?3, image_key = ?4 WHERE id = ?5"
        ).bind(record.name, record.designation, record.description, imageKey, record.id);
    }
    return db.prepare(
        "UPDATE projects SET name = ?1, category = ?2, description = ?3, technologies_json = ?4, links_json = ?5, achievements_json = ?6, image_key = ?7 WHERE id = ?8"
    ).bind(
        record.name,
        record.category,
        record.description,
        JSON.stringify(record.technologies),
        JSON.stringify(record.links),
        JSON.stringify(record.achievements),
        imageKey,
        record.id
    );
}

export async function saveContent(env, kind, id, input) {
    const db = requireDatabase(env);
    const config = definition(kind);
    const record = kind === "team"
        ? normalizeMember(input, { allowStatic: false, allowMissing: Boolean(id) })
        : normalizeProject(input, { allowStatic: false, allowMissing: Boolean(id) });

    if (id && record.id !== id) {
        throw new HttpError(400, "The record ID does not match the requested item.");
    }

    const current = id ? await findRecord(db, kind, id) : null;
    if (id && !current) {
        throw new HttpError(404, "That item no longer exists. Refresh the page and try again.");
    }

    const countResult = current
        ? null
        : await db.prepare("SELECT COALESCE(MAX(position), -1) + 1 AS next_position FROM " + config.table).first();
    const position = current ? current.position : countResult.next_position;
    let imageKey = current ? current.image_key : "";
    let uploadedImageKey = "";

    if (record.image) {
        const stored = await storeImage(env, record.image);
        imageKey = stored.key;
        if (stored.uploaded) uploadedImageKey = stored.key;
    } else if (!current) {
        throw new HttpError(400, "Choose an image for this new item.");
    }

    try {
        if (current) {
            const result = await updateStatement(db, kind, record, imageKey).run();
            if (!result.meta || result.meta.changes !== 1) {
                throw new HttpError(409, "The item changed before it could be saved. Refresh and try again.");
            }
        } else {
            await insertStatement(db, kind, record, imageKey, position).run();
        }
    } catch (error) {
        if (uploadedImageKey) {
            await deleteStoredImage(env, uploadedImageKey).catch(function (cleanupError) {
                console.error("New media cleanup failed after a database write error.", cleanupError);
            });
        }
        throw error;
    }

    if (current && current.image_key !== imageKey) {
        await deleteStoredImage(env, current.image_key).catch(function (cleanupError) {
            console.error("Old media cleanup failed after an item update.", cleanupError);
        });
    }

    return serializeInput(kind, record, imageKey, position);
}

export async function deleteContent(env, kind, id) {
    const db = requireDatabase(env);
    const config = definition(kind);
    const current = await findRecord(db, kind, id);
    if (!current) {
        throw new HttpError(404, "That item no longer exists. Refresh the page and try again.");
    }

    const result = await db.prepare("DELETE FROM " + config.table + " WHERE id = ?1").bind(id).run();
    if (!result.meta || result.meta.changes !== 1) {
        throw new HttpError(409, "The item changed before it could be deleted. Refresh and try again.");
    }
    await deleteStoredImage(env, current.image_key).catch(function (error) {
        console.error("Media cleanup failed after an item was deleted.", error);
    });
}

export async function resetContent(env, kind) {
    const db = requireDatabase(env);
    const config = definition(kind);
    const current = await db.prepare(
        "SELECT image_key FROM " + config.table
    ).all();
    const statements = [db.prepare("DELETE FROM " + config.table)];
    let records = [];

    if (kind === "team") {
        records = TEAM_SAMPLE.map(function (member) {
            return normalizeMember(member, { allowStatic: true, allowMissing: false });
        });
        records.forEach(function (record, index) {
            statements.push(insertStatement(db, kind, record, record.image, index));
        });
    }

    await db.batch(statements);
    await Promise.all(current.results.map(function (row) {
        return deleteStoredImage(env, row.image_key).catch(function (error) {
            console.error("Media cleanup failed after content reset.", error);
        });
    }));

    return listContent(env, kind);
}

function validateUniqueIds(records) {
    const ids = records.map(function (record) { return record.id; });
    if (new Set(ids).size !== ids.length) {
        throw new HttpError(400, "Imported data contains duplicate IDs.");
    }
}

export async function importLegacyContent(env, value) {
    const db = requireDatabase(env);
    const membersInput = Array.isArray(value.members) ? value.members : [];
    const projectsInput = Array.isArray(value.projects) ? value.projects : [];
    if (membersInput.length > 100 || projectsInput.length > 200) {
        throw new HttpError(413, "There are too many entries to import in one request.");
    }

    const members = membersInput.map(function (member) {
        return normalizeMember(member, { allowStatic: true, allowMissing: false });
    });
    const projects = projectsInput.map(function (project) {
        return normalizeProject(project, { allowStatic: true, allowMissing: false });
    });
    validateUniqueIds(members);
    validateUniqueIds(projects);

    const state = await db.prepare("SELECT value FROM app_state WHERE key = ?1")
        .bind("legacy_import_v1")
        .first();
    if (state) {
        throw new HttpError(409, "The browser data has already been imported.");
    }

    const [existingMembers, existingProjects] = await Promise.all([
        db.prepare("SELECT COUNT(*) AS count FROM team_members").first(),
        db.prepare("SELECT COUNT(*) AS count FROM projects").first()
    ]);
    if (existingMembers.count || existingProjects.count) {
        throw new HttpError(409, "Online content already exists. Import was stopped to avoid replacing it.");
    }

    const uploadedKeys = [];
    const statements = [
        db.prepare("INSERT INTO app_state (key, value) VALUES (?1, ?2)")
            .bind("legacy_import_v1", new Date().toISOString())
    ];

    try {
        const storedMembers = [];
        for (const member of members) {
            const stored = await storeImage(env, member.image);
            if (stored.uploaded) uploadedKeys.push(stored.key);
            storedMembers.push({ record: member, imageKey: stored.key });
        }

        const storedProjects = [];
        for (const project of projects) {
            const stored = await storeImage(env, project.image);
            if (stored.uploaded) uploadedKeys.push(stored.key);
            storedProjects.push({ record: project, imageKey: stored.key });
        }

        storedMembers.forEach(function (entry, index) {
            statements.push(insertStatement(db, "team", entry.record, entry.imageKey, index));
        });
        storedProjects.forEach(function (entry, index) {
            statements.push(insertStatement(db, "projects", entry.record, entry.imageKey, index));
        });
        await db.batch(statements);
    } catch (error) {
        await Promise.all(uploadedKeys.map(function (key) {
            return deleteStoredImage(env, key).catch(function (cleanupError) {
                console.error("Media cleanup failed after a legacy import error.", cleanupError);
            });
        }));
        if (error instanceof Error && /UNIQUE constraint failed: app_state\.key/i.test(error.message)) {
            throw new HttpError(409, "The browser data has already been imported.");
        }
        throw error;
    }

    return { members: members.length, projects: projects.length };
}

export function isMediaId(value) {
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

export { publicImageUrl };
