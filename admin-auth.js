(function () {
    "use strict";

    const form = document.getElementById("adminLoginForm");
    const emailInput = document.getElementById("adminEmail");
    const passwordInput = document.getElementById("adminPassword");
    const status = document.getElementById("adminLoginStatus");
    const submitButton = document.getElementById("adminLoginButton");
    const logoutButton = document.getElementById("adminLogoutButton");

    function setStatus(message, isError) {
        status.textContent = message;
        status.hidden = !message;
        status.classList.toggle("admin-login__status--error", Boolean(isError));
    }

    function setAuthenticated(authenticated) {
        document.body.classList.toggle("admin-authenticated", authenticated);
        logoutButton.hidden = !authenticated;
        if (authenticated) {
            setStatus("", false);
            window.dispatchEvent(new CustomEvent("limat:admin-authenticated"));
        }
    }

    form.addEventListener("submit", async function (event) {
        event.preventDefault();
        if (!form.reportValidity()) return;

        submitButton.disabled = true;
        setStatus("Signing in…", false);
        try {
            await window.LimatApi.request("/api/auth/login", {
                method: "POST",
                body: JSON.stringify({
                    email: emailInput.value,
                    password: passwordInput.value
                })
            });
            emailInput.value = "";
            passwordInput.value = "";
            setAuthenticated(true);
        } catch (error) {
            setStatus(error.message, true);
        } finally {
            submitButton.disabled = false;
        }
    });

    logoutButton.addEventListener("click", async function () {
        logoutButton.disabled = true;
        try {
            await window.LimatApi.request("/api/auth/logout", { method: "POST" });
            setAuthenticated(false);
        } catch (error) {
            setStatus(error.message, true);
        } finally {
            logoutButton.disabled = false;
        }
    });

    window.LimatApi.request("/api/auth/session")
        .then(function (result) {
            setAuthenticated(Boolean(result.authenticated));
            if (!result.authenticated) setStatus("Sign in to manage website content.", false);
        })
        .catch(function (error) {
            setAuthenticated(false);
            setStatus(error.message, true);
        });
}());
