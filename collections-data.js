(function () {
    "use strict";

    const STORAGE_KEY = "limat-portfolio-projects-demo-v1";

    function isSafeLink(link) {
        if (!link || typeof link.url !== "string" || !link.url.trim()) {
            return false;
        }

        try {
            const url = new URL(link.url);
            return url.protocol === "https:" || url.protocol === "http:";
        } catch (error) {
            return false;
        }
    }

    function isProject(project) {
        return Boolean(
            project &&
            typeof project.id === "string" && project.id.trim() &&
            typeof project.name === "string" && project.name.trim() &&
            typeof project.category === "string" && project.category.trim() &&
            typeof project.description === "string" && project.description.trim() &&
            Array.isArray(project.technologies) && project.technologies.length > 0 &&
            project.technologies.every(function (technology) {
                return typeof technology === "string" && technology.trim();
            }) &&
            Array.isArray(project.links) && project.links.length > 0 &&
            project.links.every(isSafeLink) &&
            Array.isArray(project.achievements) &&
            project.achievements.every(function (achievement) {
                return typeof achievement === "string" && achievement.trim();
            }) &&
            typeof project.image === "string" &&
            (project.image.startsWith("/images/") ||
                /^\/api\/media\/[0-9a-f-]{36}$/i.test(project.image))
        );
    }

    function validateProjects(projects) {
        if (!Array.isArray(projects) || !projects.every(isProject)) {
            throw new Error("Portfolio data returned by the content service is invalid.");
        }

        const ids = projects.map(function (project) { return project.id; });
        if (new Set(ids).size !== ids.length) {
            throw new Error("Portfolio data contains duplicate IDs.");
        }
    }

    async function getProjects() {
        const projects = await window.LimatApi.request("/api/projects");
        validateProjects(projects);
        return projects;
    }

    async function saveProject(project, editing) {
        const path = editing ? "/api/admin/projects/" + encodeURIComponent(project.id) : "/api/admin/projects";
        const result = await window.LimatApi.request(path, {
            method: editing ? "PUT" : "POST",
            body: JSON.stringify(project)
        });
        return result.project;
    }

    async function deleteProject(id) {
        await window.LimatApi.request("/api/admin/projects/" + encodeURIComponent(id), {
            method: "DELETE"
        });
    }

    async function resetProjects() {
        const result = await window.LimatApi.request("/api/admin/projects/reset", { method: "POST" });
        validateProjects(result.projects);
        return result.projects;
    }

    function readLegacyProjects() {
        const saved = window.localStorage.getItem(STORAGE_KEY);
        if (saved === null) return [];
        try {
            const projects = JSON.parse(saved);
            if (!Array.isArray(projects)) throw new Error("not-an-array");
            return projects;
        } catch (error) {
            throw new Error("The saved browser project data could not be read. Keep this browser data and contact support before importing.");
        }
    }

    window.LimatProjectStore = Object.freeze({
        getProjects: getProjects,
        saveProject: saveProject,
        deleteProject: deleteProject,
        resetProjects: resetProjects,
        readLegacyProjects: readLegacyProjects
    });
}());
