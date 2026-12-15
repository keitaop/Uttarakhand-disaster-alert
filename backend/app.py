import os
import json
import uuid
from difflib import SequenceMatcher
from werkzeug.utils import secure_filename
from flask import send_from_directory
from pathlib import Path

from flask import Flask, jsonify, request, session
from werkzeug.security import generate_password_hash, check_password_hash
from functools import wraps
from flask_cors import CORS
from dotenv import load_dotenv
from google import genai
from google.genai import types
from database import (
    initialize_database,
    save_incident,
    get_connection,
    update_incident_status
)

# Load environment variables from the main project folder
BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")

app = Flask(__name__)

# ======================================
# AUTHENTICATION CONFIGURATION
# ======================================

app.secret_key = os.getenv("FLASK_SECRET_KEY")

if not app.secret_key:
    raise RuntimeError("FLASK_SECRET_KEY is missing from the .env file.")

app.config.update(
    SESSION_COOKIE_HTTPONLY=True,
    SESSION_COOKIE_SAMESITE="Lax",
    SESSION_COOKIE_SECURE=False  # Change to True when using HTTPS
)

# ======================================
# AUTHENTICATION DECORATORS
# ======================================

def login_required(role=None):

    def decorator(function):

        @wraps(function)
        def wrapper(*args, **kwargs):

            if "user_id" not in session:
                return jsonify({
                    "error": "Please log in first."
                }), 401

            if role and session.get("role") != role:
                return jsonify({
                    "error": "You are not authorised to access this resource."
                }), 403

            return function(*args, **kwargs)

        return wrapper

    return decorator


# ======================================
# ADMIN AND REVIEWER LOGIN
# ======================================

@app.route("/api/auth/login", methods=["POST"])
def login():

    data = request.get_json(silent=True) or {}

    username = data.get("username", "").strip()
    password = data.get("password", "")

    if not username or not password:
        return jsonify({
            "error": "Username and password are required."
        }), 400

    connection = get_connection()

    user = connection.execute("""
        SELECT id, username, password_hash, role
        FROM users
        WHERE username = ?
    """, (username,)).fetchone()

    connection.close()

    if not user or not check_password_hash(
        user["password_hash"], password
    ):
        return jsonify({
            "error": "Invalid username or password."
        }), 401

    session.clear()

    session["user_id"] = user["id"]
    session["username"] = user["username"]
    session["role"] = user["role"]

    return jsonify({
        "success": True,
        "username": user["username"],
        "role": user["role"]
    }), 200


# ======================================
# LOGOUT
# ======================================

@app.route("/api/auth/logout", methods=["POST"])
def logout():

    session.clear()

    return jsonify({
        "success": True,
        "message": "Logged out successfully."
    })


# ======================================
# CHECK CURRENT LOGIN
# ======================================

@app.route("/api/auth/me", methods=["GET"])
def current_user():

    if "user_id" not in session:
        return jsonify({
            "logged_in": False
        }), 401

    return jsonify({
        "logged_in": True,
        "user_id": session["user_id"],
        "username": session["username"],
        "role": session["role"]
    })

# ======================================
# INCIDENT IMAGE STORAGE
# ======================================

UPLOAD_FOLDER = os.path.join(
    os.path.dirname(os.path.abspath(__file__)),
    "uploads"
)

os.makedirs(UPLOAD_FOLDER, exist_ok=True)

app.config["UPLOAD_FOLDER"] = UPLOAD_FOLDER
app.config["MAX_CONTENT_LENGTH"] = 8 * 1024 * 1024

ALLOWED_IMAGE_TYPES = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp"
}

initialize_database()
CORS(app, supports_credentials=True)

# Uttarakhand's 13 districts
districts = [
    "Almora",
    "Bageshwar",
    "Chamoli",
    "Champawat",
    "Dehradun",
    "Haridwar",
    "Nainital",
    "Pauri Garhwal",
    "Pithoragarh",
    "Rudraprayag",
    "Tehri Garhwal",
    "Udham Singh Nagar",
    "Uttarkashi"
]


@app.route("/")
def home():
    return jsonify({
        "message": "Uttarakhand Disaster Alert System is running!",
        "status": "Success"
    })


@app.route("/api/districts")
def get_districts():
    return jsonify({
        "total_districts": len(districts),
        "districts": districts
    })


# Gemini AI Emergency Analysis
@app.route("/api/analyze", methods=["POST"])
def analyze_emergency():

    api_key = os.getenv("GEMINI_API_KEY")

    if not api_key:
        return jsonify({
            "error": "Gemini API key is not configured."
        }), 500

    data = request.get_json(silent=True) or {}

    description = data.get("description", "").strip()
    district = data.get("district", "Not specified")
    language = data.get("language", "English")

    if not description:
        return jsonify({
            "error": "Please describe the emergency."
        }), 400

    if len(description) > 3000:
        return jsonify({
            "error": "Description is too long. Maximum 3000 characters."
        }), 400

    prompt = f"""
    Respond entirely in {language}. If the selected language is Hindi, use simple, clear Hindi. If English is selected, use English.
    You are LIFEBridge AI, an emergency assistance assistant
    for Uttarakhand, India.

    Analyse the following community-reported situation.

    District: {district}
    Emergency description: {description}

    Respond in {language}.

    Include these sections:

    1. Incident type
    2. Suggested severity (Critical, High, Medium, or Low)
    3. Reason for the severity
    4. Immediate safety instructions
    5. Recommended next actions

    IMPORTANT SAFETY RULES:
    - Treat this as an unverified report.
    - Do not claim that an incident is officially confirmed.
    - Do not invent emergency phone numbers or authorities.
    - If someone is in immediate danger, advise them to call 112.
    - Never recommend entering floodwater, unstable buildings,
      or dangerous areas.
    - Clearly mention uncertainty where information is missing.
    - Keep instructions simple and practical.
    """

    try:
        client = genai.Client(
            api_key=api_key,
            http_options=types.HttpOptions(
                timeout=90000,
                retry_options=types.HttpRetryOptions(
                    attempts=2,
                    initial_delay=1,
                    max_delay=3
                )
            )
        )

        app.logger.info("Sending emergency analysis request to Gemini...")

        response = client.models.generate_content(
            model="gemini-3.8-flash",
            contents=prompt
        )

        app.logger.info("Gemini emergency analysis completed.")

        if not response.text:
            raise ValueError("Gemini returned an empty response.")

        return jsonify({
            "success": True,
            "analysis": response.text,
            "ai_generated": True,
            "verified": False
        })

    except Exception:
        app.logger.exception("Gemini analysis failed")

        return jsonify({
            "error": "AI analysis is temporarily unavailable. Please try again."
        }), 503

# ==========================================
# GEMINI AI IMAGE ANALYSIS
# ==========================================

@app.route("/api/analyze-image", methods=["POST"])
def analyze_image():

    api_key = os.getenv("GEMINI_API_KEY")

    if not api_key:
        return jsonify({
            "error": "Gemini API key is not configured."
        }), 500

    if "image" not in request.files:
        return jsonify({
            "error": "Please upload an image."
        }), 400

    image = request.files["image"]

    if not image.filename:
        return jsonify({
            "error": "No image selected."
        }), 400

    allowed_types = [
        "image/jpeg",
        "image/png",
        "image/webp"
    ]

    if image.mimetype not in allowed_types:
        return jsonify({
            "error": "Please upload a JPG, PNG, or WEBP image."
        }), 400

    image_bytes = image.read()

    if len(image_bytes) > 8 * 1024 * 1024:
        return jsonify({
            "error": "Image must be smaller than 8 MB."
        }), 400

    if not image_bytes:
        return jsonify({
            "error": "The uploaded image is empty."
        }), 400

    district = request.form.get("district", "Not specified")
    description = request.form.get("description", "")
    language = request.form.get("language", "English")

    prompt = f"""
    Respond entirely in {language}. If the selected language is Hindi, use simple, clear Hindi. If English is selected, use English.
    You are LIFEBridge AI, an emergency assistance assistant
    for Uttarakhand, India.

    Analyse this uploaded emergency photograph.

    District: {district}
    Additional description: {description}

    Include:
    1. Visible incident or hazard type.
    2. Suggested severity: Critical, High, Medium or Low.
    3. Visible evidence supporting your assessment.
    4. Immediate safety instructions.
    5. Recommended next actions.

    SAFETY RULES:
    - Treat the image as an unverified community report.
    - Describe only what is visibly supported by the image.
    - Never claim an incident is officially confirmed.
    - Do not invent locations, emergency contacts or authorities.
    - If someone is in immediate danger, advise calling 112.
    - Clearly mention uncertainty.
    - Do not assume the image shows the current situation.
    """

    try:
        client = genai.Client(
            api_key=api_key,
            http_options=types.HttpOptions(timeout=120000)
        )

        app.logger.info("Image received. Sending request to Gemini...")

        response = client.models.generate_content(
    model="gemini-3.5-flash-lite",
    contents=[
        prompt,
        types.Part.from_bytes(
            data=image_bytes,
            mime_type=image.mimetype
        )
    ],
    config=types.GenerateContentConfig(
        thinking_config=types.ThinkingConfig(
            thinking_level="LOW"
        )
    )
)
        app.logger.info("Gemini image analysis completed.")

        if not response.text:
            raise ValueError("Gemini returned an empty response.")

        return jsonify({
            "success": True,
            "analysis": response.text,
            "ai_generated": True,
            "verified": False
        })

    except Exception as error:
        app.logger.exception("Gemini image analysis failed: %s", error)

        return jsonify({
            "error": "Image analysis is temporarily unavailable."
        }), 503

# ======================================
# DUPLICATE REPORT DETECTION
# ======================================

def check_duplicate_report(district, incident_type, description):

    connection = get_connection()

    recent_reports = connection.execute("""
        SELECT id, district, incident_type, description,
               tracking_id, created_at
        FROM incidents
        WHERE LOWER(TRIM(district)) = LOWER(TRIM(?))
        AND LOWER(TRIM(incident_type)) = LOWER(TRIM(?))
        AND created_at >= datetime('now', '-1 day')
        ORDER BY created_at DESC
    """, (district, incident_type)).fetchall()

    connection.close()

    for report in recent_reports:

        similarity = SequenceMatcher(
            None,
            description.lower().strip(),
            report["description"].lower().strip()
        ).ratio()

        if similarity >= 0.65:

            return {
                "found": True,
                "incident_id": report["id"],
                "tracking_id": report["tracking_id"],
                "similarity": round(similarity * 100)
            }

    return {
        "found": False
    }

@app.route("/api/incidents", methods=["POST"])
def create_incident():

    district = request.form.get("district", "").strip()
    incident_type = request.form.get("incident_type", "").strip()
    description = request.form.get("description", "").strip()
    severity = request.form.get("severity", "Medium").strip()

    if not district or not incident_type or not description:
        return jsonify({
            "error": "District, incident type and description are required."
        }), 400

    if severity not in ["Critical", "High", "Medium", "Low"]:
        return jsonify({
            "error": "Invalid severity level."
        }), 400
    # Check for possible duplicate reports
    duplicate = check_duplicate_report(
        district,
        incident_type,
        description
    )

    confirmed_duplicate = (
        request.form.get("confirm_duplicate", "").lower() == "true"
    )

    if duplicate["found"] and not confirmed_duplicate:

        return jsonify({
            "duplicate": True,
            "message": "A similar emergency report already exists.",
            "existing_report": duplicate
        }), 409

    image_filename = None

    image = request.files.get("image")

    if image and image.filename:

        if image.mimetype not in ALLOWED_IMAGE_TYPES:
            return jsonify({
                "error": "Only JPG, PNG and WEBP images are allowed."
            }), 400

        extension = ALLOWED_IMAGE_TYPES[image.mimetype]

        filename = secure_filename(
            uuid.uuid4().hex + extension
        )

        image_path = os.path.join(UPLOAD_FOLDER, filename)

        image.save(image_path)

        image_filename = filename

    ai_analysis = request.form.get("ai_analysis")

    try:

        incident_id, tracking_id = save_incident(
            district=district,
            incident_type=incident_type,
            description=description,
            severity=severity,
            ai_analysis=ai_analysis,
            latitude=request.form.get("latitude") or None,
            longitude=request.form.get("longitude") or None,
            image_filename=image_filename
        )

    except Exception as error:

        if image_filename:
            image_path = os.path.join(UPLOAD_FOLDER, image_filename)

            if os.path.exists(image_path):
                os.remove(image_path)

        print("Incident saving error:", error)

        return jsonify({
            "error": "Unable to save incident."
        }), 500

    return jsonify({
    "message": "Emergency report saved successfully.",
    "incident_id": incident_id,
    "tracking_id": tracking_id,
    "status": "Reported",
    "image_filename": image_filename
}), 201
# ======================================
# SERVE INCIDENT IMAGES
# ======================================

@app.route("/api/uploads/<filename>")
def get_incident_image(filename):

    return send_from_directory(
        UPLOAD_FOLDER,
        filename
    )

@app.route("/api/incidents", methods=["GET"])
def get_incidents():

    connection = get_connection()

    rows = connection.execute("""
        SELECT *
        FROM incidents
        ORDER BY created_at DESC
    """).fetchall()

    incidents = [dict(row) for row in rows]

    connection.close()

    return jsonify({
        "incidents": incidents
    }), 200
# ======================================
# PUBLIC REPORT TRACKING
# ======================================

@app.route("/api/track/<tracking_id>", methods=["GET"])
def track_incident(tracking_id):

    connection = get_connection()

    incident = connection.execute("""
        SELECT
            tracking_id,
            district,
            incident_type,
            description,
            severity,
            status,
            created_at
        FROM incidents
        WHERE tracking_id = ?
    """, (tracking_id.upper(),)).fetchone()

    connection.close()

    if not incident:
        return jsonify({
            "success": False,
            "error": "No report found with this Tracking ID."
        }), 404

    return jsonify({
        "success": True,
        "incident": dict(incident)
    }), 200

@app.route("/api/incidents/<int:incident_id>/status", methods=["PATCH"])
@login_required()
def change_incident_status(incident_id):

    data = request.get_json(silent=True) or {}
    status = data.get("status", "").strip()
    role = session.get("role")

    if role == "admin":
        allowed_statuses = ["Under Review", "Verified", "Rejected"]

    elif role == "reviewer":
        allowed_statuses = ["Under Review"]

    else:
        return jsonify({
            "error": "Unauthorised access."
        }), 403

    if status not in allowed_statuses:
        return jsonify({
            "error": "Invalid status for your role."
        }), 403

    connection = get_connection()

    incident = connection.execute("""
        SELECT assigned_reviewer_id, status
        FROM incidents
        WHERE id = ?
    """, (incident_id,)).fetchone()

    if not incident:
        connection.close()
        return jsonify({
            "error": "Incident not found."
        }), 404

    if role == "reviewer" and incident["assigned_reviewer_id"] != session["user_id"]:
        connection.close()
        return jsonify({
            "error": "This report is not assigned to you."
        }), 403

    old_status = incident["status"]

    connection.execute("""
        UPDATE incidents
        SET status = ?
        WHERE id = ?
    """, (status, incident_id))

    connection.execute("""
        INSERT INTO review_activity
        (incident_id, user_id, action, notes)
        VALUES (?, ?, ?, ?)
    """, (
        incident_id,
        session["user_id"],
        f"Status changed from {old_status} to {status}",
        f"Action performed by {role}"
    ))

    connection.commit()
    connection.close()

    return jsonify({
        "success": True,
        "message": "Incident status updated successfully.",
        "incident_id": incident_id,
        "status": status
    }), 200
# ======================================
# ADMIN - REVIEWER MANAGEMENT
# ======================================

@app.route("/api/admin/reviewers", methods=["GET"])
@login_required(role="admin")
def get_reviewers():

    connection = get_connection()

    reviewers = connection.execute("""
        SELECT id, username, created_at
        FROM users
        WHERE role = 'reviewer'
        ORDER BY created_at DESC
    """).fetchall()

    connection.close()

    return jsonify({
        "reviewers": [dict(row) for row in reviewers]
    }), 200

@app.route("/api/admin/review-activity/<int:incident_id>", methods=["GET"])
@login_required(role="admin")
def get_review_activity(incident_id):

    connection = get_connection()

    incident = connection.execute("""
        SELECT id FROM incidents WHERE id = ?
    """, (incident_id,)).fetchone()

    if not incident:
        connection.close()
        return jsonify({"error": "Incident not found."}), 404

    activities = connection.execute("""
        SELECT
            review_activity.action,
            review_activity.notes,
            review_activity.created_at,
            users.username
        FROM review_activity
        JOIN users
            ON review_activity.user_id = users.id
        WHERE review_activity.incident_id = ?
        ORDER BY review_activity.created_at DESC
    """, (incident_id,)).fetchall()

    connection.close()

    return jsonify({
        "activity": [dict(row) for row in activities]
    }), 200


@app.route("/api/admin/reviewers", methods=["POST"])
@login_required(role="admin")
def create_reviewer():

    data = request.get_json(silent=True) or {}

    username = data.get("username", "").strip()
    password = data.get("password", "")

    if len(username) < 4 or len(password) < 12:
        return jsonify({
            "error": "Username must contain at least 4 characters and password at least 12 characters."
        }), 400

    connection = get_connection()

    existing_user = connection.execute("""
        SELECT id FROM users WHERE username = ?
    """, (username,)).fetchone()

    if existing_user:
        connection.close()
        return jsonify({
            "error": "This username is already taken."
        }), 409

    password_hash = generate_password_hash(password)

    connection.execute("""
        INSERT INTO users (username, password_hash, role)
        VALUES (?, ?, 'reviewer')
    """, (username, password_hash))

    connection.commit()
    connection.close()

    return jsonify({
        "success": True,
        "message": "Reviewer account created successfully."
    }), 201

# ======================================
# ADMIN - ASSIGN REPORTS TO REVIEWERS
# ======================================

@app.route("/api/admin/assign-report", methods=["POST"])
@login_required(role="admin")
def assign_report():

    data = request.get_json(silent=True) or {}

    incident_id = data.get("incident_id")
    reviewer_id = data.get("reviewer_id")

    if not incident_id or not reviewer_id:
        return jsonify({
            "error": "Incident ID and reviewer ID are required."
        }), 400

    connection = get_connection()

    reviewer = connection.execute("""
        SELECT id FROM users
        WHERE id = ? AND role = 'reviewer'
    """, (reviewer_id,)).fetchone()

    if not reviewer:
        connection.close()
        return jsonify({
            "error": "Reviewer not found."
        }), 404

    incident = connection.execute("""
        SELECT id FROM incidents WHERE id = ?
    """, (incident_id,)).fetchone()

    if not incident:
        connection.close()
        return jsonify({
            "error": "Incident not found."
        }), 404

    connection.execute("""
        UPDATE incidents
        SET assigned_reviewer_id = ?
        WHERE id = ?
    """, (reviewer_id, incident_id))

    connection.commit()
    connection.close()

    return jsonify({
        "success": True,
        "message": "Report assigned successfully."
    }), 200


# ======================================
# REVIEWER - VIEW ASSIGNED REPORTS
# ======================================

@app.route("/api/reviewer/incidents", methods=["GET"])
@login_required(role="reviewer")
def reviewer_incidents():

    connection = get_connection()

    rows = connection.execute("""
        SELECT *
        FROM incidents
        WHERE assigned_reviewer_id = ?
        ORDER BY created_at DESC
    """, (session["user_id"],)).fetchall()

    connection.close()

    return jsonify({
        "incidents": [dict(row) for row in rows]
    }), 200

@app.route("/api/reviewer/incidents/<int:incident_id>/review", methods=["POST"])
@login_required(role="reviewer")
def submit_review(incident_id):
    data = request.get_json(silent=True) or {}
    notes = data.get("notes", "").strip()

    if not notes:
        return jsonify({"error": "Review notes cannot be empty."}), 400

    connection = get_connection()

    incident = connection.execute("""
        SELECT id, assigned_reviewer_id
        FROM incidents
        WHERE id = ?
    """, (incident_id,)).fetchone()

    if not incident:
        connection.close()
        return jsonify({"error": "Incident not found."}), 404

    if incident["assigned_reviewer_id"] != session["user_id"]:
        connection.close()
        return jsonify({"error": "This report is not assigned to you."}), 403

    connection.execute("""
        UPDATE incidents
        SET review_notes = ?,
            reviewed_by = ?,
            reviewed_at = CURRENT_TIMESTAMP
        WHERE id = ?
    """, (notes, session["user_id"], incident_id))

    connection.execute("""
        INSERT INTO review_activity (incident_id, user_id, action, notes)
        VALUES (?, ?, ?, ?)
    """, (incident_id, session["user_id"], "Review Note Added", notes))

    connection.commit()
    connection.close()

    return jsonify({
        "success": True,
        "message": "Review notes saved successfully."
    }), 200

if __name__ == "__main__":
    app.run(debug=True)
