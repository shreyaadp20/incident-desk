# Incident Desk

A small full-stack app that helps an on-call engineer cope with alert noise. Monitoring tools send alerts to an API. Repeated alerts are merged into one incident, incidents are routed to the right team, and every action is written to a **tamper-evident history** that can be verified at any time.

Built with the MERN stack for the Frigga Cloud Labs technical assessment. The idea is inspired by the kind of problems incident-management and audit tooling solve in DevOps. It is a learning project and not affiliated with any product.

## The problem

When something breaks, monitoring systems can send hundreds of near-identical alerts. The engineer on duty drowns in noise and may miss the one that matters. Incident Desk turns that stream into a short list of distinct incidents, each with an owner, a status and a trustworthy history.

## Features

- **Alert ingestion**: `POST /api/alerts` accepts an alert (service, severity, message).
- **Deduplication**: alerts with the same service and the same message pattern merge into one incident with a counter. Messages that differ only in numbers or ids (`Latency is 450ms` and `Latency is 910ms`) count as the same problem.
- **Routing by severity**: critical goes to `on-call`, high to `platform-team`, medium to `support-team`, low to `triage-queue`.
- **Severity upgrade**: if a duplicate arrives with a higher severity, the incident is upgraded and re-routed. It is never downgraded.
- **Workflow**: `open` then `acknowledged` then `resolved`, with invalid moves rejected (HTTP 409). A new alert after resolution opens a fresh incident.
- **Escalation**: unacknowledged incidents move up an escalation chain after a severity-based wait (see [Known limitations](#known-limitations)).
- **Tamper-evident history**: each timeline entry stores the SHA-256 hash of the entry before it. Editing any entry breaks the chain, and **Verify history** shows exactly where.
- **Dashboard**: filter by status and severity, open an incident, acknowledge or resolve it, add notes, verify its history. The list refreshes every 5 seconds.
- **Validation and error handling**: input checks on every endpoint, one consistent error shape, correct status codes (400, 404, 409, 413, 500).

## Technologies

| Layer | Tools |
|---|---|
| Database | MongoDB, Mongoose |
| Backend | Node.js, Express.js |
| Frontend | React 18, Vite |
| Testing | Jest, Supertest, mongodb-memory-server, Postman |

## Architecture

```
React dashboard  --HTTP/JSON-->  Express API  --Mongoose-->  MongoDB
 (client/)                        (server/)                  incidents, timelineevents
```

```
server/src
  routes/        URL -> controller mapping
  middleware/    validation, demo-only guard, error handler
  controllers/   thin: read the request, call a service, send the response
  services/      the real logic
    fingerprint.js      normalise a message and hash it (deduplication key)
    routing.js          severity -> team
    hashChain.js        compute and verify the hash chain
    timelineService.js  append entries to an incident's history
    incidentService.js  ingest, list, acknowledge, resolve, stats
    escalation.js       escalation rules and scheduler
  models/        Incident, TimelineEvent
client/src
  api.js         all server calls in one place
  components/    StatusTabs, IncidentList, IncidentDetail
```

Two design decisions worth knowing:

1. **Safe deduplication.** A *partial unique index* allows only one active incident per fingerprint. If two identical alerts arrive at the same instant, one wins the insert and the other merges into it. A test sends 8 simultaneous alerts and expects exactly one incident with a count of 8.
2. **Atomic state changes.** The allowed current status is part of the update query, so two people clicking Acknowledge at once cannot both succeed.

### How the hash chain works

```
entry 1: prevHash = 000...0       hash = SHA256(entry 1 fields + prevHash)
entry 2: prevHash = hash of 1     hash = SHA256(entry 2 fields + prevHash)
entry 3: prevHash = hash of 2     hash = SHA256(entry 3 fields + prevHash)
```

Verification recomputes every hash in order and checks sequence numbers, links and contents. Changing entry 2 changes its hash, so entry 3 no longer points at it and the break is detected, even if the attacker recomputes entry 2's own hash.

## Setup and installation

Requirements: Node.js 18 or newer, and MongoDB (local install or a free MongoDB Atlas cluster).

```bash
git clone <your-repo-url>
cd incident-desk

# backend
cd server
npm install
cp .env.example .env        # edit MONGO_URI if you use Atlas

# frontend (in a second terminal)
cd client
npm install
```

## Running the application

```bash
# terminal 1: API on http://localhost:5000
cd server && npm run dev

# terminal 2: dashboard on http://localhost:5173
cd client && npm run dev
```

Open http://localhost:5173, enter your name at the top, and click **Send test alerts**. Watch repeated alerts merge, open an incident, acknowledge it, then try **Verify history**. Under *Demo tools* you can edit an entry directly in the database and verify again to watch the chain break.

### Running the tests

```bash
cd server
npm test                 # everything
npm run test:unit        # fast logic tests, no database needed
```

Integration tests start a temporary in-memory MongoDB (downloaded automatically on first run), so no setup is needed.

An API collection for manual testing is in `server/postman/` (import it into Postman, then run the collection).

## Testing and debugging summary

- **Unit tests** cover fingerprinting, routing, validation and the hash chain (edited entry, recomputed hash, deleted entry, reordered entries).
- **Integration tests** cover the full API: creating and merging incidents, severity upgrades, the concurrency case, the status workflow and its 409 conflicts, validation and 404/400 responses, pagination, stats and timeline verification.
- **Postman collection** checks the main workflow with assertions on status codes and response bodies.

## Screenshots

> TODO: add 2-3 screenshots or a short GIF here (incident list, incident detail with history, a failed verification).
>
> `![Dashboard](docs/dashboard.png)`

## AI development experience (Code0)

> TODO: write this section yourself after using Code0, in your own words. Be specific and honest.

Suggested structure for each task (3 to 5 of them):

| Task | What I asked Code0 | How it helped | What I checked myself | Outcome |
|---|---|---|---|---|
| e.g. Escalation logic | ... | ... | ... | ... |

## Known limitations

- **Escalation is the part still to be completed**: the rules, constants and scheduler are in `server/src/services/escalation.js`; `runEscalationCheck()` is implemented as a stub. See the spec at the top of that file.
- Alerts are simulated. There is no integration with real monitoring tools.
- There is no authentication. The "your name" field is trusted as the actor.
- The scheduler runs inside the API process, so running several server instances would need a lock.
- The hash chain detects edits, reordering and deletion in the middle. Deleting the **latest** entries cannot be detected without storing the latest hash somewhere separate.
- No rate limiting on the alert endpoint.
- Demo endpoints (`ENABLE_DEMO_TOOLS=true`) must be switched off in any real deployment.
