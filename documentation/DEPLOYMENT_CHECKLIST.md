# Deployment checklist

For a free public demonstration, follow [LIVE_DEPLOYMENT.md](LIVE_DEPLOYMENT.md). This list is for a real installation.

## Before

- [ ] Set `NODE_ENV=production` (the demonstration seed then refuses to run)
- [ ] Create new values for `JWT_SECRET`, `AI_SERVICE_TOKEN` and the database password
- [ ] Set `CORS_ORIGIN` to the real address
- [ ] Set `TRUST_PROXY_HOPS=1` if exactly one reverse proxy is in front of the backend
- [ ] Run `npm run db:migrate`, then `npm run db:create-admin`
- [ ] Download the image model on the server and check `/health` of the AI service
- [ ] Run all tests of [TESTING.md](TESTING.md) on the target system

## Network

- [ ] HTTPS for the website (GPS and microphone need it)
- [ ] Serve `frontend/dist` as static files, with `index.html` for unknown paths, and forward `/api` to port 5000
- [ ] Set a Content-Security-Policy for the static files
- [ ] Allow requests of at least 25 MB on `/api/complaints` (four photos of 5 MB)
- [ ] Keep PostgreSQL (5432) and the AI service (8000) closed to the internet
- [ ] Use a tile provider suited to your traffic; the public OpenStreetMap server has a usage policy

## Operation

- [ ] Run backend and AI service as services that restart automatically
- [ ] Run one backend process (see limitation 9), or move the scheduler and rate limits to a shared store
- [ ] Daily backup of PostgreSQL **and** `backend/uploads`; try a restore
- [ ] Watch `/api/health` and "Waiting for analysis" in System settings
- [ ] Decide how long complaints, photos and audit entries are kept
- [ ] Publish a privacy notice; mention Google if Gemini is switched on
- [ ] Measure the image model on local photos before relying on it
- [ ] Legal and accessibility review before public use
