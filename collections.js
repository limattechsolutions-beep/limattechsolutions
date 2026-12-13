const portfolioGrid = document.getElementById("portfolioGrid");
const portfolioEmpty = document.getElementById("portfolioEmpty");
const projectCount = document.getElementById("projectCount");
const portfolioStatus = document.getElementById("portfolioStatus");
const projectDialog = document.getElementById("projectDialog");
const openProjectDialog = document.getElementById("openProjectDialog");
const closeProjectDialog = document.getElementById("closeProjectDialog");
const projectInquiryForm = document.getElementById("projectInquiryForm");
const projectInquiryStatus = document.getElementById("projectInquiryStatus");
const officialWhatsAppNumber = "919025336009";

function closeProjectInquiryDialog() {
    if (!projectDialog.open || projectDialog.classList.contains("is-closing")) {
        return;
    }

    projectDialog.classList.remove("is-visible");
    projectDialog.classList.add("is-closing");
    window.setTimeout(function () {
        projectDialog.close();
        projectDialog.classList.remove("is-closing");
        document.documentElement.classList.remove("project-dialog-open");
        document.body.classList.remove("project-dialog-open");
        openProjectDialog.focus();
    }, 280);
}

if (projectDialog && openProjectDialog && closeProjectDialog && projectInquiryForm && projectInquiryStatus) {
    openProjectDialog.addEventListener("click", function () {
        projectInquiryForm.reset();
        projectInquiryStatus.textContent = "";
        projectDialog.showModal();
        document.documentElement.classList.add("project-dialog-open");
        document.body.classList.add("project-dialog-open");
        projectDialog.getBoundingClientRect();
        projectDialog.classList.add("is-visible");
        document.getElementById("projectInquiryName").focus();
    });

    closeProjectDialog.addEventListener("click", closeProjectInquiryDialog);
    projectDialog.addEventListener("cancel", function (event) {
        event.preventDefault();
        closeProjectInquiryDialog();
    });
    projectDialog.addEventListener("keydown", function (event) {
        if (event.key === "Escape") {
            event.preventDefault();
            closeProjectInquiryDialog();
        }
    });
    projectDialog.addEventListener("close", function () {
        projectDialog.classList.remove("is-visible", "is-closing");
        document.documentElement.classList.remove("project-dialog-open");
        document.body.classList.remove("project-dialog-open");
    });
    projectDialog.addEventListener("click", function (event) {
        if (event.target === projectDialog) {
            closeProjectInquiryDialog();
        }
    });

    projectInquiryForm.addEventListener("submit", function (event) {
        event.preventDefault();
        if (!projectInquiryForm.reportValidity()) {
            return;
        }

        const formData = new FormData(projectInquiryForm);
        const message = [
            "Project Inquiry",
            `Name: ${formData.get("name").trim()}`,
            `Email Address: ${formData.get("email").trim()}`,
            `Project Description: ${formData.get("description").trim()}`
        ].join("\n");
        const whatsappUrl = `https://wa.me/${officialWhatsAppNumber}?text=${encodeURIComponent(message)}`;
        projectInquiryStatus.textContent = "Opening WhatsApp with your project details...";
        window.open(whatsappUrl, "_blank", "noopener,noreferrer");
    });
}

function createTextElement(tagName, className, text) {
    const element = document.createElement(tagName);
    element.className = className;
    element.textContent = text;
    return element;
}

function createProjectCard(project) {
    if (!project || typeof project !== "object") {
        console.error("Portfolio project must be an object.", project);
        return null;
    }

    const requiredFields = ["name", "category", "description"];
    const missingField = requiredFields.find(function (field) {
        return typeof project[field] !== "string" || !project[field].trim();
    });

    if (missingField || !Array.isArray(project.technologies) || project.technologies.length === 0) {
        console.error(`Portfolio project has missing or invalid required field "${missingField || "technologies"}".`, project);
        return null;
    }

    if (project.technologies.some(function (technology) {
        return typeof technology !== "string" || !technology.trim();
    })) {
        console.error(`Portfolio project "${project.name}" has an invalid technology entry.`, project);
        return null;
    }

    const projectLinks = Array.isArray(project.links)
        ? project.links
        : (typeof project.url === "string" ? [{ label: "Visit website", url: project.url }] : []);
    if (projectLinks.length === 0 || projectLinks.some(function (link) {
        if (!link || typeof link.url !== "string") return true;
        try {
            const url = new URL(link.url);
            return url.protocol !== "https:" && url.protocol !== "http:";
        } catch (error) {
            return true;
        }
    })) {
        console.error(`Portfolio project "${project.name}" must have at least one valid http or https project link.`);
        return null;
    }

    const card = document.createElement("article");
    card.className = "project-card";

    const preview = document.createElement("div");
    preview.className = "project-preview";
    preview.setAttribute("aria-label", `${project.name} website preview`);
    const previewIcon = document.createElement("i");
    previewIcon.className = "fas fa-laptop-code";
    previewIcon.setAttribute("aria-hidden", "true");
    preview.appendChild(previewIcon);

    if (typeof project.image === "string" && project.image) {
        const image = document.createElement("img");
        image.src = project.image;
        image.alt = `${project.name} website preview`;
        image.loading = "lazy";
        image.addEventListener("error", function () {
            console.error(`Portfolio preview image could not be loaded for "${project.name}": ${project.image}`);
            image.remove();
        }, { once: true });
        preview.appendChild(image);
    }

    const details = document.createElement("div");
    details.className = "project-details";
    details.appendChild(createTextElement("span", "project-category", project.category));
    details.appendChild(createTextElement("h3", "", project.name));
    details.appendChild(createTextElement("p", "project-description", project.description));

    const technologies = document.createElement("ul");
    technologies.className = "project-tech";
    project.technologies.forEach(function (technology) {
        technologies.appendChild(createTextElement("li", "", technology));
    });
    details.appendChild(technologies);

    if (Array.isArray(project.achievements) && project.achievements.length > 0) {
        const achievements = document.createElement("ul");
        achievements.className = "project-achievements";
        project.achievements.forEach(function (achievement) {
            achievements.appendChild(createTextElement("li", "", achievement));
        });
        details.appendChild(achievements);
    }

    const links = document.createElement("div");
    links.className = "project-links";
    projectLinks.forEach(function (link, index) {
        const projectUrl = new URL(link.url);
        const visitLink = document.createElement("a");
        visitLink.className = index === 0 ? "primary-btn project-visit" : "project-additional-link";
        visitLink.href = projectUrl.href;
        visitLink.target = "_blank";
        visitLink.rel = "noopener noreferrer";
        const label = typeof link.label === "string" && link.label.trim()
            ? link.label.trim()
            : (index === 0 ? "Visit project" : `Project link ${index + 1}`);
        visitLink.appendChild(document.createTextNode(label));
        if (index === 0) {
            const visitIcon = document.createElement("i");
            visitIcon.className = "fas fa-arrow-up-right-from-square";
            visitIcon.setAttribute("aria-hidden", "true");
            visitLink.appendChild(visitIcon);
        }
        links.appendChild(visitLink);
    });
    details.appendChild(links);
    card.append(preview, details);

    return card;
}

window.LimatPortfolioUI = Object.freeze({ createCard: createProjectCard });

let portfolioRenderRequest = 0;
async function renderPortfolio() {
    if (!portfolioGrid || !portfolioEmpty || !projectCount) {
        return;
    }

    const requestId = ++portfolioRenderRequest;
    portfolioGrid.replaceChildren();
    portfolioEmpty.hidden = true;
    projectCount.textContent = "0";
    if (portfolioStatus) {
        portfolioStatus.textContent = "Loading projects…";
        portfolioStatus.hidden = false;
        portfolioStatus.classList.remove("portfolio-status--error");
    }

    try {
        const portfolioProjects = await window.LimatProjectStore.getProjects();
        if (requestId !== portfolioRenderRequest) return;

        if (portfolioStatus) {
            portfolioStatus.textContent = "";
            portfolioStatus.hidden = true;
        }
        portfolioProjects.forEach(function (project) {
            const card = createProjectCard(project);
            if (card) {
                portfolioGrid.appendChild(card);
            }
        });

        const totalProjects = portfolioGrid.children.length;
        projectCount.textContent = String(totalProjects);
        portfolioEmpty.hidden = totalProjects > 0;
    } catch (error) {
        if (requestId !== portfolioRenderRequest) return;
        if (portfolioStatus) {
            portfolioStatus.textContent = error.message;
            portfolioStatus.hidden = false;
            portfolioStatus.classList.add("portfolio-status--error");
        }
        portfolioEmpty.hidden = true;
        projectCount.textContent = "0";
        console.error("Portfolio projects could not be loaded.", error);
    }
}

renderPortfolio();
