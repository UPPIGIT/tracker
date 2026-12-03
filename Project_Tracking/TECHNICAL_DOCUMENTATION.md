# Tech Lead Command Center — Technical Documentation & Portable Setup Guide

This document provides the complete technical architecture, database schema, REST API reference, and step-by-step setup instructions to install and run the **Tech Lead Command Center** (including **MongoDB**) on **any Windows, macOS, or Linux machine**.

---

## 1. Quick Start on Any New Machine

### Prerequisites
1. **Node.js (v18 LTS or v20+ LTS)**: [Download Node.js](https://nodejs.org/)
2. **MongoDB (v6.0+ or v7.0+)**: Local service, Docker container, or MongoDB Atlas URI (see **Section 2** below for 1-command MongoDB installation).

### Automated Setup & Launch

#### On Windows:
1. Copy the `Project_Tracking` folder to the target machine.
2. Double-click **`setup_windows.bat`** (checks Node.js, checks/starts the Windows MongoDB service, creates `backend/.env`, and installs all Backend & Frontend dependencies).
3. Double-click **`start_app.bat`** to start both servers and automatically open **http://localhost:5173** in your browser.
4. Double-click **`stop_app.bat`** anytime to cleanly stop both servers.

#### On macOS / Linux:
```bash
chmod +x setup_unix.sh start_unix.sh
./setup_unix.sh
./start_unix.sh
```
*(Press `Ctrl+C` in the terminal to stop both servers cleanly.)*

---

## 2. How to Setup MongoDB on Any Machine (4 Options)

The application connects to `MONGO_URI` configured in `backend/.env`:
```env
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/tech_lead_hub
```
> **Note — Zero Manual DB Setup Required**: You do **not** need to manually create collections or import seed files. On first startup, the backend (`backend/src/config/seedData.js`) automatically creates the `tech_lead_hub` database and seeds initial dynamic settings, sample stories, and sample deployments if the database is empty.

### Option A: Windows Native Installation (Recommended for Windows Laptops/VMs)
**Method 1 — Using Windows Package Manager (`winget`) in PowerShell (Admin):**
```powershell
winget install MongoDB.Server
winget install MongoDB.Compass.Full
```
*(This installs MongoDB Community Server and automatically registers & starts the `MongoDB` Windows Service on port `27017`).*

**Method 2 — Official MSI Installer:**
1. Download the **MongoDB Community Server MSI** from [mongodb.com/try/download/community](https://www.mongodb.com/try/download/community).
2. Run the installer and keep **"Install MongoDB as a Service"** checked.
3. Verify the service is running in PowerShell or Command Prompt:
   ```powershell
   sc query MongoDB
   net start MongoDB
   ```

### Option B: Docker / Docker Compose (Any OS — Fastest Portable Option)
If Docker Desktop is installed on the machine, run this single command in the project root folder using the included `docker-compose.yml`:
```bash
docker compose up -d
```
This starts a persistent MongoDB 7.0 container on `mongodb://127.0.0.1:27017` with data stored in the `mongodb_data` volume.

### Option C: macOS (via Homebrew)
```bash
brew tap mongodb/brew
brew install mongodb-community@7.0
brew services start mongodb-community@7.0
```

### Option D: Linux (Ubuntu / Debian) / Shared Central MongoDB Server
- **Ubuntu/Debian**:
  ```bash
  sudo apt-get update && sudo apt-get install -y mongodb-org
  sudo systemctl enable --now mongod
  ```
- **Shared Team Server or MongoDB Atlas**:
  If multiple Tech Leads or team members want to share the same central database, simply change `MONGO_URI` in `backend/.env` to point to your shared server IP or Atlas connection string:
  ```env
  MONGO_URI=mongodb://192.168.1.50:27017/tech_lead_hub
  ```

---

## 3. Technology Stack

| Layer | Technology / Library | Version | Purpose |
| :--- | :--- | :--- | :--- |
| **Frontend UI** | **React** (`react`, `react-dom`) | `18.3.1` | Component-based single-page application (SPA) |
| **Build Tool** | **Vite** (`vite`, `@vitejs/plugin-react`) | `5.4.1` | Fast HMR dev server (`:5173`), `/api` proxy, production bundling |
| **Styling** | **Tailwind CSS** (`tailwindcss`, `postcss`, `autoprefixer`) | `3.4.10` | Executive slate-navy responsive UI design system |
| **Icons** | **Lucide React** (`lucide-react`) | `0.427.0` | Clean vector icon set across tabs, tables, cards & modals |
| **CSV Engine** | **PapaParse** (`papaparse`) | `5.4.1` | Client-side CSV parsing & mapping for Projects, Deployments, Links & To-Dos |
| **Backend Runtime** | **Node.js** + **Express.js** (`express`) | `4.19.2` | RESTful JSON API server on port `5000` |
| **Database & ODM** | **MongoDB** (`6.0+` / `7.0+`) + **Mongoose** (`mongoose`) | `8.4.0` | Persistent document storage, schemas, auto-seeding & migrations |
| **Email Dispatch** | **Nodemailer** (`nodemailer`) | `6.9.13` | Direct SMTP HTML report delivery (supports passwordless corporate relays, authenticated SMTP & Ethereal preview fallback) |
| **Middleware & Config** | **CORS** (`cors` `2.8.5`) & **dotenv** (`dotenv` `16.4.5`) | — | Cross-origin API access & environment variable management |
| **Portability & Ops** | **Docker Compose** (`mongo:7.0`), `.bat` & `.sh` scripts | — | 1-click setup, launch & stop on Windows, macOS, and Linux |

---

## 4. Notes Section & Workspace Tools Guide

The **Notes** tab (`frontend/src/pages/NotesPage.jsx`, backed by `backend/src/models/Note.js` and `backend/src/routes/noteRoutes.js`) provides a dedicated, persistent scratchpad and knowledge hub for Tech Leads:

### Key Capabilities in the Notes Section
- **Dynamic Folders**: Organize notes into customizable folders (default: `General`, `Standup Minutes`, `1:1 Notes`, `Architecture`, `Release Notes`, `Retrospective`). Manage folders in **Settings -> Categories, States, Priorities & Lists**; any new folder entered on a note is also auto-synced into `SystemConfig`.
- **Color-Tinted Note Cards**: Visually categorize notes using 6 executive card accents (`Clean White`, `Blue`, `Amber`, `Emerald`, `Purple`, `Rose`).
- **Pinning & Instant Search**: Pin critical notes (e.g., architecture decisions or release checklists) to keep them at the top; filter instantaneously by **Folder**, **Team**, or full-text **Search** across title, content, tags, folder, and team.
- **Tags & Team Association**: Tag notes with comma-separated keywords (e.g., `redis, incident, q4`) and optionally link them to any configured team.
- **1-Click Copy & Markdown (`.md`) Export**:
  - **Copy**: Copies `Title + Content` directly to the clipboard for pasting into Confluence, Slack, Teams, or email.
  - **Download `.md`**: Exports any individual note as a formatted Markdown file (including folder, team, tags, and updated timestamp).
- **Full JSON Backup & Restore**:
  - **Backup JSON**: Exports all notes to a portable `.json` archive.
  - **Import JSON**: Restores notes on any machine via `POST /api/notes/bulk-import`.

> **Companion Workspace Tabs**: Alongside **Notes**, the top navigation also includes **My To-Dos** (`TodosPage.jsx` — quick-add, Active/Due Today/Overdue/Completed focus tabs, CSV export) and **Imp Links** (`ImportantLinksPage.jsx` — pinned quick-launch bar, Cards/Table views, 1-click Copy URL, CSV import/export), all powered by dynamic lists in **Settings**.

---

## 5. System Architecture & Folder Structure

```text
Project_Tracking/
├── .gitignore                        # Excludes node_modules, dist, .env, and OS/log files
├── setup_windows.bat                 # 1-click Windows dependency & environment installer
├── start_app.bat                     # 1-click Windows launcher for Backend (5000) & Frontend (5173)
├── stop_app.bat                      # 1-click Windows stopper for Backend & Frontend servers
├── setup_unix.sh                     # macOS / Linux setup script
├── start_unix.sh                     # macOS / Linux startup script
├── docker-compose.yml                # Portable MongoDB 7.0 container setup
├── sample_sprint_details.csv         # Sample CSV for testing Sprint Story & Ad-hoc import
├── TECHNICAL_DOCUMENTATION.md        # Technical architecture & setup documentation
│
├── backend/                          # Node.js + Express + Mongoose + Nodemailer REST API
│   ├── .env                          # Local environment config (auto-created; ignored by git)
│   ├── .env.example                  # Reference environment template (PORT=5000, MONGO_URI)
│   ├── package.json
│   └── src/
│       ├── server.js                 # Express app entry point & MongoDB connection
│       ├── config/
│       │   └── seedData.js           # Auto-seeding & schema migration on startup
│       ├── models/
│       │   ├── SystemConfig.js       # Dynamic Teams, Members, Contacts, Categories, Folders, States, SMTP
│       │   ├── WorkItem.js           # Sprint Stories & Ad-hoc Requests (+ Lead Comments & Standup History)
│       │   ├── Deployment.js         # Production Deployments & Dynamic Per-CHG Readiness Gates
│       │   ├── Todo.js               # Tech Lead To-Dos & Action Items
│       │   ├── Note.js               # Tech Lead Notes & Meeting Scratchpad
│       │   └── ImportantLink.js      # Quick-Launch URL Bookmarks Hub
│       └── routes/
│           ├── configRoutes.js       # GET / PUT / POST reset for dynamic configuration
│           ├── workItemRoutes.js     # CRUD + Bulk Update + Bulk Delete + Smart CSV Upsert & Metadata Sync
│           ├── deploymentRoutes.js   # CRUD + Bulk CSV Import for Prod Deployments
│           ├── todoRoutes.js         # CRUD + Bulk Delete for My To-Dos
│           ├── noteRoutes.js         # CRUD + JSON Backup Import for Notes
│           ├── linkRoutes.js         # CRUD + CSV Import for Important Links
│           └── emailRoutes.js        # Direct SMTP Dispatch (optional password & test fallback)
│
└── frontend/                         # React 18 + Vite + Tailwind CSS + Lucide + PapaParse
    ├── package.json
    ├── vite.config.js                # Proxies /api requests to http://localhost:5000
    └── src/
        ├── App.jsx                   # Main layout, navigation, DB connection banner & state orchestration
        ├── services/api.js           # REST API client wrapper
        ├── utils/csvHelper.js        # CSV download & sample generator utilities
        ├── components/
        │   ├── CsvImportModal.jsx    # Interactive CSV header mapper & upsert preview
        │   └── EmailReportStudio.jsx # Multi-mode HTML Email Studio + Copy for Teams/Slack & Outlook
        └── pages/
            ├── OverviewDashboardPage.jsx  # Cross-team summary matrix, blockers, deployments, To-Dos & pinned links
            ├── ProjectTrackingPage.jsx    # Table/Kanban Board views, Bulk Sprint Actions, Inline Editing, Standup Mode
            ├── DeploymentTrackingPage.jsx # Separate Prod Deployment Hub, Dynamic Per-CHG Readiness Gates
            ├── TodosPage.jsx              # Personal To-Dos, Quick-Add, Due/Overdue Focus Tabs & CSV Export
            ├── NotesPage.jsx              # Dynamic Folders, Color Cards, Tags, Copy, .md Download & JSON Backup
            ├── ImportantLinksPage.jsx     # Pinned Quick-Launch Bar, Cards/Table Toggle, Copy URL & CSV Import/Export
            └── SettingsConfigPage.jsx     # Dynamic Teams/Directory, Priorities/Work Types/Envs/States & SMTP Test Email
```

---

## 6. Database Schema Design (MongoDB Collections)

### 6.1 `systemconfigs` Collection (`SystemConfig.js`)
Stores 100% of dropdowns, teams, people directory, and email configurations dynamically (keyed by `configKey: "GLOBAL_CONFIG"`):
- `organizationName`: String
- `teams[]`: `[{ name, code, lead, color, members: [{ name, role, email }], emailRecipients: { to, cc } }]`
- `contacts[]`: `[{ name, email, role, defaultType: "To" | "CC" }]` (Global Stakeholder & Leadership Address Book)
- `categories[]`: `[{ name, color }]` (Default: `Dev`, `QA`, `BA`, `Others` — customizable)
- `workTypes[]`: `[{ name, color }]` (`Sprint Story`, `Ad-hoc Request`, `Production Bug`, etc.)
- `states[]`: `[{ name, category, color }]` (`New`, `BA Analysis`, `In Dev`, `In QA`, `UAT`, `Blocked`, `Done`)
- `priorities[]`: `[{ name, level, color }]`
- `releases[]` & `sprints[]`: Array of strings (auto-updated when new values appear in imported CSVs)
- `deploymentEnvironments[]`, `deploymentStatuses[]`
- `deploymentChecklistItems[]`: `[{ key, label }]` (Master list of Prod Readiness Gates maintained in Settings)
- `todoCategories[]`, `noteFolders[]`, `linkCategories[]`: Dynamic lists for My To-Dos, Notes, and Imp Links
- `emailConfig`: `{ smtpHost, smtpPort, smtpSecure, smtpUser, smtpPass (optional), fromName, fromEmail, defaultTo, defaultCc, subjectTemplate, headerTitle, headerAccentColor, introNote, footerSignature }`

### 6.2 `workitems` Collection (`WorkItem.js`)
Tracks daily Sprint Stories and Ad-hoc requests:
- `externalId`: Story/Ticket ID (`ST-1041`, `ADHOC-209`)
- `title`: Story summary
- `workType`: `Sprint Story` | `Ad-hoc Request` | custom
- `category`: `Dev` | `QA` | `BA` | `Others` | custom
- `owners`: `[String]` (Supports 1 or multiple owners assigned to the task)
- `team`, `release`, `sprint`, `state`, `priority`, `eta`
- `isBlocked`: Boolean + `blockerReason`: String
- `dailyNotes`: Latest standup note
- `leadComments`: Tech Lead's review remarks / follow-up comments (optional in emails)
- `historyLogs[]`: `[{ date, note, updatedBy }]` (Automatically records dated standup history whenever `dailyNotes` is updated)

### 6.3 `deployments` Collection (`Deployment.js`)
Maintained separately for Production and Pre-Prod deployments:
- `deploymentId`, `releaseVersion`, `changeTicketId` (`CHG...`), `title`
- `team`, `environment` (`PROD`, `PRE-PROD / STAGE`, `UAT`), `status`
- `scheduledDate` (`YYYY-MM-DD`), `deploymentWindow` (`22:00 - 23:30 IST`)
- `servicesImpacted[]`: Array of microservice names
- `linkedItemIds[]`: Array of linked story/ad-hoc IDs
- `owners`: `{ devLead, qaLead, baOwner, releaseManager }`
- `requiredChecklistKeys[]`: Subset of master readiness checklist keys required for this specific `CHG`
- `checklist`: Map of `gateKey -> Boolean` (`true` = Done, `false` = Pending)
- `releaseNotes`, `risksAndDependencies`, `rollbackPlanDetails`

### 6.4 `todos`, `notes`, and `importantlinks` Collections
- **`todos` (`Todo.js`)**: `title`, `details`, `status` (`Pending` | `In Progress` | `Done`), `priority`, `category`, `dueDate`, `team`, `linkedRef`, `isPinned`
- **`notes` (`Note.js`)**: `title`, `content`, `folder`, `team`, `tags[]`, `color`, `isPinned`
- **`importantlinks` (`ImportantLink.js`)**: `title`, `url`, `description`, `category`, `environment`, `team`, `tags[]`, `isPinned`

---

## 7. REST API Reference (`http://localhost:5000/api`)

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Returns API health status and MongoDB connection state (`connected`/`disconnected`). |
| `GET` | `/api/config` | Fetches the dynamic `GLOBAL_CONFIG` document (auto-seeds if empty). |
| `PUT` | `/api/config` | Updates dynamic Teams, People Emails, Categories, States, Checklists, or SMTP settings. |
| `POST` | `/api/config/reset-defaults` | Resets `GLOBAL_CONFIG` to factory defaults. |
| `GET` | `/api/work-items` | Lists work items with optional query filters (`team`, `category`, `sprint`, `release`, `state`, `search`). |
| `POST` | `/api/work-items` | Creates a new Sprint Story or Ad-hoc item and auto-syncs any new metadata into `SystemConfig`. |
| `PUT` | `/api/work-items/:id` | Updates a work item and appends to `historyLogs` if `dailyNotes` changed. |
| `DELETE` | `/api/work-items/:id` | Deletes a single work item. |
| `POST` | `/api/work-items/bulk-update` | Bulk updates `sprint`, `release`, `state`, or `category` across selected work items (`{ ids: [...], updates: {...} }`) and auto-syncs new Sprint/Release values. |
| `POST` | `/api/work-items/bulk-delete` | Deletes multiple selected work items (`{ ids: [...] }`). |
| `POST` | `/api/work-items/bulk-import` | Smart CSV Upsert (`mode: "upsert" | "insert"`): updates existing story IDs while preserving daily notes, inserts new IDs, and registers new Sprints/Releases/Teams/Categories. |
| `GET` | `/api/deployments` | Lists all scheduled deployments sorted by `scheduledDate`. |
| `POST` | `/api/deployments` | Schedules a new deployment with custom `requiredChecklistKeys`. |
| `PUT` | `/api/deployments/:id` | Updates deployment details, status, or readiness checklist gates. |
| `DELETE` | `/api/deployments/:id` | Deletes a deployment record. |
| `POST` | `/api/deployments/bulk-import` | Imports/upserts deployments from CSV. |
| `GET/POST/PUT/DELETE` | `/api/todos` (+ `/bulk-delete`) | Full CRUD + clear completed for My To-Dos (auto-syncs new To-Do categories). |
| `GET/POST/PUT/DELETE` | `/api/notes` (+ `/bulk-import`) | Full CRUD + JSON restore for Notes (auto-syncs new Note folders). |
| `GET/POST/PUT/DELETE` | `/api/links` (+ `/bulk-import`) | Full CRUD + CSV upsert for Important Links (auto-syncs new Link categories). |
| `POST` | `/api/email/send` | Sends HTML email to `to` and `cc` via configured SMTP server (supports passwordless internal corporate SMTP relays, authenticated SMTP, or automatic Ethereal test preview fallback). |

---

## 8. Backup, Migration & Moving Data Between Machines

1. **Settings & Directory Backup (UI)**:
   - Go to **Settings** -> Click **"Backup Config (.JSON)"** to download all your custom Teams, Member Emails, Global Contacts, Categories, Priorities, Work Types, States, Deployment Environments/Statuses, Readiness Gates, and SMTP config.
   - On any new machine, click **"Restore Config"** and select that `.JSON` file.
2. **Work Items, Deployments & Workspace Backup (CSV / JSON)**:
   - In **Projects**, click **"Export CSV"** to download all stories, owners, categories, notes, and lead comments. On a new machine, click **"Import CSV"** to restore them.
   - In **Deployments**, click **"Export CSV"** to download all deployments, and **"Import CSV"** on the new machine.
   - In **My To-Dos**, **Notes**, and **Imp Links**, use the built-in **Export CSV / Backup JSON** and **Import** buttons.
3. **Full MongoDB Database Dump / Restore (Optional CLI)**:
   ```bash
   mongodump --uri="mongodb://127.0.0.1:27017/tech_lead_hub" --out=./db_backup
   mongorestore --uri="mongodb://127.0.0.1:27017/tech_lead_hub" ./db_backup/tech_lead_hub
   ```
