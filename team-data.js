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
            (member.image.startsWith("images/") ||
                /^data:image\/(?:jpeg|png|webp);base64,/i.test(member.image))
        );
    }

    function validateMembers(members) {
        if (!Array.isArray(members) || !members.every(isMember)) {
            throw new Error("Team member data is invalid. Please reset the demo data or check the saved entries.");
        }

        const ids = members.map(function (member) { return member.id; });
        if (new Set(ids).size !== ids.length) {
            throw new Error("Team member data contains duplicate IDs. Please reset the demo data.");
        }
    }

    function saveMembers(members) {
        validateMembers(members);
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(members));
        window.dispatchEvent(new CustomEvent("limat:team-updated"));
    }

    function getMembers() {
        const saved = window.localStorage.getItem(STORAGE_KEY);
        if (saved === null) {
            saveMembers(SAMPLE_MEMBERS);
            return SAMPLE_MEMBERS.map(function (member) { return Object.assign({}, member); });
        }

        let members;
        try {
            members = JSON.parse(saved);
        } catch (error) {
            throw new Error("Saved team data could not be read. Please reset the demo data.");
        }

        validateMembers(members);
        return members;
    }

    function resetMembers() {
        saveMembers(SAMPLE_MEMBERS);
    }

    window.LimatTeamStore = Object.freeze({
        getMembers: getMembers,
        saveMembers: saveMembers,
        resetMembers: resetMembers
    });
}());
