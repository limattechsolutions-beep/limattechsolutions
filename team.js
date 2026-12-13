(function () {
    "use strict";

    function createTeamCard(member) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "team-card";
        button.setAttribute("aria-pressed", "false");
        button.setAttribute("aria-label", `Show description for ${member.name}`);

        const inner = document.createElement("span");
        inner.className = "team-card__inner";

        const front = document.createElement("span");
        front.className = "team-card__face team-card__front";
        front.setAttribute("aria-hidden", "false");

        const imageWrap = document.createElement("span");
        imageWrap.className = "team-image";
        const image = document.createElement("img");
        image.src = member.image;
        image.alt = "";
        image.loading = "lazy";
        imageWrap.appendChild(image);

        const details = document.createElement("span");
        details.className = "team-info";
        const name = document.createElement("span");
        name.className = "team-card__name";
        name.textContent = member.name;
        const designation = document.createElement("span");
        designation.className = "team-card__designation";
        designation.textContent = member.designation;
        details.append(name, designation);
        front.append(imageWrap, details);

        const back = document.createElement("span");
        back.className = "team-card__face team-card__back";
        back.setAttribute("aria-hidden", "true");
        const description = document.createElement("span");
        description.className = "team-card__description";
        description.textContent = member.description;
        back.appendChild(description);

        inner.append(front, back);
        button.appendChild(inner);
        button.addEventListener("click", function () {
            const isFlipped = button.classList.toggle("is-flipped");
            button.setAttribute("aria-pressed", String(isFlipped));
            button.setAttribute(
                "aria-label",
                isFlipped ? `Show photo and details for ${member.name}` : `Show description for ${member.name}`
            );
            front.setAttribute("aria-hidden", String(isFlipped));
            back.setAttribute("aria-hidden", String(!isFlipped));
        });

        return button;
    }

    window.LimatTeamUI = Object.freeze({ createCard: createTeamCard });

    const teamContainer = document.querySelector(".team-container");
    if (!teamContainer) {
        return;
    }

    const status = document.getElementById("teamStatus");

    function showError(message) {
        teamContainer.replaceChildren();
        status.textContent = message;
        status.hidden = false;
        status.classList.add("team-status--error");
    }

    let renderRequest = 0;
    async function renderTeam() {
        const requestId = ++renderRequest;
        teamContainer.replaceChildren();
        status.classList.remove("team-status--error");
        status.textContent = "Loading team members…";
        status.hidden = false;

        try {
            const members = await window.LimatTeamStore.getMembers();
            if (requestId !== renderRequest) return;
            const cards = members.map(createTeamCard);
            teamContainer.replaceChildren.apply(teamContainer, cards);
            status.hidden = true;
            status.textContent = "";
            status.classList.remove("team-status--error");

            if (members.length === 0) {
                status.textContent = "Our team details are being updated. Please check back soon.";
                status.hidden = false;
            }
        } catch (error) {
            if (requestId !== renderRequest) return;
            showError(error.message);
        }
    }

    renderTeam();
}());
