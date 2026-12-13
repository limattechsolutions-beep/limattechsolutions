(function () {
    "use strict";

    async function request(path, options) {
        const settings = options || {};
        const headers = Object.assign({}, settings.headers || {});
        if (settings.body) {
            headers["Content-Type"] = "application/json";
        }

        let response;
        try {
            response = await fetch(path, Object.assign({}, settings, {
                headers: headers,
                credentials: "same-origin",
                cache: "no-store"
            }));
        } catch (error) {
            throw new Error("The shared content service could not be reached. Check the connection and try again.");
        }

        const responseText = await response.text();
        let body;
        try {
            body = responseText ? JSON.parse(responseText) : {};
        } catch (error) {
            throw new Error(response.ok
                ? "The content service returned an unreadable response."
                : "The content service is not ready. Deploy the Pages Functions and configure its Cloudflare bindings.");
        }

        if (!response.ok) {
            throw new Error(body && typeof body.error === "string"
                ? body.error
                : "The content request failed. Please try again.");
        }
        return body;
    }

    window.LimatApi = Object.freeze({ request: request });
}());
