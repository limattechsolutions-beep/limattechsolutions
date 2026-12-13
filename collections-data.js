(function () {
    "use strict";

    const STORAGE_KEY = "limat-portfolio-projects-demo-v1";
    const SAMPLE_PROJECTS = [];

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
            (project.image.startsWith("images/") ||
                /^data:image\/(?:jpeg|png|webp);base64,/i.test(project.image))
        );
    }

    function validateProjects(projects) {
        if (!Array.isArray(projects) || !projects.every(isProject)) {
            throw new Error("Portfolio project data is invalid. Please reset the demo data or check the saved entries.");
        }

        const ids = projects.map(function (project) { return project.id; });
        if (new Set(ids).size !== ids.length) {
            throw new Error("Portfolio project data contains duplicate IDs. Please reset the demo data.");
        }
    }

    function saveProjects(projects) {
        validateProjects(projects);
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(projects));
        window.dispatchEvent(new CustomEvent("limat:projects-updated"));
    }

    function getProjects() {
        const saved = window.localStorage.getItem(STORAGE_KEY);
        if (saved === null) {
            saveProjects(SAMPLE_PROJECTS);
            return [];
        }

        let projects;
        try {
            projects = JSON.parse(saved);
        } catch (error) {
            throw new Error("Saved portfolio data could not be read. Please reset the demo data.");
        }

        validateProjects(projects);
        return projects;
    }

    function resetProjects() {
        saveProjects(SAMPLE_PROJECTS);
    }

    window.LimatProjectStore = Object.freeze({
        getProjects: getProjects,
        saveProjects: saveProjects,
        resetProjects: resetProjects
    });
}());
