# API reference

Base address: `/api`. Send `Authorization: Bearer <token>` except where the table says "public". Errors have the form `{ "error": { "message": "...", "details": [{ "field": "...", "message": "..." }] } }`.

Lists accept `page` and `limit` (at most 100) and return `{ items, pagination: { page, limit, total, pages } }`.

## Backend

| Method and path | Who | Purpose |
|---|---|---|
| GET `/health` | public | Server and database state |
| GET `/public/categories`, `/public/stats` | public | Active categories; totals for the landing page |
| POST `/public/contact` | public | Store a contact message |
| POST `/auth/register`, `/auth/login` | public | Create a citizen account; get a token |
| GET, PATCH `/auth/me` | all | Own profile and accessibility preferences |
| POST `/auth/change-password` | all | Change the password; older tokens stop working |
| POST `/complaints` | citizen | Submit (multipart: fields and up to 4 `images`) |
| POST `/complaints/analyse` | citizen | AI suggestion; nothing is stored |
| GET `/complaints` | all | Citizens: own. Officers: own department. Administrators: all. Filters: `search`, `status` (or `OPEN`), `priority`, `category`, `departmentId`, `overdue`, `mine`, `sort` |
| GET `/complaints/my` | all | Complaints submitted by the user |
| GET `/complaints/:id` | see above | Full details, history and evidence |
| PATCH `/complaints/:id` | officer, admin | `status`, `priority`, `categoryCode`, `departmentId`, `note` |
| GET `/complaints/:id/recommended-departments` | officer, admin | Departments ranked by category and location, with reasons |
| POST `/complaints/:id/evidence` | officer, admin | Photo with `stage` BEFORE or AFTER |
| POST `/complaints/:id/feedback` | owner | `{ resolved: true }` or `{ resolved: false, comment }` |
| POST `/complaints/:id/reanalyse` | officer, admin | Run the AI analysis again |
| DELETE `/complaints/:id/duplicate-group` | officer, admin | Separate a wrongly linked report |
| GET `/files/complaint-images/:id`, `/files/evidence/:id` | as the complaint | Private photos |
| POST `/assignments` | officer, admin | `complaintId`, `officerId`, `fieldWorkerId`, `note` |
| GET `/assignments/my`, `/assignments/candidates` | officer, admin | Own work; people who can be assigned |
| GET, POST `/field-workers`; PATCH `/field-workers/:id` | officer, admin | Field workers |
| GET `/analytics/overview` | all | Headline numbers, limited to what the user may see |
| GET `/analytics/categories`, `/departments`, `/trends`, `/sla` | officer, admin | Reports |
| GET `/map/issues`, `/map/clusters`, `/map/recurring` | all | Anonymous city map |
| GET `/notifications`; PATCH `/notifications/:id/read`, `/notifications/read-all` | all | Notifications |
| `/admin/users`, `/admin/departments`, `/admin/categories`, `/admin/sla-policies`, `/admin/audit-logs`, `/admin/contact-messages`, `/admin/system` | admin | Administration |

Status codes: 400 invalid input, 401 not logged in, 403 role not allowed, 404 not found **or not visible to this user**, 409 not possible in the current state, 413 file too large, 429 too many requests, 503 AI service not reachable.

## AI service

Only the backend calls it, with the header `X-Service-Token`. Interactive documentation: http://localhost:8000/docs

| Endpoint | Input | Output |
|---|---|---|
| POST `/ai/classify` | form: `description`, `title`, `image` | category, confidence, summary, department, language, severity, safety cues, methods used |
| POST `/ai/analyze-image` | form: `image` | class scores, quality, perceptual hash, embedding |
| POST `/ai/detect-duplicates` | JSON: `report`, `candidates` | matches with the value of each signal |
| POST `/ai/calculate-priority` | JSON | score, priority, points per factor |
| POST `/ai/summarize` | JSON: `title`, `description` | summary, language, translation if Gemini is used |
| POST `/ai/verify-resolution` | form: `before`, `after`, `category` | description of the visual change; never a verdict |
| GET `/health` | | model and Gemini state |
