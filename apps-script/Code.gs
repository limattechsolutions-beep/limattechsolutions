const SUBMISSION_RECIPIENT = "limattechsolutions@gmail.com";
const SITE_ORIGIN = "https://REPLACE-WITH-YOUR-WEBSITE-ORIGIN";
const TIMESTAMP_PREFIX = "successfulSubmission_";
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
const RATE_LIMIT_SECONDS = 10 * 60;
const MAX_RESUME_BYTES = 8 * 1024 * 1024;
const MIN_FORM_TIME_MS = 3 * 1000;
const MAX_FORM_AGE_MS = 24 * 60 * 60 * 1000;

const FORM_SCHEMAS = {
    "funding application": {
        title: "Funding Support",
        fields: [
            { key: "fullName", label: "Full Name", required: true },
            { key: "email", label: "Email Address", required: true, type: "email" },
            { key: "mobile", label: "Mobile Number", required: true, type: "phone" },
            { key: "companyName", label: "Company / Startup Name", required: true },
            { key: "businessCategory", label: "Business Category", required: true },
            { key: "businessLocation", label: "Business Location", required: true },
            { key: "fundingRequired", label: "Total Funding Required", required: true },
            { key: "businessStage", label: "Current Business Stage", required: true, options: ["Idea", "Startup", "Existing Business"] },
            { key: "businessDescription", label: "Business Idea / Description", required: true },
            { key: "useOfFunds", label: "Expected Use of Funds", required: true },
            { key: "website", label: "Website / Social Media Link", type: "url" },
            { key: "additionalInformation", label: "Additional Information" }
        ]
    },
    "investor and project enquiry": {
        title: "Investment & Software",
        fields: [
            { key: "fullName", label: "Full Name", required: true },
            { key: "email", label: "Email Address", required: true, type: "email" },
            { key: "mobile", label: "Mobile Number", required: true, type: "phone" },
            { key: "organizationName", label: "Company / Organization Name", required: true },
            { key: "interest", label: "Your Interest", required: true, options: ["Investor", "Project Owner", "Software Development"] },
            { key: "investmentBudget", label: "Investment Budget" },
            { key: "projectName", label: "Project / Business Name", required: true },
            { key: "need", label: "What Do You Need?", required: true, options: ["Investment", "Website", "Mobile App", "Custom Software", "Business Solutions", "Other"] },
            { key: "projectDescription", label: "Project Description", required: true },
            { key: "timeline", label: "Expected Timeline", required: true },
            { key: "additionalRequirements", label: "Additional Requirements" }
        ]
    },
    "career application": {
        title: "Career Opportunities",
        fields: [
            { key: "fullName", label: "Full Name", required: true },
            { key: "email", label: "Email Address", required: true, type: "email" },
            { key: "mobile", label: "Mobile Number", required: true, type: "phone" },
            { key: "location", label: "Current Location", required: true },
            { key: "qualification", label: "Educational Qualification", required: true },
            { key: "position", label: "Position Applying For", required: true },
            { key: "experience", label: "Experience Level", required: true, options: ["Fresher", "Experienced"] },
            { key: "skills", label: "Skills", required: true },
            { key: "linkedin", label: "LinkedIn Profile", type: "url" },
            { key: "portfolio", label: "Portfolio / GitHub Link", type: "url" },
            { key: "message", label: "Additional Message" }
        ],
        requiresResume: true
    }
};

function doGet(event) {
    const mode = event && event.parameter ? event.parameter.mode : "";

    if (mode === "bridge") {
        const template = HtmlService.createTemplateFromFile("Bridge");
        template.SITE_ORIGIN = SITE_ORIGIN;
        return template.evaluate()
            .setTitle("LIMATtech form submission")
            .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
    }

    if (mode === "count") {
        const result = JSON.stringify({ count: getRecentSubmissionCount_() });
        const callback = event.parameter.callback || "";
        if (!callback) {
            return ContentService.createTextOutput(result)
                .setMimeType(ContentService.MimeType.JSON);
        }
        if (!/^[A-Za-z_$][A-Za-z0-9_$]{0,80}$/.test(callback)) {
            throw new Error("Invalid callback.");
        }
        return ContentService.createTextOutput(callback + "(" + result + ");")
            .setMimeType(ContentService.MimeType.JAVASCRIPT);
    }

    return ContentService.createTextOutput("Not found.")
        .setMimeType(ContentService.MimeType.TEXT);
}

function submitWebsiteForm(payload) {
    let submission;
    try {
        submission = validateSubmission_(payload);
    } catch (error) {
        return { ok: false, message: error.message };
    }

    const lock = LockService.getScriptLock();
    if (!lock.tryLock(10000)) {
        return { ok: false, message: "The service is busy. Please wait a moment and try again." };
    }

    try {
        const cache = CacheService.getScriptCache();
        const rateLimitKey = "submission_" + hashEmail_(submission.email);
        if (cache.get(rateLimitKey)) {
            return { ok: false, message: "A recent submission was received from this email address. Please wait 10 minutes before trying again." };
        }
        if (MailApp.getRemainingDailyQuota() < 1) {
            return { ok: false, message: "The submission service has reached its daily email limit. Please try again tomorrow or contact us by email." };
        }

        const body = buildEmailBody_(submission);
        const options = {
            name: "LIMATtech Website",
            replyTo: submission.email
        };
        if (submission.resume) {
            options.attachments = [submission.resume];
        }

        try {
            MailApp.sendEmail(SUBMISSION_RECIPIENT, "[LIMATTECH WEBSITE] " + submission.title, body, options);
        } catch (error) {
            console.error("Website submission email could not be sent.");
            return { ok: false, message: "We couldn’t send your application. Please try again later or email limattechsolutions@gmail.com." };
        }

        try {
            cache.put(rateLimitKey, "1", RATE_LIMIT_SECONDS);
        } catch (error) {
            console.error("Submission rate limit could not be cached.");
        }

        try {
            const count = recordSuccessfulSubmission_(Date.now());
            return { ok: true, count: count };
        } catch (error) {
            console.error("Successful submission timestamp could not be recorded.");
            return {
                ok: false,
                emailSent: true,
                message: "Your email was sent, but the 7-day count could not be updated. Please do not submit again; contact us if you need help."
            };
        }
    } finally {
        lock.releaseLock();
    }
}

function validateSubmission_(payload) {
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
        throw new Error("The submission could not be read. Please check the form and try again.");
    }
    if (String(payload.websiteFax || "").trim()) {
        throw new Error("The submission could not be accepted.");
    }

    const now = Date.now();
    const startedAt = Number(payload.startedAt);
    if (!Number.isSafeInteger(startedAt) || startedAt > now - MIN_FORM_TIME_MS || startedAt < now - MAX_FORM_AGE_MS) {
        throw new Error("Please reopen the form and try again.");
    }

    const schema = FORM_SCHEMAS[String(payload.formType || "")];
    if (!schema) {
        throw new Error("This form type is not supported.");
    }

    const values = {};
    schema.fields.forEach(function (field) {
        const value = typeof payload[field.key] === "string" ? payload[field.key].trim() : "";
        if (field.required && !value) {
            throw new Error("Please complete all required fields.");
        }
        if (value.length > 5000) {
            throw new Error("One or more fields are too long.");
        }
        if (field.type === "email" && value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
            throw new Error("Please enter a valid email address.");
        }
        if (field.type === "phone" && value && !/^[+()\d.\-\s]{6,30}$/.test(value)) {
            throw new Error("Please enter a valid mobile number.");
        }
        if (field.options && value && field.options.indexOf(value) === -1) {
            throw new Error("Please select a valid option.");
        }
        if (field.type === "url" && value) {
            const urlMatch = value.match(/^https?:\/\/([^/?#]+)(?:[/?#][^\s]*)?$/i);
            if (!urlMatch || urlMatch[1].indexOf(".") === -1) {
                throw new Error("Please enter a valid website link.");
            }
        }
        values[field.key] = value;
    });

    let resume = null;
    if (schema.requiresResume) {
        const file = payload.resume;
        if (!file || typeof file !== "object" || typeof file.data !== "string") {
            throw new Error("Please attach your resume as a PDF.");
        }
        if (!/\.pdf$/i.test(String(file.name || "")) || String(file.mimeType || "").toLowerCase() !== "application/pdf") {
            throw new Error("Please attach your resume as a PDF.");
        }
        if (file.data.length > Math.ceil(MAX_RESUME_BYTES * 4 / 3) + 8) {
            throw new Error("Please choose a PDF smaller than 8 MB.");
        }

        let bytes;
        try {
            bytes = Utilities.base64Decode(file.data);
        } catch (error) {
            throw new Error("The resume file could not be read. Please choose another PDF.");
        }
        if (bytes.length > MAX_RESUME_BYTES || bytes.length < 5) {
            throw new Error("Please choose a PDF smaller than 8 MB.");
        }
        const signature = bytes.slice(0, 5).map(function (byte) {
            return String.fromCharCode((byte + 256) % 256);
        }).join("");
        if (signature !== "%PDF-") {
            throw new Error("The resume file is not a valid PDF.");
        }

        const safeName = String(file.name).replace(/[^\w.-]/g, "_").slice(0, 100) || "resume.pdf";
        resume = Utilities.newBlob(bytes, "application/pdf", safeName);
    }

    return {
        title: schema.title,
        fields: schema.fields,
        values: values,
        email: values.email,
        resume: resume
    };
}

function buildEmailBody_(submission) {
    const lines = [
        "New LIMATtech website form submission",
        "Form: " + submission.title,
        "Received: " + new Date().toISOString(),
        ""
    ];

    submission.fields.forEach(function (field) {
        lines.push(field.label + ": " + (submission.values[field.key] || "(not provided)"));
    });
    if (submission.resume) {
        lines.push("Resume: attached PDF");
    }

    return lines.join("\n");
}

function hashEmail_(email) {
    return Utilities.computeDigest(
        Utilities.DigestAlgorithm.SHA_256,
        email.toLowerCase(),
        Utilities.Charset.UTF_8
    ).map(function (byte) {
        return ((byte + 256) % 256).toString(16).padStart(2, "0");
    }).join("");
}

function recordSuccessfulSubmission_(timestamp) {
    const properties = PropertiesService.getScriptProperties();
    countRecentSubmissions_(properties, timestamp);
    properties.setProperty(TIMESTAMP_PREFIX + Utilities.getUuid(), String(timestamp));
    return countRecentSubmissions_(properties, timestamp);
}

function getRecentSubmissionCount_() {
    const lock = LockService.getScriptLock();
    lock.waitLock(5000);
    try {
        return countRecentSubmissions_(PropertiesService.getScriptProperties(), Date.now());
    } finally {
        lock.releaseLock();
    }
}

function countRecentSubmissions_(properties, now) {
    const cutoff = now - SEVEN_DAYS_MS;
    const allProperties = properties.getProperties();
    const expiredKeys = [];
    let count = 0;

    Object.keys(allProperties).forEach(function (key) {
        if (key.indexOf(TIMESTAMP_PREFIX) !== 0) return;
        const timestamp = Number(allProperties[key]);
        if (Number.isSafeInteger(timestamp) && timestamp >= cutoff && timestamp <= now) {
            count += 1;
        } else {
            expiredKeys.push(key);
        }
    });

    expiredKeys.forEach(function (key) {
        properties.deleteProperty(key);
    });
    return count;
}
