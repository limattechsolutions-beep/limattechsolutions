(function () {
    "use strict";

    const STORAGE_KEY = "limat-team-members-demo-v1";
    const SAMPLE_MEMBERS = [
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

    function isMember(member) {
        return Boolean(
            member &&
            typeof member.id === "string" && member.id.trim() &&
            typeof member.name === "string" && member.name.trim() &&
            typeof member.designation === "string" && member.designation.trim() &&
            typeof member.description === "string" && member.description.trim() &&
            typeof member.image === "string" &&
            (member.image.startsWith("/images/") ||
                /^\/api\/media\/[0-9a-f-]{36}$/i.test(member.image))
        );
    }

    function validateMembers(members) {
        if (!Array.isArray(members) || !members.every(isMember)) {
            throw new Error("Team data returned by the content service is invalid.");
        }

        const ids = members.map(function (member) { return member.id; });
        if (new Set(ids).size !== ids.length) {
            throw new Error("Team data contains duplicate IDs.");
        }
    }

    async function getMembers() {
        const members = await window.LimatApi.request("/api/team");
        validateMembers(members);
        return members;
    }

    async function saveMember(member, editing) {
        const path = editing ? "/api/admin/team/" + encodeURIComponent(member.id) : "/api/admin/team";
        const result = await window.LimatApi.request(path, {
            method: editing ? "PUT" : "POST",
            body: JSON.stringify(member)
        });
        return result.member;
    }

    async function deleteMember(id) {
        await window.LimatApi.request("/api/admin/team/" + encodeURIComponent(id), {
            method: "DELETE"
        });
    }

    async function resetMembers() {
        const result = await window.LimatApi.request("/api/admin/team/reset", { method: "POST" });
        validateMembers(result.members);
        return result.members;
    }

    function readLegacyMembers() {
        const saved = window.localStorage.getItem(STORAGE_KEY);
        if (saved === null) return [];
        try {
            const members = JSON.parse(saved);
            if (!Array.isArray(members)) throw new Error("not-an-array");
            return members;
        } catch (error) {
            throw new Error("The saved browser team data could not be read. Keep this browser data and contact support before importing.");
        }
    }

    window.LimatTeamStore = Object.freeze({
        getMembers: getMembers,
        saveMember: saveMember,
        deleteMember: deleteMember,
        resetMembers: resetMembers,
        readLegacyMembers: readLegacyMembers
    });
}());
