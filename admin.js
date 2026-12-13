(function () {
    "use strict";

    const form = document.getElementById("memberForm");
    const nameInput = document.getElementById("memberName");
    const designationInput = document.getElementById("memberDesignation");
    const descriptionInput = document.getElementById("memberDescription");
    const photoInput = document.getElementById("memberPhoto");
    const saveButton = document.getElementById("saveMemberButton");
    const cancelButton = document.getElementById("cancelEditButton");
    const memberList = document.getElementById("memberList");
    const memberCount = document.getElementById("memberCount");
    const preview = document.getElementById("memberPreview");
    const editorTitle = document.getElementById("editorTitle");
    const status = document.getElementById("adminStatus");
    const resetButton = document.getElementById("resetDemoButton");
    const defaultImage = "images/team-member-placeholder.svg";
    const maxPhotoBytes = 400 * 1024;

    let members = [];
    let editingId = null;
    let previewObjectUrl = "";

    function setStatus(message, isError) {
        status.textContent = message;
        status.hidden = !message;
        status.classList.toggle("admin-status--error", Boolean(isError));
        status.classList.toggle("admin-status--success", Boolean(message) && !isError);
    }

    function updatePreview() {
        const existing = editingId && members.find(function (member) {
            return member.id === editingId;
        });
        const member = {
            id: editingId || "preview",
            name: nameInput.value.trim() || "Team member",
            designation: designationInput.value.trim() || "Designation",
            description: descriptionInput.value.trim() || "The member description will appear on the back of the card.",
            image: previewObjectUrl || (existing && existing.image) || defaultImage
        };
        preview.replaceChildren(window.LimatTeamUI.createCard(member));
    }

    function createMemberRow(member) {
        const row = document.createElement("article");
        row.className = "admin-member";

        const image = document.createElement("img");
        image.className = "admin-member__photo";
        image.src = member.image;
        image.alt = `Photo of ${member.name}`;
        image.loading = "lazy";

        const details = document.createElement("div");
        details.className = "admin-member__details";
        const name = document.createElement("h3");
        name.textContent = member.name;
        const designation = document.createElement("p");
        designation.textContent = member.designation;
        const description = document.createElement("p");
        description.className = "admin-member__description";
        description.textContent = member.description;
        details.append(name, designation, description);

        const actions = document.createElement("div");
        actions.className = "admin-member__actions";
        const editButton = document.createElement("button");
        editButton.className = "admin-secondary-button";
        editButton.type = "button";
        editButton.textContent = "Edit";
        editButton.addEventListener("click", function () {
            beginEdit(member.id);
        });

        const deleteButton = document.createElement("button");
        deleteButton.className = "admin-delete-button";
        deleteButton.type = "button";
        deleteButton.textContent = "Delete";
        deleteButton.addEventListener("click", function () {
            deleteMember(member.id);
        });

        actions.append(editButton, deleteButton);
        row.append(image, details, actions);
        return row;
    }

    function renderMembers() {
        memberList.replaceChildren();
        members.forEach(function (member) {
            memberList.appendChild(createMemberRow(member));
        });
        memberCount.textContent = `(${members.length})`;

        if (members.length === 0) {
            const empty = document.createElement("p");
            empty.className = "admin-empty";
            empty.textContent = "No team members yet. Add one using the form above.";
            memberList.appendChild(empty);
        }
    }

    function refreshMembers() {
        try {
            members = window.LimatTeamStore.getMembers();
            renderMembers();
            updatePreview();
            setStatus("", false);
        } catch (error) {
            setStatus(error.message, true);
        }
    }

    function beginEdit(id) {
        const member = members.find(function (item) { return item.id === id; });
        if (!member) {
            setStatus("That team member could not be found. Refresh the list and try again.", true);
            return;
        }

        if (previewObjectUrl) {
            URL.revokeObjectURL(previewObjectUrl);
            previewObjectUrl = "";
        }
        editingId = id;
        nameInput.value = member.name;
        designationInput.value = member.designation;
        descriptionInput.value = member.description;
        photoInput.value = "";
        editorTitle.textContent = "Edit team member";
        saveButton.textContent = "Save changes";
        cancelButton.hidden = false;
        updatePreview();
        form.scrollIntoView({ behavior: "smooth", block: "start" });
        nameInput.focus({ preventScroll: true });
    }

    function clearForm() {
        if (previewObjectUrl) {
            URL.revokeObjectURL(previewObjectUrl);
            previewObjectUrl = "";
        }
        editingId = null;
        form.reset();
        editorTitle.textContent = "Add a team member";
        saveButton.textContent = "Add member";
        cancelButton.hidden = true;
        updatePreview();
    }

    function deleteMember(id) {
        const member = members.find(function (item) { return item.id === id; });
        if (!member || !window.confirm(`Delete ${member.name} from the team?`)) {
            return;
        }

        try {
            const updated = members.filter(function (item) { return item.id !== id; });
            window.LimatTeamStore.saveMembers(updated);
            members = updated;
            renderMembers();
            if (editingId === id) {
                clearForm();
            }
            setStatus(`${member.name} was removed from the demo team list.`, false);
        } catch (error) {
            setStatus(error.message, true);
        }
    }

    function readPhoto(file) {
        return new Promise(function (resolve, reject) {
            const reader = new FileReader();
            reader.addEventListener("load", function () {
                if (typeof reader.result !== "string") {
                    reject(new Error("The selected photo could not be read."));
                    return;
                }
                resolve(reader.result);
            }, { once: true });
            reader.addEventListener("error", function () {
                reject(new Error("The selected photo could not be read."));
            }, { once: true });
            reader.readAsDataURL(file);
        });
    }

    photoInput.addEventListener("change", function () {
        const file = photoInput.files[0];
        if (previewObjectUrl) {
            URL.revokeObjectURL(previewObjectUrl);
            previewObjectUrl = "";
        }

        if (file) {
            if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
                photoInput.setCustomValidity("Choose a JPG, PNG, or WebP image.");
                photoInput.reportValidity();
                photoInput.setCustomValidity("");
                photoInput.value = "";
            } else if (file.size > maxPhotoBytes) {
                photoInput.setCustomValidity("Choose an image no larger than 400 KB.");
                photoInput.reportValidity();
                photoInput.setCustomValidity("");
                photoInput.value = "";
            } else {
                previewObjectUrl = URL.createObjectURL(file);
            }
        }
        updatePreview();
    });

    [nameInput, designationInput, descriptionInput].forEach(function (input) {
        input.addEventListener("input", updatePreview);
    });

    form.addEventListener("submit", async function (event) {
        event.preventDefault();
        setStatus("", false);
        if (!form.reportValidity()) {
            return;
        }

        const selectedFile = photoInput.files[0];
        if (!editingId && !selectedFile) {
            photoInput.setCustomValidity("Choose a photo for the new team member.");
            photoInput.reportValidity();
            photoInput.setCustomValidity("");
            return;
        }

        saveButton.disabled = true;
        saveButton.setAttribute("aria-busy", "true");
        try {
            const existing = editingId && members.find(function (member) {
                return member.id === editingId;
            });
            if (editingId && !existing) {
                throw new Error("The team member being edited is no longer available. Refresh the list and try again.");
            }

            const image = selectedFile ? await readPhoto(selectedFile) : existing ? existing.image : "";
            const member = {
                id: editingId || `member-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
                name: nameInput.value.trim(),
                designation: designationInput.value.trim(),
                description: descriptionInput.value.trim(),
                image: image
            };
            const updated = editingId
                ? members.map(function (item) { return item.id === editingId ? member : item; })
                : members.concat(member);

            window.LimatTeamStore.saveMembers(updated);
            members = updated;
            renderMembers();
            const action = editingId ? "updated" : "added";
            clearForm();
            setStatus(`Team member ${action}. Changes are saved in this browser only.`, false);
        } catch (error) {
            setStatus(error.message || "The team member could not be saved.", true);
        } finally {
            saveButton.disabled = false;
            saveButton.removeAttribute("aria-busy");
        }
    });

    cancelButton.addEventListener("click", clearForm);

    resetButton.addEventListener("click", function () {
        if (!window.confirm("Reset the demo list to the original sample team members? Your current browser-only changes will be replaced.")) {
            return;
        }
        try {
            window.LimatTeamStore.resetMembers();
            members = window.LimatTeamStore.getMembers();
            renderMembers();
            clearForm();
            setStatus("The demo sample team members have been restored.", false);
        } catch (error) {
            setStatus(error.message, true);
        }
    });

    window.addEventListener("storage", function (event) {
        if (event.key === "limat-team-members-demo-v1") {
            refreshMembers();
        }
    });
    window.addEventListener("limat:team-updated", refreshMembers);

    refreshMembers();
}());
