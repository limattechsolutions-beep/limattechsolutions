// ==============================
// MOBILE NAVIGATION
// ==============================

const menuIcon = document.getElementById("menuIcon");
const navMenu = document.getElementById("navMenu");

function setMenuOpen(isOpen) {
    if (!navMenu || !menuIcon) {
        return;
    }

    navMenu.classList.toggle("show", isOpen);
    menuIcon.setAttribute("aria-expanded", String(isOpen));
    menuIcon.setAttribute("aria-label", isOpen ? "Close navigation menu" : "Open navigation menu");

    const icon = menuIcon.querySelector("i");
    if (icon) {
        icon.classList.toggle("fa-xmark", isOpen);
        icon.classList.toggle("fa-bars", !isOpen);
    }
}

if (menuIcon && navMenu) {
    menuIcon.addEventListener("click", function () {
        setMenuOpen(!navMenu.classList.contains("show"));
    });
}

const navLinks = document.querySelectorAll(".nav-menu a");

navLinks.forEach(function (link) {
    link.addEventListener("click", function () {
        setMenuOpen(false);
    });
});

document.addEventListener("click", function (event) {
    if (
        navMenu &&
        menuIcon &&
        !navMenu.contains(event.target) &&
        !menuIcon.contains(event.target)
    ) {
        setMenuOpen(false);
    }
});

document.addEventListener("keydown", function (event) {
    if (event.key === "Escape") {
        setMenuOpen(false);
    }
});

// Internship applications are kept distinct from general career enquiries.
// Configure this URL only when the server endpoint is ready to receive them.
const INTERNSHIP_SUBMISSION_ENDPOINT = "";
const internshipPanel = document.getElementById("internship-application");
const internshipForm = document.getElementById("internshipForm");
const internshipOpen = document.querySelector(".internship-open");

if (internshipPanel && internshipForm && internshipOpen) {
    internshipOpen.addEventListener("click", function () {
        internshipPanel.hidden = false;
        internshipOpen.setAttribute("aria-expanded", "true");
        internshipPanel.scrollIntoView({ behavior: "smooth", block: "start" });
        internshipPanel.querySelector("input")?.focus({ preventScroll: true });
    });

    internshipPanel.querySelector(".internship-close").addEventListener("click", function () {
        internshipPanel.hidden = true;
        internshipOpen.setAttribute("aria-expanded", "false");
        internshipForm.reset();
        const status = internshipForm.querySelector(".internship-status");
        status.textContent = "";
        status.className = "internship-status";
    });

    internshipForm.addEventListener("submit", async function (event) {
        event.preventDefault();
        if (!internshipForm.reportValidity()) return;

        const resume = internshipForm.elements.namedItem("resume");
        const file = resume.files[0];
        if (file && file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
            resume.setCustomValidity("Please choose a PDF file for your resume.");
            resume.reportValidity();
            resume.setCustomValidity("");
            return;
        }

        const status = internshipForm.querySelector(".internship-status");
        const submit = internshipForm.querySelector(".internship-submit");
        if (!INTERNSHIP_SUBMISSION_ENDPOINT) {
            status.className = "internship-status error";
            status.textContent = "Internship applications are not connected to a submission service yet. Your information has not been sent. Please contact limattechsolutions@gmail.com while the backend is configured.";
            return;
        }

        submit.disabled = true;
        submit.setAttribute("aria-busy", "true");
        status.className = "internship-status";
        status.textContent = "Submitting…";
        try {
            const data = new FormData(internshipForm);
            data.set("formType", "internship_application");
            const response = await fetch(INTERNSHIP_SUBMISSION_ENDPOINT, { method: "POST", body: data });
            if (!response.ok) throw new Error("The server could not accept the application.");
            status.className = "internship-status success";
            status.textContent = "Thank you. Your internship application was received successfully.";
            internshipForm.reset();
        } catch (error) {
            status.className = "internship-status error";
            status.textContent = "We couldn’t send your application. Please try again later or email limattechsolutions@gmail.com.";
        } finally {
            submit.disabled = false;
            submit.removeAttribute("aria-busy");
        }
    });
}

// Reveal page sections and cards as they enter the viewport.
if ("IntersectionObserver" in window) {
    const revealItems = document.querySelectorAll(
        ".features, .feature, .contact-section, .who-section, .about-services, .about-team, .mission-box, .expertise-card, .careers-container, .careers-contact, .portfolio-summary, .project-card, .portfolio-empty, .team-card"
    );

    const revealObserver = new IntersectionObserver(function (entries, observer) {
        entries.forEach(function (entry) {
            if (entry.isIntersecting) {
                entry.target.classList.add("is-revealed");
                observer.unobserve(entry.target);
            }
        });
    }, { threshold: 0.12, rootMargin: "0px 0px -24px 0px" });

    revealItems.forEach(function (item) {
        item.classList.add("reveal-on-scroll");
        revealObserver.observe(item);
    });
}
