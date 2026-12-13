(function () {
    "use strict";

    window.LIMATTECH_APPS_SCRIPT_URL = "";

    const badges = document.querySelectorAll("[data-submission-count]");
    if (!badges.length || !window.LIMATTECH_APPS_SCRIPT_URL) return;

    let activeScript;

    function updateCount(response) {
        const count = Number(response && response.count);
        if (!Number.isSafeInteger(count) || count < 0) return;

        badges.forEach(function (badge) {
            badge.textContent = String(count);
            badge.hidden = count === 0;
            badge.parentElement.setAttribute(
                "aria-label",
                "Email LIMATtech; " + count + " submissions in the last 7 days"
            );
        });
    }

    window.refreshLimattechSubmissionCount = function () {
        if (activeScript) activeScript.remove();

        const callbackName = "limattechCount_" + Date.now() + "_" + Math.random().toString(36).slice(2);
        const callbackUrl = new URL(window.LIMATTECH_APPS_SCRIPT_URL);
        callbackUrl.searchParams.set("mode", "count");
        callbackUrl.searchParams.set("callback", callbackName);
        callbackUrl.searchParams.set("_", String(Date.now()));

        window[callbackName] = function (response) {
            updateCount(response);
            delete window[callbackName];
            if (activeScript) activeScript.remove();
            activeScript = null;
        };

        activeScript = document.createElement("script");
        activeScript.src = callbackUrl.toString();
        activeScript.onerror = function () {
            delete window[callbackName];
            activeScript.remove();
            activeScript = null;
        };
        document.head.appendChild(activeScript);
    };

    window.refreshLimattechSubmissionCount();
})();
