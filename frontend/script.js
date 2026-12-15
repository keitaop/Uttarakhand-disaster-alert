// ======================================
// LIFEBridge AI - DASHBOARD JAVASCRIPT
// ======================================

// 1. UTTARAKHAND DISTRICTS AND MAP LOCATIONS

const districts = [
    { name: "Dehradun", lat: 30.3165, lng: 78.0322 },
    { name: "Haridwar", lat: 29.9457, lng: 78.1642 },
    { name: "Uttarkashi", lat: 30.7268, lng: 78.4354 },
    { name: "Chamoli", lat: 30.4020, lng: 79.3206 },
    { name: "Rudraprayag", lat: 30.2844, lng: 78.9811 },
    { name: "Tehri Garhwal", lat: 30.3780, lng: 78.4800 },
    { name: "Pauri Garhwal", lat: 30.1480, lng: 78.7800 },
    { name: "Pithoragarh", lat: 29.5830, lng: 80.2180 },
    { name: "Bageshwar", lat: 29.8370, lng: 79.7710 },
    { name: "Almora", lat: 29.5971, lng: 79.6591 },
    { name: "Nainital", lat: 29.3919, lng: 79.4542 },
    { name: "Champawat", lat: 29.3360, lng: 80.0910 },
    { name: "Udham Singh Nagar", lat: 28.9610, lng: 79.5150 }
];


// 2. INCIDENT DATA
// No fictional live emergencies are added.
// Reports submitted through this prototype are unverified.

let incidents = [];
async function loadIncidents() {

    try {

        const response = await fetch(
            "https://lifebridge-ai-api-e22a.onrender.com/api/incidents"
        );

        if (!response.ok) {
            throw new Error("Unable to load saved incidents.");
        }

        const data = await response.json();

        incidents = data.incidents.map(item => ({
    id: item.id,
    district: item.district,
    type: item.incident_type,
    description: item.description,
    severity: item.severity,
    status: item.status,
    createdAt: item.created_at,
    imageFilename: item.image_filename,
    imageUrl: item.image_filename
        ? `https://lifebridge-ai-api-e22a.onrender.com/api/uploads/${encodeURIComponent(item.image_filename)}`
        : null
}));

        updateStatistics();
        displayIncidents();
        updateIncidentMap();
        updateAnalytics();

    } catch (error) {

        console.error("Incident loading error:", error);

    }
}


// 3. DISPLAY DISTRICTS

const districtGrid = document.getElementById("districtGrid");

function displayDistricts(search = "") {

    districtGrid.innerHTML = "";

    const filtered = districts.filter(district =>
        district.name.toLowerCase().includes(search.toLowerCase())
    );

    filtered.forEach(district => {

        const card = document.createElement("div");
        card.className = "district-card";

        const heading = document.createElement("h3");
        heading.textContent = district.name;

        const status = document.createElement("span");
        status.className = "district-status status-normal";
        status.textContent = "NO VERIFIED ALERT";

        const description = document.createElement("p");
        description.textContent = "No verified incident data connected.";

        card.append(status, heading, description);

        card.addEventListener("click", () => {
            map.setView([district.lat, district.lng], 10);
            document.getElementById("map-section").scrollIntoView({
                behavior: "smooth"
            });
        });

        districtGrid.appendChild(card);
    });

    if (filtered.length === 0) {
        districtGrid.textContent = "No matching district found.";
    }
}

displayDistricts();

document.getElementById("districtSearch")
    .addEventListener("input", event => {
        displayDistricts(event.target.value);
    });


// 4. INTERACTIVE UTTARAKHAND MAP

const map = L.map("uttarakhandMap").setView([30.1, 79.2], 7);

L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
}).addTo(map);

// MAP SEVERITY FILTER

let selectedMapSeverity = "All";

const mapControls = document.createElement("div");
mapControls.className = "map-controls";

const mapFilterLabel = document.createElement("label");
mapFilterLabel.textContent = "Filter map by severity: ";
mapFilterLabel.htmlFor = "mapSeverityFilter";

const mapSeverityFilter = document.createElement("select");
mapSeverityFilter.id = "mapSeverityFilter";

["All", "Critical", "High", "Medium", "Low"].forEach(severity => {
    const option = document.createElement("option");
    option.value = severity;
    option.textContent = severity === "All"
        ? "All Reports"
        : severity;

    mapSeverityFilter.appendChild(option);
});

mapSeverityFilter.addEventListener("change", event => {
    selectedMapSeverity = event.target.value;
    updateIncidentMap();
});

mapControls.append(mapFilterLabel, mapSeverityFilter);

map.getContainer().parentElement.insertBefore(
    mapControls,
    map.getContainer()
);

const districtMarkers = {};

districts.forEach(district => {

    const marker = L.circleMarker(
        [district.lat, district.lng],
        {
            radius: 7,
            color: "#2563eb",
            fillColor: "#60a5fa",
            fillOpacity: 0.9,
            weight: 2
        }
    ).addTo(map);

    marker.bindPopup(`
        <strong>${district.name}</strong><br>
        No verified incident data connected.
    `);

    districtMarkers[district.name] = marker;
});
// UPDATE MAP MARKERS USING SUBMITTED INCIDENTS

function updateIncidentMap() {

    districts.forEach(district => {

        const marker = districtMarkers[district.name];

        const districtIncidents = incidents.filter(
            incident => incident.district === district.name
        );

        if (!districtIncidents.length) {

            marker.setStyle({
                color: "#2563eb",
                fillColor: "#60a5fa"
            });

            marker.bindPopup(`
                <strong>${district.name}</strong><br>
                No community reports submitted.
            `);

            return;
        }

        const severityOrder = {
            Critical: 4,
            High: 3,
            Medium: 2,
            Low: 1
        };

        const highest = districtIncidents.reduce((a, b) =>
            severityOrder[a.severity] >= severityOrder[b.severity] ? a : b
        );

        const colors = {
            Critical: "#dc2626",
            High: "#ea580c",
            Medium: "#eab308",
            Low: "#16a34a"
        };

        marker.setStyle({
            color: colors[highest.severity],
            fillColor: colors[highest.severity],
            radius: 10
        });

        marker.bindPopup(`
            <strong>${district.name}</strong><br>
            Community reports: ${districtIncidents.length}<br>
            Highest reported severity: ${highest.severity}<br>
            <small>Markers show approximate district locations, not exact incident coordinates.</small>
        `);
    });
}


// 5. ADD SEVERITY FIELD TO REPORT FORM

// UPDATE MAP MARKERS USING SUBMITTED INCIDENTS

function updateIncidentMap() {

    const severityOrder = {
        Critical: 4,
        High: 3,
        Medium: 2,
        Low: 1
    };

    const colors = {
        Critical: "#dc2626",
        High: "#ea580c",
        Medium: "#eab308",
        Low: "#16a34a"
    };

    districts.forEach(district => {

        const marker = districtMarkers[district.name];

        // Get all reports for this district
        const districtIncidents = incidents.filter(
            incident => incident.district === district.name
        );

        // Apply severity filter
        const filteredIncidents = districtIncidents.filter(
            incident =>
                selectedMapSeverity === "All" ||
                incident.severity === selectedMapSeverity
        );

        // No matching reports: show normal marker only for All
        if (filteredIncidents.length === 0) {

            if (selectedMapSeverity !== "All") {
                if (map.hasLayer(marker)) {
                    map.removeLayer(marker);
                }
                return;
            }

            if (!map.hasLayer(marker)) {
                marker.addTo(map);
            }

            marker.setStyle({
                color: "#2563eb",
                fillColor: "#60a5fa",
                radius: 7,
                fillOpacity: 0.9
            });

            marker.bindPopup(
                `<strong>${district.name}</strong><br>
                No community reports submitted.`
            );

            return;
        }

        // Make sure matching marker is visible
        if (!map.hasLayer(marker)) {
            marker.addTo(map);
        }

        // Find highest severity report
        const highest = filteredIncidents.reduce((a, b) =>
            (severityOrder[a.severity] || 0) >=
            (severityOrder[b.severity] || 0) ? a : b
        );

        const markerColor = colors[highest.severity] || "#2563eb";

        marker.setStyle({
            color: markerColor,
            fillColor: markerColor,
            radius: 10,
            fillOpacity: 0.9
        });

        // Create a safe popup using DOM elements
        const popupContent = document.createElement("div");

        const heading = document.createElement("strong");
        heading.textContent = district.name;

        const count = document.createElement("p");
        count.textContent =
            `Community reports: ${filteredIncidents.length}`;

        const highestSeverity = document.createElement("p");
        highestSeverity.textContent =
            `Highest reported severity: ${highest.severity}`;

        const note = document.createElement("small");
        note.textContent =
            "Markers show approximate district locations, not exact incident coordinates.";

        popupContent.append(
            heading,
            count,
            highestSeverity,
            note
        );

        // Display individual reports
        filteredIncidents.forEach(incident => {

            const reportSection = document.createElement("div");
            reportSection.style.borderTop = "1px solid #ddd";
            reportSection.style.paddingTop = "8px";
            reportSection.style.marginTop = "8px";

            const reportTitle = document.createElement("strong");
            reportTitle.textContent = incident.type;

            const reportSeverity = document.createElement("p");
            reportSeverity.textContent =
                "Severity: " + incident.severity;

            const reportStatus = document.createElement("p");
            reportStatus.textContent =
                "Status: " + (incident.status || "Reported");

            const detailsButton = document.createElement("button");
            detailsButton.textContent = "View Details";
            detailsButton.type = "button";

            detailsButton.style.padding = "6px 10px";
            detailsButton.style.cursor = "pointer";

            detailsButton.addEventListener("click", () => {
                map.closePopup();
                openIncidentDetails(incident.id);
            });

            reportSection.append(
                reportTitle,
                reportSeverity,
                reportStatus,
                detailsButton
            );

            popupContent.appendChild(reportSection);
        });

        marker.bindPopup(popupContent);

    });
}

// 6. UPDATE DASHBOARD STATISTICS

function updateStatistics() {

    const counts = {
        Critical: 0,
        High: 0,
        Medium: 0,
        Low: 0
    };

    incidents.forEach(incident => {
        counts[incident.severity]++;
    });

    document.getElementById("criticalCount").textContent = counts.Critical;
    document.getElementById("highCount").textContent = counts.High;
    document.getElementById("mediumCount").textContent = counts.Medium;
    document.getElementById("lowCount").textContent = counts.Low;
}

// ======================================
// ANALYTICS DASHBOARD
// ======================================

let severityChartInstance = null;
let incidentTypeChartInstance = null;
let districtChartInstance = null;

function updateAnalytics() {

    if (typeof Chart === "undefined") {
        console.error("Chart.js has not loaded.");
        return;
    }

    // 1. Calculate summary statistics

    const totalReports = incidents.length;

    const reportingDistricts = new Set(
        incidents.map(incident => incident.district)
    ).size;

    const criticalReports = incidents.filter(
        incident => incident.severity === "Critical"
    ).length;

    document.getElementById("totalReports").textContent =
        totalReports;

    document.getElementById("reportingDistricts").textContent =
        reportingDistricts;

    document.getElementById("analyticsCritical").textContent =
        criticalReports;


    // 2. Severity distribution

    const severityLabels = [
        "Critical",
        "High",
        "Medium",
        "Low"
    ];

    const severityData = severityLabels.map(severity =>
        incidents.filter(
            incident => incident.severity === severity
        ).length
    );

    const severityCanvas =
        document.getElementById("severityChart");

    if (severityChartInstance) {
        severityChartInstance.destroy();
    }

    severityChartInstance = new Chart(severityCanvas, {
        type: "doughnut",

        data: {
            labels: severityLabels,

            datasets: [{
                data: severityData,
                backgroundColor: [
                    "#dc2626",
                    "#ea580c",
                    "#eab308",
                    "#16a34a"
                ],
                borderWidth: 2
            }]
        },

        options: {
            responsive: true,
            maintainAspectRatio: false,

            plugins: {
                legend: {
                    position: "bottom"
                }
            }
        }
    });


    // 3. Incident type analysis

    const typeCounts = {};

    incidents.forEach(incident => {

        const type = incident.type || "Other";

        typeCounts[type] = (typeCounts[type] || 0) + 1;

    });

    const typeLabels = Object.keys(typeCounts);
    const typeData = Object.values(typeCounts);

    const typeCanvas =
        document.getElementById("incidentTypeChart");

    if (incidentTypeChartInstance) {
        incidentTypeChartInstance.destroy();
    }

    incidentTypeChartInstance = new Chart(typeCanvas, {
        type: "bar",

        data: {
            labels: typeLabels,

            datasets: [{
                label: "Number of Reports",
                data: typeData,
                backgroundColor: "#2563eb",
                borderRadius: 6
            }]
        },

        options: {
            responsive: true,
            maintainAspectRatio: false,

            plugins: {
                legend: {
                    display: false
                }
            },

            scales: {
                y: {
                    beginAtZero: true,
                    ticks: {
                        precision: 0
                    }
                }
            }
        }
    });


    // 4. District-wise report analysis

    const districtCounts = {};

    incidents.forEach(incident => {

        const district = incident.district;

        districtCounts[district] =
            (districtCounts[district] || 0) + 1;

    });

    const sortedDistricts = Object.entries(districtCounts)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5);

    const districtLabels = sortedDistricts.map(item => item[0]);
    const districtData = sortedDistricts.map(item => item[1]);

    const districtCanvas =
        document.getElementById("districtChart");

    if (districtChartInstance) {
        districtChartInstance.destroy();
    }

    districtChartInstance = new Chart(districtCanvas, {
        type: "bar",

        data: {
            labels: districtLabels,

            datasets: [{
                label: "Community Reports",
                data: districtData,
                backgroundColor: "#0f766e",
                borderRadius: 6
            }]
        },

        options: {
            indexAxis: "y",
            responsive: true,
            maintainAspectRatio: false,

            plugins: {
                legend: {
                    display: false
                }
            },

            scales: {
                x: {
                    beginAtZero: true,
                    ticks: {
                        precision: 0
                    }
                }
            }
        }
    });

}


// 7. DISPLAY INCIDENTS

function displayIncidents() {
    const alertsGrid = document.getElementById("alertsGrid");

    const selectedDistrict =
        document.getElementById("filterDistrict")?.value || "";

    const selectedSeverity =
        document.getElementById("filterSeverity")?.value || "";

    const selectedStatus =
        document.getElementById("filterStatus")?.value || "";

    const selectedSort =
        document.getElementById("sortIncidents")?.value || "newest";

    let filteredIncidents = incidents.filter(incident => {
        const incidentStatus = incident.status || "Reported";

        return (
            (!selectedDistrict || incident.district === selectedDistrict) &&
            (!selectedSeverity || incident.severity === selectedSeverity) &&
            (!selectedStatus || incidentStatus === selectedStatus)
        );
    });

    // Sort incidents
    const severityOrder = {
        Critical: 4,
        High: 3,
        Medium: 2,
        Low: 1
    };

    if (selectedSort === "newest") {
        filteredIncidents.sort((a, b) =>
            new Date(b.createdAt) - new Date(a.createdAt)
        );
    } else if (selectedSort === "oldest") {
        filteredIncidents.sort((a, b) =>
            new Date(a.createdAt) - new Date(b.createdAt)
        );
    } else if (selectedSort === "severity") {
        filteredIncidents.sort((a, b) =>
            (severityOrder[b.severity] || 0) -
            (severityOrder[a.severity] || 0)
        );
    }

    alertsGrid.innerHTML = "";

    if (filteredIncidents.length === 0) {
        alertsGrid.textContent = incidents.length === 0
            ? "No reports submitted yet."
            : "No incidents match the selected filters.";
        return;
    }

    filteredIncidents.forEach(incident => {
        const card = document.createElement("div");

        card.className =
            "alert-card severity-" +
            (incident.severity || "low").toLowerCase();

        const title = document.createElement("h3");
        title.textContent = incident.type + " — " + incident.district;

        const severity = document.createElement("p");
        severity.textContent = "Severity: " + incident.severity;

        const description = document.createElement("p");
        description.textContent = incident.description;

        const status = document.createElement("span");
        status.className = "incident-status " +
            (incident.status || "Reported").toLowerCase().replace(" ", "-");
        status.textContent =
            (incident.status || "Reported").toUpperCase();

        const time = document.createElement("small");
        time.textContent = incident.createdAt
            ? "Reported: " + new Date(
                incident.createdAt.replace(" ", "T") + "Z"
            ).toLocaleString()
            : "Recently reported";

        const detailsButton = document.createElement("button");
detailsButton.className = "view-details-btn";
detailsButton.textContent = "View Details";

detailsButton.addEventListener("click", () => {
    openIncidentDetails(incident.id);
});

card.append(
    title,
    severity,
    description,
    status,
    time,
    detailsButton
);

alertsGrid.appendChild(card);
    });
}


// 8. SUBMIT EMERGENCY REPORT WITH GEMINI AI
const reportForm = document.getElementById("reportForm");

// ======================================
// SUBMIT EMERGENCY REPORT
// SAVE FIRST, THEN RUN AI ANALYSIS
// ======================================

reportForm.addEventListener("submit", async event => {

    event.preventDefault();

    const district = document.getElementById("reportDistrict").value;
    const type = document.getElementById("reportType").value;
    const description = document.getElementById("reportDescription").value;
    const severity = document.getElementById("reportSeverity")?.value || "Medium";
    const language = document.getElementById("languageSelect")?.value || "English";

    if (!district || !type || !description.trim() || !severity) {
        alert("Please complete all required fields.");
        return;
    }

    const submitButton = reportForm.querySelector('button[type="submit"]');

    const aiAnalysis = document.getElementById("aiAnalysis");
    const aiLoading = document.getElementById("aiLoading");
    const aiResult = document.getElementById("aiResult");

    submitButton.disabled = true;
    submitButton.textContent = "Saving report...";

    aiAnalysis.style.display = "block";
    aiLoading.style.display = "none";
    aiResult.textContent = "Saving your emergency report...";

    try {

        // ======================================
        // STEP 1: SAVE REPORT FIRST
        // ======================================

        const formData = new FormData();

        formData.append("district", district);
        formData.append("incident_type", type);
        formData.append("description", description);
        formData.append("severity", severity);

        const imageInput = document.getElementById("reportImage");

        if (imageInput.files.length > 0) {
            formData.append("image", imageInput.files[0]);
        }

let saveResponse = await fetch(
    "https://lifebridge-ai-api-e22a.onrender.com/api/incidents",
    {
        method: "POST",
        body: formData
    }
);

let saved = await saveResponse.json();

// ======================================
// CHECK FOR POSSIBLE DUPLICATE
// ======================================

if (saveResponse.status === 409 && saved.duplicate) {

    const existing = saved.existing_report;

    const continueSubmission = confirm(
        "⚠ POSSIBLE DUPLICATE REPORT DETECTED!\n\n" +
        "A similar emergency has already been reported.\n\n" +
        "Existing Tracking ID: " + existing.tracking_id + "\n" +
        "Similarity: " + existing.similarity + "%\n\n" +
        "Do you still want to submit your report?"
    );

    if (!continueSubmission) {

        aiResult.textContent =
            "Report submission cancelled. No new report was saved.";

        return;
    }

    // User chose to submit anyway
    formData.set("confirm_duplicate", "true");

    saveResponse = await fetch(
        "https://lifebridge-ai-api-e22a.onrender.com/api/incidents",
        {
            method: "POST",
            body: formData
        }
    );

    saved = await saveResponse.json();
}

// Check final response
if (!saveResponse.ok) {
    throw new Error(
        saved.error || "Unable to save emergency report."
    );
}

        // ======================================
        // STEP 2: UPDATE DASHBOARD
        // ======================================

        incidents.push({
            id: saved.incident_id,
            trackingId: saved.tracking_id,
            district,
            type,
            description,
            severity,
            status: "Reported",
            createdAt: new Date().toISOString(),

            imageFilename: saved.image_filename,

            imageUrl: saved.image_filename
                ? `https://lifebridge-ai-api-e22a.onrender.com/api/uploads/${encodeURIComponent(saved.image_filename)}`
                : null
        });

        updateStatistics();
        displayIncidents();
        updateIncidentMap();
        updateAnalytics();

        // Reset form after successful saving
        reportForm.reset();

       alert(
        "Emergency report submitted successfully!\n\n" +
        "Your Tracking ID is: " + saved.tracking_id +
        "\n\nPlease save this ID to check your report status later."
    );  

        document.getElementById("incidents").scrollIntoView({
            behavior: "smooth"
        });

        // ======================================
        // STEP 3: TRY GEMINI AI ANALYSIS
        // ======================================

        aiLoading.style.display = "block";
        aiResult.textContent = "Your report is saved. LIFEBridge AI is analysing it...";

        submitButton.textContent = "Report Saved - Analysing...";

        try {

            const analysisResponse = await fetch(
                "https://lifebridge-ai-api-e22a.onrender.com/api/analyze",
                {
                    method: "POST",

                    headers: {
                        "Content-Type": "application/json"
                    },

                    body: JSON.stringify({
                        description: type + ": " + description,
                        district: district,
                        language: language
                    })
                }
            );

            const analysis = await analysisResponse.json();

            if (!analysisResponse.ok) {
                throw new Error(
                    analysis.error || "AI analysis is currently unavailable."
                );
            }

            aiResult.innerHTML = formatAIText(analysis.analysis);

        } catch (aiError) {

            console.error("Gemini analysis error:", aiError);

            aiResult.textContent =
                "Your emergency report has been saved successfully. " +
                "AI analysis is temporarily unavailable. Please try again later.";

        }

    } catch (error) {

        console.error("Report submission error:", error);

        alert("Report could not be saved: " + error.message);

        aiResult.textContent = error.message;

    } finally {

        aiLoading.style.display = "none";

        submitButton.disabled = false;
        submitButton.textContent = "Submit Emergency Report";

    }

});

// 9. SEVERITY COLOURS

function severityColor(severity) {

    const colors = {
        Critical: "#dc2626",
        High: "#ea580c",
        Medium: "#eab308",
        Low: "#16a34a"
    };

    return colors[severity] || "#2563eb";
}


// 10. GOVERNMENT RESPONSE TRACKER

const responseGrid = document.getElementById("responseGrid");

responseGrid.textContent =
    "No verified government response updates are connected yet. " +
    "Official updates will appear here when a verified source is integrated.";


// 11. INITIAL DASHBOARD

updateStatistics();
displayIncidents();
loadIncidents();
updateIncidentMap();

console.log("LIFEBridge AI dashboard loaded.");
console.log("Districts available:", districts.length);
// Safely format Gemini's plain-text response
function formatAIText(text) {

    const sections = [
        "Incident Type",
        "Suggested Severity",
        "Reason for the Severity",
        "Immediate Safety Instructions",
        "Recommended Next Actions"
    ];

    const headings = [
        "Incident Type",
        "Suggested Severity",
        "Reason for the Severity",
        "Immediate Safety Instructions",
        "Recommended Next Actions"
    ];

    const escaped = text.replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);

    const pattern = /###\s*\d+\.\s*([^\n]+)/g;
    const matches = [...escaped.matchAll(pattern)];

    if (matches.length === 0) {
        return `<div class="ai-result-card">
            <h4>AI Emergency Assessment</h4>
            <p>${escaped.replace(/\n/g, "<br>")}</p>
        </div>`;
    }

    let cards = "";

    matches.forEach((match, index) => {

        const start = match.index + match[0].length;
        const end = matches[index + 1]?.index ?? escaped.length;

        const content = escaped.slice(start, end)
            .replace(/---/g, "")
            .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")
            .replace(/\*(.*?)\*/g, "<em>$1</em>")
            .replace(/\n/g, "<br>");

        const title = headings[index] || match[1];

        cards += `
            <div class="ai-result-card">
                <h4>${title}</h4>
                <p>${content}</p>
            </div>
        `;
    });

    return `<div class="ai-result-content">${cards}</div>`;
}
// ==========================================
// GEMINI AI IMAGE ANALYSIS
// ==========================================

const analyzeImageBtn = document.getElementById("analyzeImageBtn");

analyzeImageBtn.addEventListener("click", async () => {

    const imageInput = document.getElementById("reportImage");
    const image = imageInput.files[0];

    if (!image) {
        alert("Please select an emergency image first.");
        return;
    }

    const district = document.getElementById("reportDistrict").value;
    const description = document.getElementById("reportDescription").value;

    if (!district) {
        alert("Please select a district.");
        return;
    }

    const aiAnalysis = document.getElementById("aiAnalysis");
    const aiLoading = document.getElementById("aiLoading");
    const aiResult = document.getElementById("aiResult");

    const formData = new FormData();

    formData.append("image", image);
    formData.append("district", district);
    formData.append("description", description);
    formData.append("language", document.getElementById("languageSelect").value);

    aiAnalysis.style.display = "block";
    aiLoading.style.display = "block";
    aiResult.textContent = "";

    analyzeImageBtn.disabled = true;
    analyzeImageBtn.textContent = "Analysing image...";

    aiAnalysis.scrollIntoView({ behavior: "smooth" });

    try {

        const response = await fetch(
            "https://lifebridge-ai-api-e22a.onrender.com/api/analyze-image",
            {
                method: "POST",
                body: formData
            }
        );

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.error || "Image analysis failed.");
        }

        aiResult.innerHTML = formatAIText(result.analysis);

    } catch (error) {

        aiResult.textContent = error.message;

    } finally {

        aiLoading.style.display = "none";
        analyzeImageBtn.disabled = false;
        analyzeImageBtn.textContent = "🔍 Analyse Emergency Image with AI";
    }
});
// ======================================
// INCIDENT FILTERS
// ======================================

function populateIncidentFilters() {
    const districtFilter = document.getElementById("filterDistrict");

    if (!districtFilter) return;

    districts.forEach(district => {
        const option = document.createElement("option");
        option.value = district.name;
        option.textContent = district.name;
        districtFilter.appendChild(option);
    });
}

// Listen for filter changes
document.getElementById("filterDistrict")
    ?.addEventListener("change", displayIncidents);

document.getElementById("filterSeverity")
    ?.addEventListener("change", displayIncidents);

document.getElementById("filterStatus")
    ?.addEventListener("change", displayIncidents);

document.getElementById("sortIncidents")
    ?.addEventListener("change", displayIncidents);

// Populate district dropdown
populateIncidentFilters();

// ======================================
// INCIDENT DETAILS MODAL
// ======================================

function openIncidentDetails(incidentId) {

    const incident = incidents.find(
        item => String(item.id) === String(incidentId)
    );

    if (!incident) return;

    const modal = document.getElementById("incidentModal");
    const details = document.getElementById("incidentDetails");

    details.innerHTML = "";

    const fields = [
        ["Incident ID", incident.id],
        ["District", incident.district],
        ["Incident Type", incident.type],
        ["Severity", incident.severity],
        ["Status", incident.status || "Reported"],
        ["Description", incident.description],
        ["Reported At", incident.createdAt
            ? new Date(
                incident.createdAt.replace(" ", "T") + "Z"
              ).toLocaleString()
            : "Not available"]
    ];

    fields.forEach(([label, value]) => {

        const row = document.createElement("div");
        row.className = "incident-detail-row";

        const heading = document.createElement("strong");
        heading.textContent = label;

        const content = document.createElement("p");
        content.textContent = value || "Not available";

        row.append(heading, content);
        details.appendChild(row);

    });
// Display uploaded incident image
if (incident.imageUrl) {

    const imageSection = document.createElement("div");
    imageSection.className = "incident-detail-row";

    const heading = document.createElement("strong");
    heading.textContent = "Uploaded Evidence";

    const image = document.createElement("img");
    image.src = incident.imageUrl;
    image.alt = "Uploaded incident evidence";
    image.className = "incident-evidence-image";

    image.onerror = function () {
        imageSection.textContent =
            "Uploaded image could not be loaded.";
    };

    imageSection.append(heading, image);
    details.appendChild(imageSection);
}

    modal.classList.add("active");
}

function closeIncidentDetails() {
    document.getElementById("incidentModal")
        .classList.remove("active");
}

document.getElementById("closeIncidentModal")
    ?.addEventListener("click", closeIncidentDetails);

document.getElementById("incidentModal")
    ?.addEventListener("click", function(event) {

        if (event.target === this) {
            closeIncidentDetails();
        }

    });

document.addEventListener("keydown", function(event) {

    if (event.key === "Escape") {
        closeIncidentDetails();
    }

});
// ======================================
// TRACK EMERGENCY REPORT
// ======================================

async function trackEmergencyReport() {

    const trackingInput = document.getElementById("trackingIdInput");
    const result = document.getElementById("trackingResult");

    const trackingId = trackingInput.value.trim().toUpperCase();

    if (!trackingId) {
        alert("Please enter your Tracking ID.");
        return;
    }

    result.style.display = "block";
    result.textContent = "Searching for your report...";

    try {

        const response = await fetch(
            `https://lifebridge-ai-api-e22a.onrender.com/api/track/${encodeURIComponent(trackingId)}`
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Report not found.");
        }

        const incident = data.incident;

        result.innerHTML = "";

        const heading = document.createElement("h3");
        heading.textContent = "Report Details";

        result.appendChild(heading);

        const fields = [
            ["Tracking ID", incident.tracking_id],
            ["District", incident.district],
            ["Incident Type", incident.incident_type],
            ["Severity", incident.severity],
            ["Current Status", incident.status],
            ["Reported At", incident.created_at]
        ];

        fields.forEach(([label, value]) => {

            const row = document.createElement("p");

            const strong = document.createElement("strong");
            strong.textContent = label + ": ";

            const span = document.createElement("span");
            span.textContent = value || "Not available";

            row.append(strong, span);
            result.appendChild(row);

        });

    } catch (error) {

        result.textContent = error.message;

    }

}

// Track button click
document.getElementById("trackReportBtn")
    ?.addEventListener("click", trackEmergencyReport);

// Allow Enter key to track
document.getElementById("trackingIdInput")
    ?.addEventListener("keydown", function(event) {

        if (event.key === "Enter") {
            trackEmergencyReport();
        }

    });