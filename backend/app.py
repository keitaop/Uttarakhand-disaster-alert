
import os
from pathlib import Path

from flask import Flask, jsonify, request
from flask_cors import CORS
from dotenv import load_dotenv
from google import genai
from google.genai import types

app = Flask(__name__)
CORS(app)

# Load API key from the main project's .env file
BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")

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
        client = genai.Client(api_key=api_key)

        response = client.models.generate_content(
            model="gemini-3.8-flash",
            contents=prompt
        )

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
        client = genai.Client(api_key=api_key)

        response = client.models.generate_content(
            model="gemini-3.8-flash",
            contents=[
                prompt,
                types.Part.from_bytes(
                    data=image_bytes,
                    mime_type=image.mimetype
                )
            ]
        )

        return jsonify({
            "success": True,
            "analysis": response.text,
            "ai_generated": True,
            "verified": False
        })

    except Exception:
        app.logger.exception("Gemini image analysis failed")

        return jsonify({
            "error": "Image analysis is temporarily unavailable."
        }), 503
if __name__ == "__main__":
    app.run(debug=True)
