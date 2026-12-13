import assert from "node:assert/strict";
import test from "node:test";
import { createSessionCookie, hasAdminSession } from "../functions/_shared/auth.js";
import { normalizeProject, normalizeMember, parseImageDataUrl } from "../functions/_shared/content.js";
import { HttpError, requireSameOrigin } from "../functions/_shared/http.js";
import { onRequestPost as login } from "../functions/api/auth/login.js";

const image = "data:image/png;base64,AA==";

function validProject(overrides = {}) {
    return Object.assign({
        id: "project-one",
        name: "Example project",
        category: "Technology",
        description: "An example portfolio project.",
        technologies: ["HTML", "CSS"],
        links: [{ label: "Visit project", url: "https://example.com" }],
        achievements: [],
        image: image
    }, overrides);
}

function loginEnvironment(overrides = {}) {
    const db = {
        prepare: function (query) {
            return {
                bind: function () {
                    if (query.includes("RETURNING attempts")) {
                        return { first: async function () { return { attempts: 1 }; } };
                    }
                    return { run: async function () { return { meta: { changes: 1 } }; } };
                }
            };
        }
    };
    return Object.assign({
        DB: db,
        ADMIN_EMAIL: "owner@example.com",
        ADMIN_PASSWORD: "a-secure-password-at-least-16",
        SESSION_SECRET: "s".repeat(48)
    }, overrides);
}

function loginRequest(credentials) {
    return new Request("https://site.pages.dev/api/auth/login", {
        method: "POST",
        headers: {
            Origin: "https://site.pages.dev",
            "Content-Type": "application/json",
            "CF-Connecting-IP": "192.0.2.1"
        },
        body: JSON.stringify(credentials)
    });
}

test("valid project input is normalized for storage", function () {
    const project = normalizeProject(validProject(), { allowStatic: false, allowMissing: false });
    assert.equal(project.id, "project-one");
    assert.equal(project.links[0].url, "https://example.com/");
    assert.deepEqual(project.technologies, ["HTML", "CSS"]);
});

test("project validation rejects unsafe links and empty technology lists", function () {
    assert.throws(function () {
        normalizeProject(validProject({ links: [{ url: "javascript:alert(1)" }] }), {
            allowStatic: false,
            allowMissing: false
        });
    }, HttpError);
    assert.throws(function () {
        normalizeProject(validProject({ technologies: [] }), {
            allowStatic: false,
            allowMissing: false
        });
    }, HttpError);
});

test("team member validation accepts existing static images and rejects path traversal", function () {
    const member = normalizeMember({
        id: "member-one",
        name: "Example",
        designation: "Designer",
        description: "Example description.",
        image: "images/team-member-placeholder.svg"
    }, { allowStatic: true, allowMissing: false });
    assert.equal(member.image, "images/team-member-placeholder.svg");
    assert.throws(function () {
        normalizeMember({
            id: "member-two",
            name: "Example",
            designation: "Designer",
            description: "Example description.",
            image: "images/../private.png"
        }, { allowStatic: true, allowMissing: false });
    }, HttpError);
});

test("image validation enforces supported data URLs and the 400 KB cap", function () {
    assert.equal(parseImageDataUrl(image).bytes.length, 1);
    assert.throws(function () {
        parseImageDataUrl("data:image/svg+xml;base64,PHN2Zy8+");
    }, HttpError);

    const oversizedBase64 = "A".repeat(Math.ceil((400 * 1024 + 1) * 4 / 3));
    assert.throws(function () {
        parseImageDataUrl("data:image/png;base64," + oversizedBase64);
    }, HttpError);
});

test("admin session cookies are signed and tampering is rejected", async function () {
    const env = { SESSION_SECRET: "a".repeat(48) };
    const cookie = (await createSessionCookie(env)).split(";")[0];
    const validRequest = new Request("https://site.pages.dev/api/auth/session", {
        headers: { Cookie: cookie }
    });
    assert.equal(await hasAdminSession(validRequest, env), true);

    const token = cookie.slice(cookie.indexOf("=") + 1);
    const parts = token.split(".");
    const tamperedToken = (parts[0][0] === "A" ? "B" : "A") + parts[0].slice(1) + "." + parts[1];
    const tamperedRequest = new Request("https://site.pages.dev/api/auth/session", {
        headers: { Cookie: "limat_admin_session=" + tamperedToken }
    });
    assert.equal(await hasAdminSession(tamperedRequest, env), false);
});

test("write requests must come from the site's own origin", function () {
    const request = new Request("https://site.pages.dev/api/admin/projects", {
        method: "POST",
        headers: { Origin: "https://attacker.example" }
    });
    assert.throws(function () {
        requireSameOrigin(request);
    }, HttpError);
});

test("admin login requires the configured email and password", async function () {
    const env = loginEnvironment();
    const success = await login({
        request: loginRequest({ email: " OWNER@EXAMPLE.COM ", password: env.ADMIN_PASSWORD }),
        env: env
    });
    assert.equal(success.status, 200);
    assert.match(success.headers.get("Set-Cookie"), /limat_admin_session=/);

    const wrongEmail = await login({
        request: loginRequest({ email: "other@example.com", password: env.ADMIN_PASSWORD }),
        env: loginEnvironment()
    });
    assert.equal(wrongEmail.status, 401);
    assert.deepEqual(await wrongEmail.json(), { error: "The email or password is incorrect." });

    const wrongPassword = await login({
        request: loginRequest({ email: "owner@example.com", password: "wrong-password" }),
        env: loginEnvironment()
    });
    assert.equal(wrongPassword.status, 401);
});

test("admin login reports missing email configuration", async function () {
    const response = await login({
        request: loginRequest({ email: "owner@example.com", password: "a-secure-password-at-least-16" }),
        env: loginEnvironment({ ADMIN_EMAIL: "" })
    });
    assert.equal(response.status, 503);
    assert.match((await response.json()).error, /ADMIN_EMAIL/);
});
