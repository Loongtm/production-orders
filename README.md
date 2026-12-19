# Foundry | Production order dashboard

A Vue 3 and Express application for a manufacturing manager. Create a batch, move it through production and identify late work from one screen. All sample records are fictional.

## Run locally

Use Node.js 24 with npm. The server uses the built-in node:sqlite module. Run the following from the folder containing package.json.

```sh
npm ci
npm run build
npm start
```

Open **http://127.0.0.1:3000** and click **Open local demo**. The equivalent local credentials are `manager` and `demo`. There is no separate database installation. The first start creates 24 sample orders relative to the current date. The database persists across restarts under `data/orders.db`. For a fresh sample set, stop the server and point DATA_DIR at a new empty directory.

For development, keep the server running and use `npm run dev` in a second terminal. Open the Vite URL printed there. The proxy targets port 3000. Rebuild before reviewing the compiled app.

### A one-minute review

1. Select **Overdue**. Only unfinished batches before today's date appear. Click again to clear.
2. Choose **New order**. Enter Servo Motor Housing, 1250 units and tomorrow's date. Create the order. It appears first with high priority.
3. Select **Start**, then **Complete**. Check the stage totals and reload. Search for Servo to confirm the saved state.
4. Click a stage card to filter. Select **All orders** to remove the stage filter. Search remains independent. Try sorting by due date and paging through the results.

The form supports Tab, Enter and Escape. Buttons have visible focus and textual states. On narrow screens rows become labeled cards. The refresh button retrieves changes made in other sessions.

## Why this matters to the factory

A supervisor can enter a batch once and see the workload, overdue items and urgent jobs update as operators report progress. This reduces time spent reconciling spreadsheets, recounting open jobs and preparing status lists for each shift. These are practical steps toward SuDu AI’s goal of automating 80% of routine operations. To measure the contribution, compare time spent preparing each shift handover and the number of manual corrections before and after a pilot. Managers still decide when production actually starts and finishes.

## Architecture and choices

- Vue single-file components separate the order form, table and page. Pinia owns filters, the current page and requests. A sequence counter discards stale search responses. Vite builds the client. Local Inter fonts and Lucide icons keep the UI independent of a CDN.
- Express serves the compiled client and JSON API on one origin. [HTTP handlers](server/app.js) handle authentication, validation responses and conflicts. [Order logic](server/orders.js) contains the SQL schema, seed data, validation and priority function.
- SQLite keeps the prototype portable. Prepared statements bind input. A conditional UPDATE changes a row only if its current stage matches the required predecessor. Concurrent duplicate starts yield one success and one conflict. This protects the workflow without a read-then-write race.
- One manager role, one plant and whole units are assumed. Dates are calendar dates in Kuala Lumpur. Past due dates are accepted to enter a backlog. Completed jobs never count as overdue. Counts describe the entire plant even when search narrows the table.
- The mock priority score is a transparent heuristic. For open orders, round the sum of max(0, 80 − 8 × days remaining) and min(20, quantity / 50), treating negative days as zero. High starts at 70 and Medium at 40. A 1,250-unit batch due tomorrow scores 92. Completed jobs have no score. This uses no trained model or outside AI service.

## API

Send JSON with Content-Type application/json. POST /api/login accepts username and password and returns a token. Supply `Authorization: Bearer <token>` for order routes.

| Request | Input | Success |
| --- | --- | --- |
| GET /api/orders | Optional q, status, sort (newest or due), page starting at 1 | 200 with orders, counts, day, total, page, pages and limit |
| POST /api/orders | `{"productName":"Rotor","quantity":500,"dueDate":"2027-01-15"}` | 201 with the saved Pending order |
| PATCH /api/orders/1049 | `{"status":"In Progress"}` then `{"status":"Completed"}` | 200 with the updated row |

Search matches a product substring or displayed ID. Status accepts Pending, In Progress, Completed or Overdue. The page size is eight. Names are trimmed to 1–100 characters. Quantities must be integers from 1 to 1,000,000. Dates use YYYY-MM-DD. Errors return an error string with HTTP 400 for invalid input, 401 for failed authentication, 404 for missing records, 409 for conflicting transitions, 413 for oversized requests and 429 for too many failed login attempts.

## Tests

Run `npm test`. The Node test runner checks dates, quantity bounds, names and priority as pure functions. In-memory SQLite tests exercise pagination and filters. A real HTTP server on an ephemeral port tests login, invalid requests, creation, simultaneous updates and completion. Vitest, jsdom and Vue Test Utils check rendering, overdue indicators, button events and terminal state. No developer database is used. Prettier formats source files.

Also exercise the review steps on desktop and a phone-sized viewport. Check keyboard focus, close the dialog with Escape and verify that a signed-out request cannot access orders. The demo recording covers the main desktop flow. No automated load benchmark or full accessibility audit has been performed.

## Hosting and growth

The default loopback server is for evaluation. Set MANAGER_PASSWORD to disable the demo shortcut and replace the sample password. Set HOST to 0.0.0.0 only behind an appropriate HTTPS service, PORT to the assigned port and DATA_DIR to a writable persistent volume. Build with npm ci followed by npm run build and run npm start. Use one instance for this SQLite version. The service seeds an empty database, so disable sample seeding before using real data.

The login uses jsonwebtoken with a process-local signing key and a two-hour token in session storage. Restarting invalidates sessions. Sign-out clears the browser token. Failed logins are throttled with express-rate-limit. Before real deployment, introduce individual accounts, managed secrets, revocable sessions and an audit trail.

For thousands of rows, the server already limits results and indexes stage and date. Deep offsets, substring search and global counts still cost work. Measure query time, then introduce cursor pagination, a search index and cached counts invalidated on writes. Synchronous SQLite can block the Node event loop. Move to PostgreSQL with a connection pool when concurrent writes increase.

To split the system, give an order service sole ownership of the order tables and keep the HTTP contract stable. Store a status event in an outbox in the same transaction as each update. Idempotent reporting and notification workers can process those events independently. Share identity verification and rate limits across API replicas behind a load balancer. Monitor latency, conflict rates and event backlog.

## AI Usage Log

OpenAI ChatGPT and Codex were used extensively, including implementation, testing and documentation. The following entries preserve the user prompts and relevant output. The company brief and private recruitment messages are excluded from this public repository.

### 1. Requirements review

Exact prompt

> 根据Gmail聊天记录 **SuDu AI**的题目在这里

Relevant output

> 开发一个 **Production Order Dashboard（生产订单管理系统）**，属于 ERP 企业资源管理系统的其中一个模块。

The review identified the three order endpoints, Vue 3, Pinia, Express, SQLite, tests and the documentation requirements. It suggested adding authentication, priority scoring, filters and pagination. These formed the implementation checklist.

### 2. Implementation and verification

Exact prompt

> 叫codex 100% 完成 我打算今晚交

Relevant output includes the generated [Vue interface](src/App.vue), [Pinia store](src/store.js), [form](src/OrderForm.vue), [table](src/OrderTable.vue), [API](server/app.js), [database and business rules](server/orders.js), [backend tests](tests/orders.test.js), [component tests](src/OrderTable.test.js) and this README. Codex produced the full implementation and ran the build, tests and browser walkthrough. It corrected a test expectation for descending IDs on equal due dates and adjusted mobile spacing after inspection. It also prepared a captioned demo from the running app. The implementation uses a deterministic priority rule and the built-in Node test runner for backend coverage.

### 3. Publication scope

Exact reply

> 授权公开上传，我自己交给 HR

Relevant output was a public-repository file selection excluding local data, credentials, build artifacts and recruitment correspondence. The applicant handles submission separately.
