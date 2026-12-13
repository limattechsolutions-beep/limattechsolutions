const formPanels = document.querySelectorAll(".form-panel");
const mobileApplicationNotice = document.getElementById("mobileApplicationNotice");
const submissionBridge = document.getElementById("appsScriptSubmissionBridge");
const appsScriptUrl = window.LIMATTECH_APPS_SCRIPT_URL || "";
const acceptedBridgeOrigins = ["https://script.google.com", "https://script.googleusercontent.com"];

let bridgeOrigin = "";
let bridgeReadyResolve;
let pendingSubmissionResolve;
let pendingSubmissionNonce = "";

function isMobilePhone() {
    const userAgent = navigator.userAgent;
    const phoneUserAgent = /iPhone|iPod|Android.*Mobile|Windows Phone|IEMobile|BlackBerry|BB10|webOS|Opera Mini/i;
    const tabletUserAgent = /iPad|Tablet|Android(?!.*Mobile)/i;
    return phoneUserAgent.test(userAgent) && !tabletUserAgent.test(userAgent);
}

function makeRequestNonce() {
    if (window.crypto && typeof window.crypto.randomUUID === "function") {
        return window.crypto.randomUUID();
    }

    return Date.now().toString(36) + Math.random().toString(36).slice(2);
}

function isAcceptedBridgeOrigin(origin) {
    return acceptedBridgeOrigins.some((accepted) => origin === accepted || origin.endsWith(".script.googleusercontent.com"));
}

function waitForSubmissionBridge() {
    if (bridgeOrigin) return Promise.resolve();
    if (!appsScriptUrl) return Promise.reject(new Error("not-configured"));

    return new Promise((resolve, reject) => {
        const timeout = window.setTimeout(() => {
            bridgeReadyResolve = null;
            reject(new Error("bridge-unavailable"));
        }, 15000);

        bridgeReadyResolve = () => {
            window.clearTimeout(timeout);
            resolve();
        };

        if (!submissionBridge.src) {
            const bridgeUrl = new URL(appsScriptUrl);
            bridgeUrl.searchParams.set("mode", "bridge");
            submissionBridge.src = bridgeUrl.toString();
        }
    });
}

function sendThroughBridge(payload) {
    return waitForSubmissionBridge().then(() => new Promise((resolve, reject) => {
        const nonce = makeRequestNonce();
        const timeout = window.setTimeout(() => {
            pendingSubmissionResolve = null;
            pendingSubmissionNonce = "";
            reject(new Error("submission-timeout"));
        }, 30000);

        pendingSubmissionNonce = nonce;
        pendingSubmissionResolve = (result) => {
            window.clearTimeout(timeout);
            resolve(result);
        };

        submissionBridge.contentWindow.postMessage({
            type: "limattech-submit",
            nonce,
            payload
        }, bridgeOrigin);
    }));
}

function readResumeAsBase64(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.addEventListener("load", () => {
            const dataUrl = String(reader.result || "");
            const separator = dataUrl.indexOf(",");
            if (separator < 0) {
                reject(new Error("The resume file could not be read."));
                return;
            }

            resolve({
                name: file.name,
                mimeType: file.type || "application/pdf",
                data: dataUrl.slice(separator + 1)
            });
        });
        reader.addEventListener("error", () => reject(new Error("The resume file could not be read.")));
        reader.readAsDataURL(file);
    });
}

window.addEventListener("message", (event) => {
    if (event.source !== submissionBridge.contentWindow || !isAcceptedBridgeOrigin(event.origin)) return;

    const message = event.data;
    if (!message || typeof message !== "object") return;

    if (message.type === "limattech-bridge-ready") {
        bridgeOrigin = event.origin;
        if (bridgeReadyResolve) bridgeReadyResolve();
        return;
    }

    if (
        message.type === "limattech-submission-result" &&
        message.nonce === pendingSubmissionNonce &&
        pendingSubmissionResolve
    ) {
        const resolve = pendingSubmissionResolve;
        pendingSubmissionResolve = null;
        pendingSubmissionNonce = "";
        resolve(message.result);
    }
});

document.querySelectorAll(".form-open").forEach((button) => {
    button.addEventListener("click", () => {
        if (isMobilePhone()) {
            formPanels.forEach((panel) => { panel.hidden = true; });
            mobileApplicationNotice.hidden = false;
            mobileApplicationNotice.focus();
            mobileApplicationNotice.scrollIntoView({ behavior: "smooth", block: "center" });
            return;
        }

        mobileApplicationNotice.hidden = true;
        formPanels.forEach((panel) => { panel.hidden = panel.id !== button.dataset.form; });
        const panel = document.getElementById(button.dataset.form);
        panel.querySelector('input[name="startedAt"]').value = String(Date.now());
        panel.scrollIntoView({ behavior: "smooth", block: "start" });
        panel.querySelector('input:not([type="hidden"]):not([name="websiteFax"]), select, textarea')?.focus({ preventScroll: true });
    });
});

document.querySelectorAll(".form-close").forEach((button) => {
    button.addEventListener("click", () => {
        const panel = button.closest(".form-panel");
        panel.hidden = true;
        panel.querySelector("form").reset();
        panel.querySelector(".form-status").textContent = "";
        panel.querySelector(".form-status").className = "form-status";
    });
});

document.querySelectorAll(".form-panel form").forEach((form) => {
    form.addEventListener("submit", async (event) => {
        event.preventDefault();
        if (!form.reportValidity()) return;

        const resume = form.elements.namedItem("resume");
        if (resume?.files.length) {
            const file = resume.files[0];
            if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
                resume.setCustomValidity("Please choose a PDF file for your resume.");
                resume.reportValidity();
                resume.setCustomValidity("");
                return;
            }
            if (file.size > 8 * 1024 * 1024) {
                resume.setCustomValidity("Please choose a PDF smaller than 8 MB.");
                resume.reportValidity();
                resume.setCustomValidity("");
                return;
            }
        }

        const status = form.querySelector(".form-status");
        const submit = form.querySelector(".submit-button");
        if (!appsScriptUrl) {
            status.className = "form-status error";
            status.textContent = "The submission service has not been configured yet. Your information has not been sent. Please contact limattechsolutions@gmail.com.";
            return;
        }

        submit.disabled = true;
        submit.setAttribute("aria-busy", "true");
        status.className = "form-status";
        status.textContent = "Submitting…";
        try {
            const payload = {};
            new FormData(form).forEach((value, key) => {
                if (typeof value === "string") payload[key] = value;
            });
            payload.formType = form.dataset.submission;

            if (resume?.files.length) {
                payload.resume = await readResumeAsBase64(resume.files[0]);
            }

            const result = await sendThroughBridge(payload);
            if (!result || !result.ok) {
                if (result && result.emailSent) {
                    status.className = "form-status error";
                    status.textContent = "Your email was sent, but the 7-day count could not be updated. Please do not submit again; contact us if you need help.";
                    form.reset();
                    return;
                }

                status.className = "form-status error";
                status.textContent = result && result.message
                    ? result.message
                    : "We couldn’t send your application. Please try again later or email limattechsolutions@gmail.com.";
                return;
            }

            status.className = "form-status success";
            status.textContent = "Thank you. Your submission was emailed successfully.";
            form.reset();
            if (typeof window.refreshLimattechSubmissionCount === "function") {
                window.refreshLimattechSubmissionCount();
            }
        } catch (error) {
            status.className = "form-status error";
            status.textContent = error.message === "not-configured"
                ? "The submission service has not been configured yet. Your information has not been sent. Please contact limattechsolutions@gmail.com."
                : "We couldn’t confirm that your submission was sent. Please try again later or email limattechsolutions@gmail.com.";
        } finally {
            submit.disabled = false;
            submit.removeAttribute("aria-busy");
        }
    });
});
