# LIFEBridge AI – Uttarakhand Disaster Response

### AI-Powered Disaster Management and Emergency Assistance Platform

## Overview

LIFEBridge AI is an AI-powered disaster response platform designed to help people access emergency assistance and safety information during natural disasters in Uttarakhand.

The platform uses Google's Gemini AI to analyze emergency descriptions and uploaded images, assess potential risks, and provide actionable safety recommendations.

It aims to make emergency information easier to understand and help people take informed action during critical situations.

## Key Features

- **AI Emergency Analysis:** Uses Gemini AI to analyze emergency descriptions.
- **Image-Based Analysis:** Allows users to upload emergency images for AI assessment.
- **Severity Assessment:** Suggests the potential severity of reported incidents.
- **Safety Recommendations:** Provides immediate safety instructions and recommended next actions.
- **Interactive Uttarakhand Map:** Displays district locations using Leaflet and OpenStreetMap.
- **District Information:** Allows users to explore Uttarakhand's districts.
- **Emergency Contacts:** Provides quick access to emergency helpline numbers through clickable call links.
- **Safety Guides:** Offers guidance for floods, landslides, forest fires, and earthquakes.
- **Bilingual AI Analysis:** Supports English and Hindi emergency analysis.

## Technology Stack

| Technology | Purpose |
|---|---|
| Python | Backend programming |
| Flask | Backend framework and API |
| HTML | Webpage structure |
| CSS | Dashboard styling |
| JavaScript | Frontend functionality |
| Google Gemini API | AI-powered emergency analysis |
| Leaflet.js | Interactive maps |
| OpenStreetMap | Map data |
| Python-dotenv | Environment variable management |

## How It Works

1. The user selects a district.
2. The user describes an emergency or uploads an image.
3. The information is sent securely to the Flask backend.
4. Gemini AI analyzes the submitted information.
5. The platform displays a preliminary assessment, suggested severity, safety instructions, and recommended actions.

## Installation and Setup

### 1. Clone the Repository

```bash
git clone https://github.com/keitaop/Uttarakhand-disaster-alert.git
```

### 2. Open the Project

```bash
cd Uttarakhand-disaster-alert
```

### 3. Create a Virtual Environment

```bash
python -m venv venv
```

### 4. Activate the Environment

Windows:

```bash
venv\Scripts\activate
```

### 5. Install Dependencies

```bash
pip install -r requirements.txt
```

### 6. Configure Gemini API Key

Create a `.env` file in the project root directory:

```text
GEMINI_API_KEY=your_api_key_here
```

Never upload your API key to GitHub.

### 7. Run the Application

```bash
python backend/app.py
```

Open the application using:

```text
http://127.0.0.1:5000
```

## Important Disclaimer

- AI-generated assessments are preliminary and must not be treated as verified emergency reports.
- The platform does not directly dispatch emergency services.
- Map markers and community reports may contain demonstration or unverified information.
- Government response updates and live disaster alerts are not currently connected to verified official feeds.
- In an actual emergency, contact the appropriate official emergency services.

## Future Scope

- Integration with verified government disaster alert feeds.
- Real-time weather and disaster monitoring.
- GPS-based location and risk detection.
- Voice-based emergency reporting.
- Verified NGO and shelter information.
- User accounts and saved emergency reports.
- Improved emergency notifications.

## Project Status

Working prototype with Gemini-powered text and image emergency analysis.

## Repository

https://github.com/keitaop/Uttarakhand-disaster-alert