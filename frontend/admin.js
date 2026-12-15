// ======================================
// LIFEBridge AI - ADMIN DASHBOARD
// ======================================

const API = "https://lifebridge-ai-api-e22a.onrender.com";

let reviewers = [];
let adminIncidents = [];

// ======================================
// HTML ELEMENTS
// ======================================

const loginSection = document.getElementById("loginSection");
const dashboardSection = document.getElementById("dashboardSection");

const loginForm = document.getElementById("loginForm");
const loginMessage = document.getElementById("loginMessage");

const reviewerForm = document.getElementById("reviewerForm");
const reviewerMessage = document.getElementById("reviewerMessage");

const incidentList = document.getElementById("incidentList");
const reviewerList = document.getElementById("reviewerList");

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
// CHECK LOGIN STATUS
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

        if (user.role !== "admin") {
            showLogin();
            loginMessage.textContent = "Admin access required.";
            return;
        }

        showDashboard(user);

    } catch (error) {

        showLogin();
        loginMessage.textContent = "Unable to connect to the server.";

    }
}

// ======================================
// SHOW LOGIN
// ======================================

function showLogin() {

    loginSection.style.display = "block";
    dashboardSection.style.display = "none";

}

// ======================================
// SHOW ADMIN DASHBOARD
// ======================================

function showDashboard(user) {

    loginSection.style.display = "none";
    dashboardSection.style.display = "block";

    document.getElementById("adminName").textContent =
        `Welcome, ${user.username}`;

    loadDashboard();

}

// ======================================
// ADMIN LOGIN
// ======================================

loginForm.addEventListener("submit", async function(event) {

    event.preventDefault();

    const username = document.getElementById("username").value.trim();
    const password = document.getElementById("password").value;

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

        if (result.role !== "admin") {
            loginMessage.textContent = "Admin access required.";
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
// LOAD DASHBOARD
// ======================================

async function loadDashboard() {

    await loadReviewers();

}

// ======================================
// LOAD INCIDENTS
// ======================================

async function loadIncidents() {

    incidentList.innerHTML = "Loading reports...";

    try {

        const response = await fetch(`${API}/api/incidents`, {
            credentials: "include"
        });

        if (!response.ok) {
            throw new Error("Unable to load reports.");
        }

        const data = await response.json();

        adminIncidents = data.incidents || [];

        // Statistics

        document.getElementById("totalReports").textContent =
            adminIncidents.length;

        document.getElementById("pendingReports").textContent =
            adminIncidents.filter(i =>
                i.status === "Reported" ||
                i.status === "Under Review"
            ).length;

        document.getElementById("verifiedReports").textContent =
            adminIncidents.filter(i => i.status === "Verified").length;

        document.getElementById("rejectedReports").textContent =
            adminIncidents.filter(i => i.status === "Rejected").length;

        renderFilteredIncidents();

    } catch (error) {

        incidentList.innerHTML = "Unable to load emergency reports.";

        console.error(error);

    }

}

// ======================================
// SEARCH, FILTER AND SORT REPORTS
// ======================================

function renderFilteredIncidents() {

    const search = document.getElementById("searchReports")
        .value.toLowerCase().trim();

    const severity = document.getElementById("severityFilter").value;

    const status = document.getElementById("statusFilter").value;

    const sort = document.getElementById("sortReports").value;

    let filtered = adminIncidents.filter(incident => {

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

    // Sorting

    filtered.sort((a, b) => {

        const dateA = new Date(a.created_at).getTime() || 0;
        const dateB = new Date(b.created_at).getTime() || 0;

        return sort === "oldest"
            ? dateA - dateB
            : dateB - dateA;

    });

    if (filtered.length === 0) {

        incidentList.innerHTML = "<p>No matching reports found.</p>";
        return;

    }

    incidentList.innerHTML = filtered.map(incident => {

        const assignedReviewer = reviewers.find(
            reviewer => reviewer.id === incident.assigned_reviewer_id
        );

        return `

            <div class="incident-card">

                <h3>
                    ${escapeHTML(incident.incident_type)}
                    — ${escapeHTML(incident.district)}
                </h3>

                <p><strong>Report ID:</strong> ${incident.id}</p>

                <p><strong>Description:</strong>
                    ${escapeHTML(incident.description)}
                </p>

                <p><strong>Severity:</strong>
                    ${escapeHTML(incident.severity)}
                </p>

                <p><strong>Status:</strong>
                    ${escapeHTML(incident.status)}
                </p>

                <button
                    onclick="viewIncidentDetails(${incident.id})"
                    style="margin:10px 0;"
                >
                    View Full Details
                </button>

                <p><strong>Assigned reviewer:</strong>
                    ${assignedReviewer
                        ? escapeHTML(assignedReviewer.username)
                        : "Not assigned"}
                </p>

                ${incident.review_notes ? `
                    <div class="review-details">
                        <h4>Reviewer Feedback</h4>

                        <p><strong>Reviewed by:</strong>
                            ${escapeHTML(
                                reviewers.find(r =>
                                    r.id === incident.reviewed_by
                                )?.username || "Unknown"
                            )}
                        </p>

                        <p><strong>Review Date:</strong>
                            ${escapeHTML(incident.reviewed_at || "Not available")}
                        </p>

                        <p><strong>Review Notes:</strong>
                            ${escapeHTML(incident.review_notes)}
                        </p>
                    </div>
                ` : `
                    <p><strong>Reviewer Feedback:</strong> Not submitted yet.</p>
                `}

                ${incident.image_filename ? `
                    <p><strong>Evidence:</strong></p>
                    <img
                        src="${API}/api/uploads/${encodeURIComponent(incident.image_filename)}"
                        alt="Incident evidence"
                        style="max-width:250px;border-radius:8px;"
                    >
                ` : ""}

                <div>

                    <button
                        class="verify-btn"
                        onclick="updateStatus(${incident.id}, 'Verified')"
                        ${incident.status === "Verified" ? "disabled" : ""}
                    >
                        Verify
                    </button>

                    <button
                        class="reject-btn"
                        onclick="updateStatus(${incident.id}, 'Rejected')"
                        ${incident.status === "Rejected" ? "disabled" : ""}
                    >
                        Reject
                    </button>

                </div>

                <div style="margin-top:10px;">
                    <button onclick="viewReviewHistory(${incident.id})">
                        View Review History
                    </button>
                </div>

                <div style="margin-top:15px;">

                    <select id="reviewer-${incident.id}">
                        <option value="">Select Reviewer</option>

                        ${reviewers.map(reviewer => `
                            <option
                                value="${reviewer.id}"
                                ${reviewer.id === incident.assigned_reviewer_id ? "selected" : ""}
                            >
                                ${escapeHTML(reviewer.username)}
                            </option>
                        `).join("")}

                    </select>

                    <button
                        class="assign-btn"
                        onclick="assignReport(${incident.id})"
                    >
                        Assign Report
                    </button>

                </div>

            </div>

        `;

    }).join("");

}

// ======================================
// CONNECT FILTER CONTROLS
// ======================================

document.getElementById("searchReports").addEventListener(
    "input",
    renderFilteredIncidents
);

document.getElementById("severityFilter").addEventListener(
    "change",
    renderFilteredIncidents
);

document.getElementById("statusFilter").addEventListener(
    "change",
    renderFilteredIncidents
);

document.getElementById("sortReports").addEventListener(
    "change",
    renderFilteredIncidents
);

// ======================================
// VIEW REVIEW HISTORY
// ======================================

async function viewReviewHistory(id) {

    try {

        const response = await fetch(
            `${API}/api/admin/review-activity/${id}`,
            {
                credentials: "include"
            }
        );

        const result = await response.json();

        if (!response.ok) {
            alert(result.error || "Unable to load review history.");
            return;
        }

        const activities = result.activity || [];

        if (activities.length === 0) {
            alert("No review activity found for this report.");
            return;
        }

        const history = activities.map(activity => `
Reviewer: ${activity.username}
Action: ${activity.action}
Date: ${activity.created_at}
Notes: ${activity.notes || "No notes"}
        `).join("\n--------------------------\n");

        alert(
            `REVIEW HISTORY - REPORT #${id}\n\n${history}`
        );

    } catch (error) {

        console.error(error);
        alert("Unable to connect to the server.");

    }
}

// ======================================
// VIEW INCIDENT DETAILS
// ======================================

async function viewIncidentDetails(id) {

    const modal = document.getElementById("incidentModal");
    const details = document.getElementById("incidentDetails");
    const timeline = document.getElementById("incidentTimeline");

    modal.style.display = "block";

    details.innerHTML = "Loading incident details...";
    timeline.innerHTML = "Loading activity...";

    try {

        // Get incident information
        const response = await fetch(`${API}/api/incidents`, {
            credentials: "include"
        });

        if (!response.ok) {
            throw new Error("Unable to load incident.");
        }

        const data = await response.json();

        const incident = (data.incidents || []).find(
            item => item.id === id
        );

        if (!incident) {
            throw new Error("Incident not found.");
        }

        const assignedReviewer = reviewers.find(
            reviewer => reviewer.id === incident.assigned_reviewer_id
        );

        const reviewedBy = reviewers.find(
            reviewer => reviewer.id === incident.reviewed_by
        );

        details.innerHTML = `

            <h3>${escapeHTML(incident.incident_type)} — ${escapeHTML(incident.district)}</h3>

            <p><strong>Report ID:</strong> ${incident.id}</p>

            <p><strong>Description:</strong> ${escapeHTML(incident.description)}</p>

            <p><strong>Severity:</strong> ${escapeHTML(incident.severity)}</p>

            <p><strong>Status:</strong> ${escapeHTML(incident.status)}</p>

            <p><strong>Reported On:</strong> ${escapeHTML(incident.created_at || "Not available")}</p>

            <p><strong>Assigned Reviewer:</strong>
                ${assignedReviewer ? escapeHTML(assignedReviewer.username) : "Not assigned"}
            </p>

            <p><strong>Reviewed By:</strong>
                ${reviewedBy ? escapeHTML(reviewedBy.username) : "Not reviewed"}
            </p>

            <p><strong>Review Date:</strong>
                ${escapeHTML(incident.reviewed_at || "Not available")}
            </p>

            <h4>AI Analysis</h4>

            <p>${escapeHTML(incident.ai_analysis || "No AI analysis available.")}</p>

            <h4>Reviewer Notes</h4>

            <p>${escapeHTML(incident.review_notes || "No review notes submitted.")}</p>

            ${incident.image_filename ? `
                <h4>Evidence Image</h4>
                <img
                    src="${API}/api/uploads/${encodeURIComponent(incident.image_filename)}"
                    alt="Incident evidence"
                    style="max-width:100%;width:400px;border-radius:10px;"
                >
            ` : "<p>No evidence image uploaded.</p>"}

        `;

        // Load activity timeline
        const historyResponse = await fetch(
            `${API}/api/admin/review-activity/${id}`,
            {
                credentials: "include"
            }
        );

        if (!historyResponse.ok) {
            throw new Error("Unable to load activity history.");
        }

        const historyData = await historyResponse.json();

        const activities = historyData.activity || [];

        if (activities.length === 0) {

            timeline.innerHTML = "No activity recorded yet.";

        } else {

            timeline.innerHTML = activities.map(activity => `

                <div class="timeline-item">

                    <h4>${escapeHTML(activity.action)}</h4>

                    <p><strong>User:</strong> ${escapeHTML(activity.username)}</p>

                    <p><strong>Date:</strong> ${escapeHTML(activity.created_at)}</p>

                    <p><strong>Notes:</strong> ${escapeHTML(activity.notes || "No notes")}</p>

                </div>

            `).join("");

        }

    } catch (error) {

        console.error(error);

        details.innerHTML = "Unable to load incident details.";
        timeline.innerHTML = "Unable to load activity history.";

    }

}


// ======================================
// CLOSE INCIDENT MODAL
// ======================================

document.getElementById("closeIncidentModal").addEventListener(
    "click",
    function() {
        document.getElementById("incidentModal").style.display = "none";
    }
);

// ======================================
// UPDATE REPORT STATUS
// ======================================

async function updateStatus(id, status) {

    const confirmed = confirm(
        `Are you sure you want to mark report #${id} as ${status}?`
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

                body: JSON.stringify({ status })
            }
        );

        const result = await response.json();

        if (!response.ok) {
            alert(result.error || "Unable to update report.");
            return;
        }

        alert("Report status updated successfully.");

        await loadIncidents();

    } catch (error) {

        alert("Server connection failed.");

    }

}

// ======================================
// LOAD REVIEWERS
// ======================================

async function loadReviewers() {

    reviewerList.innerHTML = "Loading reviewers...";

    try {

        const response = await fetch(
            `${API}/api/admin/reviewers`,
            {
                credentials: "include"
            }
        );

        if (!response.ok) {
            throw new Error("Unable to load reviewers.");
        }

        const data = await response.json();

        reviewers = data.reviewers || [];

        if (reviewers.length === 0) {

            reviewerList.innerHTML = "No reviewers created yet.";

        } else {

            reviewerList.innerHTML = reviewers.map(reviewer => `

                <div class="incident-card">

                    <p>
                        <strong>Username:</strong>
                        ${escapeHTML(reviewer.username)}
                    </p>

                    <p>
                        <strong>Reviewer ID:</strong>
                        ${reviewer.id}
                    </p>

                </div>

            `).join("");

        }

        await loadIncidents();

    } catch (error) {

        reviewerList.innerHTML = "Unable to load reviewers.";

        console.error(error);

    }

}

// ======================================
// CREATE REVIEWER
// ======================================

reviewerForm.addEventListener("submit", async function(event) {

    event.preventDefault();

    const username =
        document.getElementById("reviewerUsername").value.trim();

    const password =
        document.getElementById("reviewerPassword").value;

    try {

        const response = await fetch(
            `${API}/api/admin/reviewers`,
            {

                method: "POST",

                credentials: "include",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify({
                    username,
                    password
                })

            }
        );

        const result = await response.json();

        if (!response.ok) {

            reviewerMessage.textContent =
                result.error || "Unable to create reviewer.";

            return;

        }

        reviewerMessage.textContent =
            "Reviewer account created successfully!";

        reviewerForm.reset();

        await loadReviewers();

    } catch (error) {

        reviewerMessage.textContent =
            "Server connection failed.";

    }

});

// ======================================
// ASSIGN REPORT
// ======================================

async function assignReport(incidentId) {

    const reviewerId = document.getElementById(
        `reviewer-${incidentId}`
    ).value;

    if (!reviewerId) {
        alert("Please select a reviewer.");
        return;
    }

    try {

        const response = await fetch(
            `${API}/api/admin/assign-report`,
            {

                method: "POST",

                credentials: "include",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify({

                    incident_id: incidentId,

                    reviewer_id: Number(reviewerId)

                })

            }
        );

        const result = await response.json();

        if (!response.ok) {
            alert(result.error || "Assignment failed.");
            return;
        }

        alert("Report assigned successfully!");

        await loadIncidents();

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