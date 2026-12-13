(function () {
    "use strict";

    const dashboard = document.getElementById("adminDashboard");
    const adminViews = {
        collections: document.getElementById("collectionsManagement"),
        team: document.getElementById("teamManagement")
    };
    const status = document.getElementById("adminStatus");
    const form = document.getElementById("projectForm");
    const nameInput = document.getElementById("projectName");
    const categoryInput = document.getElementById("projectCategory");
    const descriptionInput = document.getElementById("projectDescription");
    const technologiesInput = document.getElementById("projectTechnologies");
    const linksInput = document.getElementById("projectLinks");
    const achievementsInput = document.getElementById("projectAchievements");
    const imageInput = document.getElementById("projectImage");
    const saveButton = document.getElementById("saveProjectButton");
    const cancelButton = document.getElementById("cancelProjectEditButton");
    const editorTitle = document.getElementById("projectEditorTitle");
    const projectList = document.getElementById("projectList");
    const projectCount = document.getElementById("projectCountAdmin");
    const resetButton = document.getElementById("resetProjectsButton");
    const maxImageBytes = 400 * 1024;
    const maxLinks = 10;

    let projects = [];
    let editingId = null;

    function setStatus(message, isError) {
        status.textContent = message;
        status.hidden = !message;
        status.classList.toggle("admin-status--error", Boolean(isError));
        status.classList.toggle("admin-status--success", Boolean(message) && !isError);
    }

    function showView(name) {
        const view = adminViews[name];
        if (!view) {
            setStatus("The selected management section is unavailable.", true);
            return;
        }

        dashboard.hidden = true;
        Object.keys(adminViews).forEach(function (key) {
            adminViews[key].hidden = key !== name;
        });
        setStatus("", false);
        view.querySelector("h1").focus({ preventScroll: true });
        window.scrollTo(0, 0);
    }

    function showDashboard() {
        Object.keys(adminViews).forEach(function (key) {
            adminViews[key].hidden = true;
        });
        dashboard.hidden = false;
        setStatus("", false);
        dashboard.querySelector("h1").focus({ preventScroll: true });
        window.scrollTo(0, 0);
    }

    document.querySelectorAll("[data-admin-view]").forEach(function (button) {
        button.addEventListener("click", function () {
            showView(button.dataset.adminView);
        });
    });
    document.querySelectorAll("[data-admin-dashboard]").forEach(function (button) {
        button.addEventListener("click", showDashboard);
    });

    function lines(value) {
        return value.split(/\r?\n/).map(function (item) {
            return item.trim();
        }).filter(Boolean);
    }

    function parseLinks(value) {
        const entries = lines(value);
        if (entries.length > maxLinks) {
            throw new Error(`Add no more than ${maxLinks} project links.`);
        }

        return entries.map(function (entry, index) {
            const separator = entry.indexOf("|");
            const label = separator >= 0 ? entry.slice(0, separator).trim() : "";
            const rawUrl = separator >= 0 ? entry.slice(separator + 1).trim() : entry;
            let url;
            try {
                url = new URL(rawUrl);
            } catch (error) {
                throw new Error(`Project link ${index + 1} must be a complete http(s) URL.`);
            }
            if (url.protocol !== "http:" && url.protocol !== "https:") {
                throw new Error(`Project link ${index + 1} must use http or https.`);
            }
            return {
                label: label || (index === 0 ? "Visit project" : `Project link ${index + 1}`),
                url: url.href
            };
        });
    }

    function selectedTechnologies() {
        return technologiesInput.value.split(",").map(function (technology) {
            return technology.trim();
        }).filter(Boolean);
    }

    function createProjectRow(project) {
        const row = document.createElement("article");
        row.className = "admin-member";

        const image = document.createElement("img");
        image.className = "admin-member__photo";
        image.src = project.image;
        image.alt = `Preview image for ${project.name}`;
        image.loading = "lazy";

        const details = document.createElement("div");
        details.className = "admin-member__details";
        const name = document.createElement("h3");
        name.textContent = project.name;
        const category = document.createElement("p");
        category.textContent = project.category;
        const description = document.createElement("p");
        description.className = "admin-member__description";
        description.textContent = project.description;
        details.append(name, category, description);
        if (project.achievements.length) {
            const achievements = document.createElement("p");
            achievements.textContent = `${project.achievements.length} achievement${project.achievements.length === 1 ? "" : "s"}`;
            details.appendChild(achievements);
        }

        const actions = document.createElement("div");
        actions.className = "admin-member__actions";
        const editButton = document.createElement("button");
        editButton.className = "admin-secondary-button";
        editButton.type = "button";
        editButton.textContent = "Edit";
        editButton.addEventListener("click", function () { beginEdit(project.id); });

        const deleteButton = document.createElement("button");
        deleteButton.className = "admin-delete-button";
        deleteButton.type = "button";
        deleteButton.textContent = "Delete";
        deleteButton.addEventListener("click", function () { deleteProject(project.id); });

        actions.append(editButton, deleteButton);
        row.append(image, details, actions);
        return row;
    }

    function renderProjects() {
        projectList.replaceChildren();
        projects.forEach(function (project) {
            projectList.appendChild(createProjectRow(project));
        });
        projectCount.textContent = `(${projects.length})`;

        if (projects.length === 0) {
            const empty = document.createElement("p");
            empty.className = "admin-empty";
            empty.textContent = "No projects yet. Add a project using the form above.";
            projectList.appendChild(empty);
        }
    }

    function refreshProjects() {
        try {
            projects = window.LimatProjectStore.getProjects();
            renderProjects();
        } catch (error) {
            setStatus(error.message, true);
        }
    }

    function beginEdit(id) {
        const project = projects.find(function (item) { return item.id === id; });
        if (!project) {
            setStatus("That project could not be found. Refresh the list and try again.", true);
            return;
        }

        editingId = id;
        nameInput.value = project.name;
        categoryInput.value = project.category;
        descriptionInput.value = project.description;
        technologiesInput.value = project.technologies.join(", ");
        linksInput.value = project.links.map(function (link) {
            return `${link.label} | ${link.url}`;
        }).join("\n");
        achievementsInput.value = project.achievements.join("\n");
        imageInput.value = "";
        editorTitle.textContent = "Edit project";
        saveButton.textContent = "Save changes";
        cancelButton.hidden = false;
        form.scrollIntoView({ behavior: "smooth", block: "start" });
        nameInput.focus({ preventScroll: true });
    }

    function clearForm() {
        editingId = null;
        form.reset();
        editorTitle.textContent = "Add a project";
        saveButton.textContent = "Add project";
        cancelButton.hidden = true;
    }

    function deleteProject(id) {
        const project = projects.find(function (item) { return item.id === id; });
        if (!project || !window.confirm(`Delete "${project.name}" from the portfolio?`)) {
            return;
        }
        try {
            const updated = projects.filter(function (item) { return item.id !== id; });
            window.LimatProjectStore.saveProjects(updated);
            projects = updated;
            renderProjects();
            if (editingId === id) clearForm();
            setStatus(`"${project.name}" was removed from the demo portfolio.`, false);
        } catch (error) {
            setStatus(error.message, true);
        }
    }

    function readImage(file) {
        return new Promise(function (resolve, reject) {
            const reader = new FileReader();
            reader.addEventListener("load", function () {
                if (typeof reader.result !== "string") {
                    reject(new Error("The selected project image could not be read."));
                    return;
                }
                resolve(reader.result);
            }, { once: true });
            reader.addEventListener("error", function () {
                reject(new Error("The selected project image could not be read."));
            }, { once: true });
            reader.readAsDataURL(file);
        });
    }

    imageInput.addEventListener("change", function () {
        const file = imageInput.files[0];
        if (file) {
            if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
                imageInput.setCustomValidity("Choose a JPG, PNG, or WebP image.");
                imageInput.reportValidity();
                imageInput.setCustomValidity("");
                imageInput.value = "";
                setStatus("Choose a JPG, PNG, or WebP project image.", true);
            } else if (file.size > maxImageBytes) {
                imageInput.setCustomValidity("Choose an image no larger than 400 KB.");
                imageInput.reportValidity();
                imageInput.setCustomValidity("");
                imageInput.value = "";
                setStatus("Choose a project image no larger than 400 KB.", true);
            }
        }
    });

    form.addEventListener("submit", async function (event) {
        event.preventDefault();
        setStatus("", false);
        if (!form.reportValidity()) {
            setStatus("Complete the required project fields and correct any invalid values.", true);
            return;
        }

        const selectedFile = imageInput.files[0];
        if (!editingId && !selectedFile) {
            imageInput.setCustomValidity("Choose a project image for the new project.");
            imageInput.reportValidity();
            imageInput.setCustomValidity("");
            setStatus("Choose a project image for the new project.", true);
            return;
        }

        let links;
        const technologies = selectedTechnologies();
        if (technologies.length === 0) {
            setStatus("Enter at least one technology used in the project.", true);
            return;
        }
        try {
            links = parseLinks(linksInput.value);
            if (links.length === 0) {
                setStatus("Enter at least one project link.", true);
                return;
            }
        } catch (error) {
            setStatus(error.message, true);
            return;
        }

        const existing = editingId && projects.find(function (project) {
            return project.id === editingId;
        });
        if (editingId && !existing) {
            setStatus("The project being edited is no longer available. Refresh the list and try again.", true);
            return;
        }

        saveButton.disabled = true;
        saveButton.setAttribute("aria-busy", "true");
        try {
            const image = selectedFile ? await readImage(selectedFile) : existing ? existing.image : "";
            const project = {
                id: editingId || `project-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
                name: nameInput.value.trim(),
                category: categoryInput.value,
                description: descriptionInput.value.trim(),
                technologies: technologies,
                links: links,
                achievements: lines(achievementsInput.value),
                image: image
            };
            const updated = editingId
                ? projects.map(function (item) { return item.id === editingId ? project : item; })
                : projects.concat(project);

            window.LimatProjectStore.saveProjects(updated);
            projects = updated;
            renderProjects();
            const action = editingId ? "updated" : "added";
            clearForm();
            setStatus(`Project ${action}. Changes are saved in this browser only.`, false);
        } catch (error) {
            const message = error && error.name === "QuotaExceededError"
                ? "Browser storage is full. Remove demo entries or use smaller images before saving."
                : (error.message || "The project could not be saved.");
            setStatus(message, true);
        } finally {
            saveButton.disabled = false;
            saveButton.removeAttribute("aria-busy");
        }
    });

    cancelButton.addEventListener("click", clearForm);
    resetButton.addEventListener("click", function () {
        if (!window.confirm("Reset the demo portfolio to its original empty sample data? Current browser-only projects will be removed.")) {
            return;
        }
        try {
            window.LimatProjectStore.resetProjects();
            projects = window.LimatProjectStore.getProjects();
            renderProjects();
            clearForm();
            setStatus("The demo portfolio has been reset.", false);
        } catch (error) {
            setStatus(error.message, true);
        }
    });

    window.addEventListener("storage", function (event) {
        if (event.key === "limat-portfolio-projects-demo-v1") {
            refreshProjects();
        }
    });
    window.addEventListener("limat:projects-updated", refreshProjects);

    refreshProjects();
}());
