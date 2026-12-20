# APIVault

**Organize. Execute. Inspect. Manage.**

APIVault is a full-stack MERN (MongoDB, Express.js, React, Node.js) API collection and testing platform that enables developers to organize API collections, construct and execute HTTP requests safely through an Express proxy, inspect formatted responses, and track request execution history.

> **Assessment Scope Notice:** This application is built as a single-workspace Software Developer Intern assessment MVP and is not a multi-user production deployment.

---

## Problem Statement

Developers regularly work across multiple API endpoints, HTTP methods, headers, query parameters, and JSON payloads. Keeping track of these endpoints across different projects, testing changes quickly, and reviewing past execution results becomes fragmented without a centralized tool. APIVault provides a unified workspace to organize collections, execute HTTP requests with security controls, inspect detailed responses, and maintain a persistent request history in MongoDB.

---

## Key Features

- **Workspace Dashboard:** Live database-driven metrics for total collections, total saved requests, total executed requests, recently accessed collections, and recent API activity.
- **Collection Management:** Create, view, search, edit, and delete collections. Deleting a collection cleanly removes its associated saved requests so no orphaned records remain.
- **API Request Builder:**
  - Supports `GET`, `POST`, `PUT`, `PATCH`, and `DELETE` HTTP methods.
  - Real-time URL validation and automatic final URL preview.
  - Dynamic query parameter and custom header tables with individual enable/disable toggles.
  - Formatted JSON body editor with syntax validation and auto-formatting.
  - Prevents accidental duplicate submissions while requests are in flight.
- **Response Viewer:**
  - Displays status code, status message, latency (`ms`), response size, and response headers.
  - Pretty-printed, syntax-highlighted JSON viewer (`Pretty` / `Raw` toggle) plus plain text support and copy-to-clipboard.
  - Properly surfaces 4xx/5xx upstream responses, timeouts, and network errors.
- **Saved Requests:** Save requests to collections, restore all saved parameters/headers/body into the builder, update existing requests, save copies, filter by HTTP method, and search by name or URL.
- **Request History:** Persists executed requests in MongoDB with method, sanitized URL, status, response time, and timestamp. Supports filtering by method/status/URL, reopening request configurations in the builder, and clearing history. Sensitive authorization credentials are stripped and never stored in history.
- **Security Controls:** SSRF protection on `/api/execute` (HTTP/HTTPS only, blocks localhost, private/loopback/link-local/metadata IPs, DNS resolution and socket-level IP checks, manual redirect validation, request/response size limits, timeouts, Helmet security headers, CORS restrictions, and rate limiting).

---

## Technologies Used

### Frontend
- React.js (v18)
- Vite
- JavaScript (ES Modules)
- Tailwind CSS
- Axios
- React Router (`react-router-dom`)
- Lucide React icons

### Backend
- Node.js & Express.js
- JavaScript (ES Modules)
- Mongoose ODM
- Axios (outbound request execution)
- Helmet, CORS, `express-rate-limit`, `dotenv`

### Database & Testing
- MongoDB Atlas (Mongoose)
- Vitest & Supertest
- `mongodb-memory-server` (for isolated automated integration tests)

---

## Application Architecture

```mermaid
flowchart LR
    UI["React + Vite Client\n(Dashboard, Collections, Builder, History)"]
    API["Express.js REST API\n(Validation, Rate Limit, Error Handling)"]
    SSRF["SSRF-Safe Execution Service\n(URL + DNS + Private IP + Redirect Guard)"]
    DB[("MongoDB Atlas\nCollections, ApiRequests, RequestHistory")]
    EXT["External Target HTTP/HTTPS API"]

    UI -->|"Axios JSON over HTTP"| API
    API -->|"Mongoose ODM"| DB
    API --> SSRF
    SSRF -->|"Validated HTTP/HTTPS"| EXT
```

---

## Project Folder Structure

```text
apivault/
├── .gitignore
├── README.md
├── client/
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   ├── postcss.config.js
│   ├── tailwind.config.js
│   ├── vite.config.js
│   └── src/
│       ├── App.jsx
│       ├── index.css
│       ├── main.jsx
│       ├── components/
│       │   ├── CollectionCard.jsx
│       │   ├── CollectionModal.jsx
│       │   ├── ErrorMessage.jsx
│       │   ├── LoadingSpinner.jsx
│       │   ├── Navbar.jsx
│       │   ├── RequestBuilder.jsx
│       │   ├── RequestHistory.jsx
│       │   ├── ResponseViewer.jsx
│       │   ├── Sidebar.jsx
│       │   └── StatCard.jsx
│       ├── pages/
│       │   ├── BuilderWorkspace.jsx
│       │   ├── CollectionDetails.jsx
│       │   ├── Collections.jsx
│       │   ├── Dashboard.jsx
│       │   └── History.jsx
│       ├── services/
│       │   ├── api.js
│       │   ├── collectionService.js
│       │   ├── historyService.js
│       │   └── requestService.js
│       └── utils/
│           ├── formatters.js
│           └── urlHelpers.js
└── server/
    ├── .env.example
    ├── app.js
    ├── package.json
    ├── server.js
    ├── config/
    │   └── db.js
    ├── controllers/
    │   ├── collectionController.js
    │   ├── dashboardController.js
    │   ├── executionController.js
    │   ├── historyController.js
    │   └── requestController.js
    ├── middleware/
    │   ├── errorMiddleware.js
    │   └── notFoundMiddleware.js
    ├── models/
    │   ├── ApiRequest.js
    │   ├── Collection.js
    │   └── RequestHistory.js
    ├── routes/
    │   ├── collectionRoutes.js
    │   ├── dashboardRoutes.js
    │   ├── executionRoutes.js
    │   ├── historyRoutes.js
    │   └── requestRoutes.js
    ├── services/
    │   └── apiExecutionService.js
    ├── tests/
    │   └── api.test.js
    └── utils/
        └── validators.js
```

---

## Installation Instructions

### Prerequisites
- Node.js v18+ (tested on v22.18.0) and npm
- A MongoDB Atlas cluster connection string (or local MongoDB instance)

### 1. Clone the repository
```bash
git clone https://github.com/Swetha-Varma-K/APIVault.git
cd apivault
```

### 2. Install backend dependencies
```bash
cd server
npm install
```

### 3. Install frontend dependencies
```bash
cd ../client
npm install
```

---

## Environment Variable Configuration

### Backend (`server/.env`)
Create `server/.env` from `server/.env.example`:
```env
MONGO_URI=your_mongodb_connection_string
PORT=5000
CLIENT_URL=http://localhost:5173
```

### Frontend (`client/.env`)
Create `client/.env` from `client/.env.example`:
```env
VITE_API_BASE_URL=http://localhost:5000/api
```

> Never commit `.env` files or database credentials. Both `.env` and `node_modules` are excluded in `.gitignore`.

---

## Running the Application Locally

Start the backend and frontend in separate terminals:

**Terminal 1 – Backend Server:**
```bash
cd server
npm run dev
# Or for production start:
# npm start
```

**Terminal 2 – Frontend Client:**
```bash
cd client
npm run dev
```

Once both are running:
- Frontend UI: `http://localhost:5173`
- Backend API Health Check: `http://localhost:5000/api/health`

---

## API Endpoint Documentation

All responses follow a consistent JSON envelope (`{ success: true, data: ... }` or `{ success: false, message: "..." }`).

### Dashboard
| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/dashboard` | Retrieve real DB counts (`totalCollections`, `totalSavedRequests`, `totalExecutedRequests`), `recentActivity`, and `recentCollections`. |

### Collections
| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/collections?search=` | List all collections with saved request counts and optional name search. |
| `GET` | `/api/collections/:id?search=&method=` | Retrieve a single collection and its saved requests (updates `lastAccessedAt`). |
| `POST` | `/api/collections` | Create a collection (`name` required, `description` optional). Returns `201`. |
| `PUT` | `/api/collections/:id` | Update collection `name` or `description`. |
| `DELETE` | `/api/collections/:id` | Delete a collection and cascade-delete its saved requests. |

### Saved Requests
| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/requests?collectionId=&method=&search=` | List saved requests with optional collection, method, and text filters. |
| `GET` | `/api/requests/:id` | Retrieve a single saved request by ID. |
| `POST` | `/api/requests` | Save a new request to an existing collection. Returns `201`. |
| `PUT` | `/api/requests/:id` | Update an existing saved request. |
| `DELETE` | `/api/requests/:id` | Delete a saved request. |

### API Execution
| Method | Endpoint | Description |
| --- | --- | --- |
| `POST` | `/api/execute` | Validate and execute an external HTTP/HTTPS request (`method`, `url`, `headers`, `queryParams`, `body`) with SSRF protection, timeouts, and response-size limits. Logs a sanitized `RequestHistory` entry. |

### Request History
| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/history?method=&status=&search=&limit=` | List executed request history sorted by most recent timestamp. |
| `DELETE` | `/api/history` | Clear all request history records. |

Request history is stored as independent, global records; it is not linked to a
collection or saved request. Deleting a collection and its saved requests does
not delete history entries.

### Database Consistency Notes

- Collection deletion removes saved requests and then the collection in
  separate database operations; the operation is not transactional, so a
  database failure between writes can leave a partial result.
- Collection access timestamps are best-effort metadata. A timestamp update
  failure is logged and does not change a successful saved-request create or
  update response.
- API execution and history persistence are separate operations. An upstream
  request may succeed even if saving its history record subsequently fails.
- Index changes are deferred until query plans are evaluated with MongoDB
  `explain()` evidence. No transaction or index changes are introduced here.

---


## Screenshots

### Dashboard
![Dashboard](screenshots/dashboard.webp)

### Request Builder
![Request Builder](screenshots/get-request-success.webp)

### POST Request
![POST Request](screenshots/post-request-success.webp)

### Collections
![Collections](screenshots/collections.webp)

### Request History
![Request History](screenshots/request-history.webp)

### SSRF Protection
![SSRF Protection](screenshots/ssrf-protection.webp)


---

## Testing Procedures and Results

### Automated Backend Integration Tests
Run the Vitest + Supertest suite against an in-memory `mongod` instance (`mongodb-memory-server`):
```bash
cd server
npm test
```

**Observed Results (`vitest run`):**
- `tests/api.test.js` — **8 / 8 tests passed** (`878ms` test execution, `4.35s` total duration):
  - Collections CRUD, search, empty-name validation (`400`), missing (`404`) and invalid (`400`) ObjectId handling, and cascade deletion of associated requests.
  - Saved Requests CRUD (`GET`, `POST`, `PUT`, `DELETE`), query/header/body restoration, method filtering, invalid JSON rejection (`400`), unsupported HTTP method rejection (`400`), and nonexistent collection reference rejection (`404`).
  - SSRF security enforcement blocking `localhost`, `127.0.0.1`, `169.254.169.254`, `10.0.0.1`, `192.168.1.1`, `[::1]`, non-HTTP protocols (`ftp://`), invalid URLs, and 302 redirects pointing to `127.0.0.1`.
  - Mocked external execution (`axios.request` & `dns.lookup` spied for `api.example.com`) verifying `GET`, `POST`, `PUT`, `DELETE` (body omitted), `404` & `500` upstream response preservation, non-JSON plain text responses, timeout (`504`) handling, sensitive `Authorization` header redaction in `RequestHistory`, history status filtering, dashboard aggregation, and `DELETE /api/history`.

### Frontend Production Build Verification
```bash
cd client
npm run build
```
**Observed Results:**
- `vite build` completed with exit code `0` (`1669` modules transformed in `4.75s`, producing `dist/index.html`, CSS, and JS bundles).

### Live Server & Client Startup Verification
Verified spawning `node server.js` (connected to a local test MongoDB instance) alongside `vite` dev server:
- `/api/health` returned `200 OK`.
- Live collection creation, saved request creation, `/api/dashboard` counts, live SSRF `400` block, and collection deletion succeeded over HTTP.
- Vite dev server served the React application HTML cleanly.

> > **Manual Verification:** The application was manually exercised
> through the browser using external test APIs. GET, POST, PUT,
> PATCH and DELETE requests, query parameters, custom headers,
> JSON request bodies, request history and persistence were checked.
> Automated backend integration tests use an in-memory MongoDB instance.

---

## Known Limitations

- **Single-Workspace Assessment MVP:** There is no user authentication, login, or multi-tenant workspace isolation. Anyone with access to the local server shares the same workspace.
- **Non-Transactional Multi-Operation Writes:** Collection deletion and API execution/history persistence are separate operations, not atomic transactions. A database failure can leave collection deletion partially applied, or return an error after an upstream request has already succeeded. Collection timestamp updates are best-effort.
- **Index Tuning Deferred:** Existing indexes have not been changed; any additions or removals should be based on measured query plans using MongoDB `explain()`.
- **JSON-Focused Body Editor:** The request builder primarily targets JSON payloads for `POST`, `PUT`, and `PATCH` requests rather than multipart file uploads or GraphQL schemas.
- **Single-Request Execution:** Requests are executed individually rather than as automated collection test runners or pre-request scripting pipelines.
- **SSRF Blocking Intentional Trade-off:** Requests targeting `localhost`, `127.0.0.1`, or private LAN IP addresses are intentionally blocked by the SSRF guard; testing against local APIs on the same host is disallowed by design.

---

## Future Improvements

- Environment variables & reusable workspace presets (e.g., `{{baseUrl}}`).
- Import/Export collections in Postman Collection v2.1 / OpenAPI JSON format.
- Support for `multipart/form-data` and `x-www-form-urlencoded` request bodies.
- Automated collection runner with response assertions and timing charts.
- Optional user authentication and role-based shared team workspaces.

---

## AI-Assisted Development Experience – Code0

### Activity 1: Application Architecture Analysis

**Task:** 
Analyse the APIVault application architecture, repository
structure, data flow and integration boundaries.

**How Code0 Assisted:**
- Identified the React frontend entry points and routing.
- Explained the API service layer and frontend-backend communication.
- Mapped Express routes, controllers and middleware.
- Identified MongoDB models and their relationships.
- Traced the external API execution workflow.

**Independent Verification:**
- Cross-checked the identified file paths against the source code.
- Verified frontend routes and backend endpoint mappings.
- Checked controller and Mongoose model usage.
- Inspected the external API execution service.
- Reviewed the identified redirect URL and IPv6 security limitations.

**Outcome:**
Gained a clearer understanding of the application's architecture,
data flow and integration boundaries. The review also identified
areas that could be improved in the existing implementation.

**Code Changes:** No code changes were made during this activity.

### Activity 2: Security Review and Vulnerability Assessment

**Task:**
Review and improve APIVault's security, focusing on SSRF
protection, sensitive request-history data and redirect handling.

**How Code0 Assisted:**
- Identified six potential security findings.
- Analysed request-body persistence and sensitive-data exposure.
- Identified credential forwarding across cross-origin redirects.
- Proposed recursive JSON redaction and redirect isolation.
- Implemented the approved security fixes.
- Added regression tests for the security changes.

**Independent Verification:**
- Reinspected the modified source files and Git diff.
- Verified recursive redaction of nested objects and arrays.
- Verified malformed and oversized bodies are omitted.
- Confirmed original request bodies remain unchanged for outbound execution.
- Checked same-origin and cross-origin redirect handling.
- Verified existing SSRF destination and socket-level checks remain present.

**Outcome:**
Implemented recursive request-history body sanitization
and cross-origin redirect credential isolation.

Automated testing using Vitest reported 13 passing tests
across one test file.

**Files Modified:**
- server/utils/validators.js
- server/controllers/executionController.js
- server/services/apiExecutionService.js
- server/tests/api.test.js

**Limitations:**
Redaction depends on configured sensitive-key patterns.
The redirect tests use mocked Axios requests and do not
establish real network-level behaviour.

### Activity 3: Backend API Validation and Error Handling Improvements

**Task:**
Review and improve backend API validation and error handling in APIVault.

**How Code0 Assisted:**
- Reviewed request-field validation and identified unintended type coercion.
- Improved strict validation of key/value fields and boolean values.
- Improved JSON body validation for saved requests across HTTP methods.
- Ensured retained request bodies are validated when the HTTP method changes.
- Improved history query validation for status filters and limit parameters.
- Updated CORS rejection handling to return HTTP 403 for disallowed origins.
- Added regression tests for the implemented improvements.

**Independent Verification:**
- Inspected the modified source files and implementation.
- Verified invalid key/value types are rejected instead of coerced.
- Verified malformed saved request bodies are rejected.
- Checked validation when updating the HTTP method without replacing the existing body.
- Verified invalid history filters and partial numeric limits are rejected.
- Confirmed default and maximum history limits are preserved.
- Verified disallowed CORS origins return HTTP 403 with the standard error response.
- Ran the backend test suite using Vitest.

**Outcome:**
Improved backend request validation, history query validation, and CORS error handling.

Automated testing reported 17 passing tests across one test file.

**Files Modified:**
- server/utils/validators.js
- server/controllers/requestController.js
- server/controllers/historyController.js
- server/app.js
- server/tests/api.test.js

**Limitations:**
Two findings involving partial database writes and history persistence failures after successful upstream execution were documented for future improvements. They were not modified as part of this activity.

### Activity 4: Database Architecture, Lifecycle and Data Consistency Improvements

**Task:**
Review and improve APIVault's MongoDB connection lifecycle, database write handling and data consistency documentation.

**How Code0 Assisted:**
- Reviewed MongoDB connection configuration and lifecycle management.
- Implemented MongoDB connection-state logging for connected, disconnected and error events.
- Implemented graceful shutdown handling for SIGINT and SIGTERM.
- Ensured the HTTP server closes before the MongoDB connection is disconnected.
- Improved request creation and update handling by making collection timestamp updates best-effort.
- Added regression tests for database lifecycle management and timestamp-update failures.
- Documented independent global request history and database consistency limitations.

**Independent Verification:**
- Inspected the modified database configuration and server startup files.
- Verified MongoDB connection-state event handling.
- Checked graceful shutdown behavior for SIGINT and SIGTERM.
- Verified that the HTTP server closes before MongoDB disconnection.
- Tested that request creation and updates remain successful when secondary timestamp updates fail.
- Reviewed the updated database documentation.
- Ran the backend test suite using Vitest.

**Outcome:**
Improved database connection lifecycle management and graceful shutdown behavior. Request creation and updates no longer return misleading errors when nonessential collection timestamp updates fail.

Automated testing reported 22 passing tests across 2 test files.

**Files Modified:**
- server/config/db.js
- server/server.js
- server/controllers/requestController.js
- server/tests/api.test.js
- server/tests/serverLifecycle.test.js
- README.md

**Limitations:**
- Request history remains independent of collections and saved requests.
- Historical records remain available after collection deletion.
- Multi-operation database writes are not transactional.
- Execution may succeed at the external API while subsequent history persistence fails.
- Database index optimization is deferred until actual query-plan evidence is available.
- MongoDB transactions were not introduced because replica-set support was not established in the current test environment.

### Activity 5: Backend Testing and Reliability Improvements

**Task:**
Expand APIVault's backend regression test coverage by testing important failure scenarios, edge cases, redirect behavior and database lifecycle handling.

**How Code0 Assisted:**
- Identified missing test coverage across backend controllers, services, validators and lifecycle handling.
- Added tests for history persistence failures after successful upstream execution.
- Added tests for partial collection deletion and history database failures.
- Added regression tests for HTTP redirect behavior and response-size error mapping.
- Added socket-level SSRF protection testing using a local HTTP fixture.
- Added tests for database shutdown failures and missing MongoDB configuration.
- Added validation boundary tests for request fields and URLs.
- Improved MongoDB test cleanup with a dedicated cleanup helper.
- Added assertions for timestamp-update failure logging.

**Independent Verification:**
- Reviewed the added tests and test cleanup implementation.
- Verified database failure scenarios and resulting API responses.
- Checked redirect method and request-body behavior.
- Verified the socket-level DNS lookup rejects a private destination before the local fixture receives a request.
- Checked shutdown failure and missing-configuration handling.
- Verified validation limits at accepted and rejected boundaries.
- Ran the backend test suite using Vitest.

**Outcome:**
Expanded backend regression coverage and improved test cleanup reliability.

Automated testing reported 42 passing tests across 5 test files.

**Files Modified:**
- server/tests/api.test.js
- server/tests/apiExecutionService.test.js
- server/tests/helpers/mongoTestCleanup.js
- server/tests/mongoTestCleanup.test.js
- server/tests/serverLifecycle.test.js
- server/tests/validators.test.js
- README.md

**Limitations:**
- Database partial-write and execution-history persistence behavior remain known limitations; this activity tests and documents their current behavior rather than fixing them.
- Response-size testing verifies mocked Axios error mapping, not actual transport-level response-size enforcement.
- No production database transaction or index changes were introduced.









