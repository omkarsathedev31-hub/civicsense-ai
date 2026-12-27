# CivicSense AI

**AI-Powered Civic Problem Detection, Prioritisation and Resolution Management System**

Citizens report potholes, garbage, water leaks, broken streetlights, drainage problems and damaged public property. The system suggests a category, links duplicate reports, estimates the priority, sends the complaint to the right department and lets the citizen confirm the repair.

![Administrator overview](documentation/screenshots/admin-overview.png)

## What it does

| Area | Features |
|---|---|
| Citizens | Text, photo, GPS, map and voice reports in English, Hindi and Marathi; tracking; notifications; confirm or reopen a repair |
| Officers | Department queue, assignment to officers and field workers, repair evidence, SLA deadlines, department analytics |
| Administrators | Users, departments, categories, SLA rules, analytics, audit log |
| AI | Category suggestion, image recognition (CLIP), duplicate grouping, explainable priority, summaries, before/after comparison |
| City view | Anonymous issue map, clusters, heatmap, recurring problem locations |

## Technology

React, Vite, Tailwind CSS, Leaflet, Recharts | Node.js, Express, Prisma, JWT, bcrypt | Python, FastAPI, ONNX Runtime, OpenCV | PostgreSQL | Gemini API (optional)

## Quick start

Full Windows 11 instructions: **[documentation/INSTALLATION.md](documentation/INSTALLATION.md)**

You need Node.js 22, Python 3.11 or newer and PostgreSQL 14 or newer. After creating the database and the `.env` files, run each service in its own terminal:

```bash
cd backend && npm install && npx prisma generate && npm run db:migrate && npm run db:seed && npm run dev
```

```bash
cd ai-service && python -m venv .venv && .venv\Scripts\python -m pip install -r requirements.txt && .venv\Scripts\python scripts\download_model.py && .venv\Scripts\python -m uvicorn app.main:app --port 8000
```

```bash
cd frontend && npm install && npm run dev
```

Open http://localhost:5173.

## Project structure

```
civicsense-ai/
  frontend/        React application
  backend/         REST API, business rules, Prisma schema and migrations
  ai-service/      FastAPI intelligence service
  database/        Database creation script, SQL reference, notes
  documentation/   Report, installation, testing, viva, demo script, slides, diagrams, screenshots
  render.yaml      Settings for hosting on Render
  e2e/             Browser test of the complete system
```

## Honest status of the AI

- **Image recognition is a real pretrained network** (CLIP ViT-B/32) used without extra training. On 300 sample photos in five classes it was right in 255 cases (85.0%). Streetlights and broken infrastructure were **not** measured. Details: [TESTING.md](documentation/TESTING.md#image-model-measurement).
- **Text analysis works without any key** through a multilingual keyword method. This is a labelled fallback, not a trained model. With a Gemini key, Gemini is used and the keyword method becomes the backup.
- **The Gemini connection was tested only with simulated answers**, because no key was available during development.
- AI results are suggestions. People decide about status, category, priority and repairs. The priority score is not an official safety assessment.

## Documents

[Report](documentation/PROJECT_REPORT.md) | [Installation](documentation/INSTALLATION.md) | [API](documentation/API.md) | [Testing](documentation/TESTING.md) | [Live deployment](documentation/LIVE_DEPLOYMENT.md) | [Deployment checklist](documentation/DEPLOYMENT_CHECKLIST.md) | [Viva questions](documentation/VIVA_QUESTIONS.md) | [Demo script](documentation/DEMO_SCRIPT.md)
