(function () {
    "use strict";

    const notice = document.getElementById("legacyImportNotice");
    const details = document.getElementById("legacyImportDetails");
    const button = document.getElementById("importLegacyButton");
    const status = document.getElementById("legacyImportStatus");

    function setStatus(message, isError) {
        status.textContent = message;
        status.hidden = !message;
        status.classList.toggle("admin-status--error", Boolean(isError));
        status.classList.toggle("admin-status--success", Boolean(message) && !isError);
    }

    function getLegacyContent() {
        return {
            members: window.LimatTeamStore.readLegacyMembers(),
            projects: window.LimatProjectStore.readLegacyProjects()
        };
    }

    async function checkImport() {
        notice.hidden = true;
        setStatus("", false);

        try {
            const result = await window.LimatApi.request("/api/admin/import-status");
            if (result.imported) return;

            const legacy = getLegacyContent();
            if (!legacy.members.length && !legacy.projects.length) return;

            details.textContent = legacy.members.length + " team member(s) and " +
                legacy.projects.length + " project(s) are saved in this browser.";
            notice.hidden = false;
        } catch (error) {
            notice.hidden = false;
            setStatus(error.message, true);
        }
    }

    button.addEventListener("click", async function () {
        button.disabled = true;
        setStatus("Importing browser data…", false);
        try {
            const legacy = getLegacyContent();
            const result = await window.LimatApi.request("/api/admin/import", {
                method: "POST",
                body: JSON.stringify(legacy)
            });
            button.hidden = true;
            notice.hidden = false;
            setStatus("Imported " + result.counts.members + " team member(s) and " +
                result.counts.projects + " project(s). Your original browser data remains as a backup.", false);
            window.dispatchEvent(new CustomEvent("limat:shared-content-updated"));
        } catch (error) {
            setStatus(error.message, true);
        } finally {
            button.disabled = false;
        }
    });

    window.addEventListener("limat:admin-authenticated", checkImport);
}());
