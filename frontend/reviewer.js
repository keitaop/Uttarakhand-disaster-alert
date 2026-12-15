// ======================================
// LIFEBridge AI - REVIEWER DASHBOARD
// ======================================

const API = "https://lifebridge-ai-api-e22a.onrender.com";
let assignedIncidents = [];

const loginSection = document.getElementById("loginSection");
const dashboardSection = document.getElementById("dashboardSection");

const loginForm = document.getElementById("loginForm");
const loginMessage = document.getElementById("loginMessage");

const incidentList = document.getElementById("incidentList");


// ======================================
// SAFE HTML
// ======================================

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[character]);
}


// ======================================
// SHOW LOGIN
// ======================================

function showLogin() {
    loginSection.style.display = "block";
    dashboardSection.style.display = "none";
}


// ======================================
// SHOW DASHBOARD
// ======================================

function showDashboard(user) {

    loginSection.style.display = "none";
    dashboardSection.style.display = "block";

    document.getElementById("reviewerName").textContent =
        `Welcome, ${user.username}`;

    loadAssignedReports();
}


// ======================================
// CHECK LOGIN
// ======================================

async function checkLogin() {

    try {

        const response = await fetch(`${API}/api/auth/me`, {
            credentials: "include"
        });

        if (!response.ok) {
            showLogin();
            return;
        }

        const user = await response.json();

        if (user.role !== "reviewer") {
            showLogin();
            loginMessage.textContent = "Reviewer access required.";
            return;
        }

        showDashboard(user);

    } catch (error) {

        showLogin();
        loginMessage.textContent = "Unable to connect to server.";

    }
}


// ======================================
// REVIEWER LOGIN
// ======================================

loginForm.addEventListener("submit", async function(event) {

    event.preventDefault();

    const username =
        document.getElementById("username").value.trim();

    const password =
        document.getElementById("password").value;

    try {

        const response = await fetch(`${API}/api/auth/login`, {

            method: "POST",

            credentials: "include",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify({
                username,
                password
            })

        });

        const result = await response.json();

        if (!response.ok) {

            loginMessage.textContent =
                result.error || "Login failed.";

            return;
        }

        if (result.role !== "reviewer") {

            loginMessage.textContent = "Reviewer access required.";

            await fetch(`${API}/api/auth/logout`, {
                method: "POST",
                credentials: "include"
            });

            return;
        }

        loginMessage.textContent = "";

        loginForm.reset();

        showDashboard(result);

    } catch (error) {

        loginMessage.textContent = "Server connection failed.";

    }

});


// ======================================
// LOAD ASSIGNED REPORTS
// ======================================

async function loadAssignedReports() {

    incidentList.innerHTML = "Loading assigned reports...";

    try {

        const response = await fetch(
            `${API}/api/reviewer/incidents`,
            {
                credentials: "include"
            }
        );

        if (!response.ok) {
            throw new Error("Unable to load assigned reports.");
        }

        const data = await response.json();

        assignedIncidents = data.incidents || [];

        renderFilteredAssignedReports();

    } catch (error) {

        incidentList.innerHTML =
            "Unable to load assigned reports. Please try again.";

        console.error(error);

    }
}


function renderFilteredAssignedReports() {

    const search =
        document.getElementById("searchReports").value.toLowerCase();

    const severity =
        document.getElementById("severityFilter").value;

    const status =
        document.getElementById("statusFilter").value;

    const sort =
        document.getElementById("sortReports").value;


    let filtered = assignedIncidents.filter(incident => {

        const matchesSearch =
            (incident.district || "").toLowerCase().includes(search) ||
            (incident.incident_type || "").toLowerCase().includes(search) ||
            (incident.description || "").toLowerCase().includes(search);

        const matchesSeverity =
            !severity || incident.severity === severity;

        const matchesStatus =
            !status || incident.status === status;

        return matchesSearch && matchesSeverity && matchesStatus;

    });


    filtered.sort((a, b) => {

        const dateA = new Date(a.created_at);
        const dateB = new Date(b.created_at);

        return sort === "newest"
            ? dateB - dateA
            : dateA - dateB;

    });


    if (filtered.length === 0) {

        incidentList.innerHTML =
            assignedIncidents.length === 0
                ? "No emergency reports have been assigned to you yet."
                : "No reports match your search or filters.";

        return;
    }


    incidentList.innerHTML = filtered.map(incident => `

        <div class="incident-card">

            <h3>
                ${escapeHTML(incident.incident_type)}
                — ${escapeHTML(incident.district)}
            </h3>

            <p>
                <strong>Report ID:</strong>
                ${incident.id}
            </p>

            <p>
                <strong>Description:</strong>
                ${escapeHTML(incident.description)}
            </p>

            <p>
                <strong>Severity:</strong>
                ${escapeHTML(incident.severity)}
            </p>

            <p>
                <strong>Status:</strong>
                ${escapeHTML(incident.status)}
            </p>

            ${incident.ai_analysis ? `
                <p><strong>AI Analysis:</strong></p>
                <p>${escapeHTML(incident.ai_analysis)}</p>
            ` : ""}

            ${incident.image_filename ? `
                <p><strong>Evidence Image:</strong></p>

                <img
                    src="${API}/api/uploads/${encodeURIComponent(incident.image_filename)}"
                    alt="Emergency evidence"
                    style="max-width:300px;border-radius:10px;"
                >
            ` : ""}

            <div class="review-notes">

                <h4>Reviewer Notes</h4>

                <textarea
                    id="reviewNotes-${incident.id}"
                    placeholder="Write your observations and review findings..."
                    rows="4"
                    style="width:100%; padding:10px; margin-bottom:10px;"
                >${escapeHTML(incident.review_notes || "")}</textarea>

                <button onclick="submitReview(${incident.id})">
                    Submit Review
                </button>

                <p id="reviewMessage-${incident.id}"></p>

            </div>

            ${incident.status === "Reported" ? `
                <button onclick="markUnderReview(${incident.id})">
                    Mark Under Review
                </button>
            ` : ""}

        </div>

    `).join("");

}

// ======================================
// SUBMIT REVIEW NOTES
// ======================================

async function submitReview(id) {

    const notes = document.getElementById(
        `reviewNotes-${id}`
    ).value.trim();

    const message = document.getElementById(
        `reviewMessage-${id}`
    );

    if (!notes) {
        message.textContent = "Please enter your review notes.";
        return;
    }

    try {

        const response = await fetch(
            `${API}/api/reviewer/incidents/${id}/review`,
            {
                method: "POST",

                credentials: "include",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify({ notes })
            }
        );

        const result = await response.json();

        if (!response.ok) {
            message.textContent =
                result.error || "Unable to save review notes.";
            return;
        }

        message.textContent = "Review notes saved successfully!";
        message.style.color = "green";

    } catch (error) {

        message.textContent = "Server connection failed.";
        console.error(error);

    }
}

// ======================================
// MARK REPORT UNDER REVIEW
// ======================================

async function markUnderReview(id) {

    const confirmed = confirm(
        `Start reviewing report #${id}?`
    );

    if (!confirmed) return;

    try {

        const response = await fetch(
            `${API}/api/incidents/${id}/status`,
            {

                method: "PATCH",

                credentials: "include",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify({
                    status: "Under Review"
                })

            }
        );

        const result = await response.json();

        if (!response.ok) {

            alert(result.error || "Unable to update report.");

            return;
        }

        alert("Report moved to Under Review.");

        await loadAssignedReports();

    } catch (error) {

        alert("Server connection failed.");

    }

}


// ======================================
// LOGOUT
// ======================================

document.getElementById("logoutButton").addEventListener(
    "click",
    async function() {

        await fetch(`${API}/api/auth/logout`, {

            method: "POST",

            credentials: "include"

        });

        showLogin();

    }
);


// ======================================
// START
// ======================================

checkLogin();

document.getElementById("searchReports").addEventListener(
    "input",
    renderFilteredAssignedReports
);

document.getElementById("severityFilter").addEventListener(
    "change",
    renderFilteredAssignedReports
);

document.getElementById("statusFilter").addEventListener(
    "change",
    renderFilteredAssignedReports
);

document.getElementById("sortReports").addEventListener(
    "change",
    renderFilteredAssignedReports
);