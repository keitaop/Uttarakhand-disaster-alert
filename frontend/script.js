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


// 5. ADD SEVERITY FIELD TO REPORT FORM

const reportForm = document.getElementById("reportForm");

const severityLabel = document.createElement("label");
severityLabel.textContent = "Problem severity";

const severitySelect = document.createElement("select");
severitySelect.id = "reportSeverity";
severitySelect.required = true;

severitySelect.innerHTML = `
    <option value="">Select severity</option>
    <option value="Critical">Critical - Immediate danger</option>
    <option value="High">High - Serious risk</option>
    <option value="Medium">Medium - Needs attention</option>
    <option value="Low">Low - Monitor situation</option>
`;

const descriptionField = document.getElementById("reportDescription");

reportForm.insertBefore(severityLabel, descriptionField);
reportForm.insertBefore(severitySelect, descriptionField);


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


// 7. DISPLAY INCIDENTS

function displayIncidents() {

    const alertsGrid = document.getElementById("alertsGrid");
    alertsGrid.innerHTML = "";

    if (incidents.length === 0) {
        alertsGrid.textContent =
            "No reports submitted yet. No verified live incident feed is connected.";
        return;
    }

    incidents.forEach(incident => {

        const card = document.createElement("div");
        card.className = "alert-card";

        const title = document.createElement("h3");
        title.textContent = incident.type + " — " + incident.district;

        const severity = document.createElement("p");
        severity.textContent = "Severity: " + incident.severity;

        const description = document.createElement("p");
        description.textContent = incident.description;

        const status = document.createElement("small");
        status.textContent = "UNVERIFIED COMMUNITY REPORT · Demonstration only";

        card.append(title, severity, description, status);
        alertsGrid.appendChild(card);
    });
}


// 8. SUBMIT EMERGENCY REPORT WITH GEMINI AI

reportForm.addEventListener("submit", async event => {

    event.preventDefault();

    const district = document.getElementById("reportDistrict").value;
    const type = document.getElementById("reportType").value;
    const description = document.getElementById("reportDescription").value;
    const severity = document.getElementById("reportSeverity").value;

    if (!district || !type || !description.trim() || !severity) {
        alert("Please complete all required fields.");
        return;
    }

    const aiAnalysis = document.getElementById("aiAnalysis");
    const aiLoading = document.getElementById("aiLoading");
    const aiResult = document.getElementById("aiResult");

    aiAnalysis.style.display = "block";
    aiLoading.style.display = "block";
    aiResult.textContent = "";

    aiAnalysis.scrollIntoView({ behavior: "smooth" });

    try {

        const response = await fetch("http://127.0.0.1:5000/api/analyze", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                description: type + ": " + description,
                district: district,
                language: document.getElementById("languageSelect").value
            })
        });

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.error || "AI analysis failed.");
        }

        aiResult.innerHTML = formatAIText(result.analysis);

        const report = {
            district,
            type,
            description,
            severity
        };

        incidents.push(report);

        updateStatistics();
        displayIncidents();

        const marker = districtMarkers[district];

        if (marker) {
            marker.setStyle({
                color: severityColor(severity),
                fillColor: severityColor(severity)
            });

            marker.bindPopup(`
                <strong>${district}</strong><br>
                ${type}<br>
                User-reported severity: ${severity}<br>
                <b>Unverified community report</b>
            `);
        }

        reportForm.reset();

        document.getElementById("incidents").scrollIntoView({
            behavior: "smooth"
        });

    } catch (error) {

        aiResult.textContent =
            "Unable to analyse this report: " + error.message;

    } finally {

        aiLoading.style.display = "none";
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
            "http://127.0.0.1:5000/api/analyze-image",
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