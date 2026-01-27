# Mission Control - Technical Architecture

AI-powered task management system with real-time agent chat, voice mode, and project tracking.

## System Overview

```
                         Mission Control Architecture
                         ============================

    +---------------------+              +---------------------+
    |   React Frontend    |              |   Express Backend   |
    |   (Vite + ShadcnUI) |<----HTTP---->|   (TypeScript)      |
    +---------------------+              +---------------------+
            |                                     |
            | - REST API (/api/*)                 |
            | - WebSocket (/ws/chat)              |
            v                                     v
    +---------------------+              +---------------------+
    |   Zustand Stores    |              |   SQLite Database   |
    |   (Auth, State)     |              |   (better-sqlite3)  |
    +---------------------+              +---------------------+
            |                                     |
            | WebSocket Proxy                     |
            v                                     v
    +---------------------+              +---------------------+
    |   Molty Gateway     |<------------>|   Local TTS/STT     |
    |   (Agent Chat)      |              |   (Whisper/Coqui)   |
    +---------------------+              +---------------------+
```

| Component | Location | Technology | Purpose |
|-----------|----------|------------|---------|
| Backend | `server/` | Express 4.x + TypeScript | REST API, WebSocket proxy, DB access |
| Frontend | `src/` | React 19 + Vite 5 + ShadcnUI | Task management, chat, kanban |
| Database | `data/` | SQLite (better-sqlite3) | Persistent storage |
| Tests | `tests/` | Vitest + Testing Library | Unit, integration, component tests |

---

## Directory Structure

```
mission-control/
├── server/                    # Backend (Express + TypeScript)
│   ├── index.ts               # Entry point, Express app setup
│   ├── db/                    # Database (SQLite + migrations)
│   │   ├── index.ts           # Database initialization
│   │   └── schema.ts          # Table definitions
│   ├── middleware/            # Express middleware
│   │   └── auth.ts            # JWT authentication
│   ├── routes/                # API route handlers (18 files)
│   │   ├── auth.ts            # Login, register, JWT
│   │   ├── projects.ts        # Project CRUD
│   │   ├── phases.ts          # Project phases
│   │   ├── tasks.ts           # Task management
│   │   ├── subtasks.ts        # Subtask management
│   │   ├── labels.ts          # Task labels
│   │   ├── dependencies.ts    # Task dependencies
│   │   ├── knowledge.ts       # Knowledge base
│   │   ├── references.ts      # File references
│   │   ├── activity.ts        # Activity log
│   │   ├── chat.ts            # Chat history API
│   │   ├── tts.ts             # Text-to-speech (Coqui)
│   │   ├── stt.ts             # Speech-to-text (Whisper)
│   │   ├── agent.ts           # Agent status
│   │   ├── claude.ts          # Claude API proxy
│   │   ├── voicePersonalities.ts # TTS voices
│   │   ├── emma.ts            # Emma AI integration
│   │   └── orchestration.ts   # Sub-agent orchestration
│   ├── utils/                 # Utilities
│   │   └── jwt.ts             # JWT sign/verify
│   └── ws/                    # WebSocket
│       └── chatProxy.ts       # Gateway proxy for agent chat
├── src/                       # Frontend (React + Vite)
│   ├── App.tsx                # Root component, routing
│   ├── main.tsx               # Entry point
│   ├── index.css              # Global styles (Tailwind)
│   ├── components/            # React components (31 files)
│   │   ├── ui/                # ShadcnUI primitives (13 files)
│   │   ├── chat/              # Chat components (8 files)
│   │   ├── tasks/             # Task components (4 files)
│   │   ├── dashboard/         # Dashboard widgets (1 file)
│   │   ├── agent/             # Agent status (1 file)
│   │   ├── phases/            # Phase management (1 file)
│   │   └── layout/            # Layout components (3 files)
│   ├── pages/                 # Page components (13 files)
│   ├── hooks/                 # Custom hooks (4 files)
│   ├── stores/                # Zustand stores (1 file)
│   ├── lib/                   # Utilities (3 files)
│   └── types/                 # TypeScript definitions (1 file)
├── tests/                     # Test suite (36 files)
│   ├── setup.ts               # Test configuration
│   ├── integration/           # API integration tests (13 files)
│   ├── unit/                  # Unit tests (13 files)
│   ├── components/            # Component tests (2 files)
│   ├── hooks/                 # Hook tests (1 file)
│   └── e2e/                   # End-to-end tests (6 files + 1 playwright)
├── data/                      # SQLite database files
├── certs/                     # SSL certificates (gitignored)
├── vite.config.ts             # Vite configuration
├── vitest.config.ts           # Test configuration
└── package.json               # Dependencies
```

---

## Backend Architecture

### API Routes

#### Authentication (`/api/auth`)

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/login` | ❌ | Authenticate user, returns JWT |
| GET | `/me` | ✅ | Get current user info |
| POST | `/change-password` | ✅ | Update password |

#### Projects (`/api/projects`)

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/` | ✅ | List all projects with task counts & progress |
| GET | `/:id` | ✅ | Get project with its tasks |
| POST | `/` | ✅ | Create project (name, description, goal, idea, codebasePath, contextFiles) |
| PUT | `/:id` | ✅ | Update project |
| DELETE | `/:id` | ✅ | Delete project (cascades to tasks, phases, knowledge) |

#### Phases (`/api/phases`)

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/project/:projectId` | ✅ | List phases for a project with task counts |
| GET | `/:id` | ✅ | Get phase with its tasks |
| POST | `/` | ✅ | Create phase (projectId, name, description, goal, idea) |
| PUT | `/reorder` | ✅ | Reorder phases (phaseIds array) |
| PUT | `/:id` | ✅ | Update phase |
| DELETE | `/:id` | ✅ | Delete phase (tasks become unphased) |

#### Tasks (`/api/tasks`)

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/` | ✅ | List tasks with filters (status, priority, projectId, phaseId, assignee) |
| GET | `/:id` | ✅ | Get task with notes |
| POST | `/` | ✅ | Create task (title, description, workingNotes, status, priority, etc.) |
| PUT | `/reorder` | ✅ | Reorder tasks (taskIds array) |
| PUT | `/:id` | ✅ | Update task |
| DELETE | `/:id` | ✅ | Delete task (cascades to notes, subtasks, references, dependencies) |
| POST | `/:id/notes` | ✅ | Add note to task |

**Task Status Values:** `backlog`, `todo`, `in-progress`, `in-review`, `blocked`, `completed`
**Priority Values:** `low`, `medium`, `high`, `urgent`
**Assignee Values:** `emma`, `human`, `sub-agent`

#### Subtasks (`/api/subtasks`)

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/task/:taskId` | ✅ | Get subtasks for a task |
| POST | `/` | ✅ | Create subtask (taskId, title) |
| PUT | `/:id` | ✅ | Update subtask |
| POST | `/:id/toggle` | ✅ | Toggle completion |
| DELETE | `/:id` | ✅ | Delete subtask |
| POST | `/task/:taskId/reorder` | ✅ | Reorder subtasks |

#### Labels/Tags (`/api/labels`)

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/` | ✅ | List all labels |
| POST | `/` | ✅ | Create label (name, color) |
| PUT | `/:id` | ✅ | Update label |
| DELETE | `/:id` | ✅ | Delete label (removes from all tasks) |
| GET | `/task/:taskId` | ✅ | Get labels for a task |
| POST | `/task/:taskId` | ✅ | Add label to task |
| DELETE | `/task/:taskId/:labelId` | ✅ | Remove label from task |
| PUT | `/task/:taskId` | ✅ | Set all labels for task (replace) |

#### Dependencies (`/api/dependencies`)

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/task/:taskId` | ✅ | Get task dependencies (blockedBy, blocking) |
| POST | `/` | ✅ | Add dependency (taskId, dependsOnTaskId) - validates no cycles |
| DELETE | `/:id` | ✅ | Remove dependency |
| GET | `/ready` | ✅ | Get tasks with no incomplete blockers |
| GET | `/blocked` | ✅ | Get tasks with incomplete blockers |

#### Knowledge Base (`/api/knowledge`)

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/` | ✅ | List entries (filter: projectId, category, search) |
| GET | `/:id` | ✅ | Get single entry |
| POST | `/` | ✅ | Create entry (title, content, category, tags, projectId) |
| PUT | `/:id` | ✅ | Update entry |
| DELETE | `/:id` | ✅ | Delete entry |
| GET | `/meta/categories` | ✅ | Get used categories |
| GET | `/meta/category-options` | ✅ | Get predefined category options |

**Categories:** `architecture`, `decisions`, `how-to`, `reference`, `troubleshooting`, `best-practices`, `general`

#### Task References (`/api/references`)

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/task/:taskId` | ✅ | Get file references for task |
| POST | `/` | ✅ | Add reference (taskId, filePath, description) |
| PUT | `/:id` | ✅ | Update reference |
| DELETE | `/:id` | ✅ | Delete reference |
| GET | `/task/:taskId/context` | ✅ | **Load full context** - reads project contextFiles + task references |
| GET | `/suggestions/:projectId` | ✅ | Suggest common reference files |

#### Activity Log (`/api/activity`)

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/` | ✅ | Get activity log (limit, entityType, entityId filters) |

#### Agent Status (`/api/agent`)

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/status` | Optional | Get agent status (status, statusMessage, currentTask) |
| PUT | `/status` | ✅ | Update agent status |
| GET | `/tasks` | Optional | Get tasks assigned to agent (grouped by status) |

#### Chat Messages (`/api/chat`)

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/sessions` | ✅ | List all chat sessions |
| GET | `/sessions/:sessionId/messages` | ✅ | Get messages for session |
| POST | `/sessions/:sessionId/messages` | ✅ | Create message |
| POST | `/sessions/:sessionId/messages/batch` | ✅ | Batch create messages |
| DELETE | `/sessions/:sessionId/messages` | ✅ | Delete session messages |

#### Text-to-Speech (`/api/tts`)

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/status` | ✅ | Check TTS availability (Coqui XTTS) |
| POST | `/convert` | ✅ | Convert text to speech, returns base64 audio |
| POST | `/speak` | ✅ | Convert text, stream WAV directly |

#### Speech-to-Text (`/api/stt`)

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/status` | ✅ | Check STT availability (Whisper) |
| POST | `/transcribe` | ✅ | Transcribe audio (base64) to text |

#### Health Check

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/api/health` | ❌ | Returns `{ status: 'ok', timestamp }` |

---

### WebSocket Chat Proxy (`/ws/chat`)

The WebSocket server acts as an authenticated proxy between the browser and the Molty Gateway.

```
+-------------------------------------------------------------------+
|                    WEBSOCKET CHAT PROXY                           |
+-------------------------------------------------------------------+
|                                                                   |
|   Browser <--WS--> Mission Control <--WS--> Molty Gateway         |
|            (auth)    (chatProxy.ts)          (molty daemon)       |
|                                                                   |
|   Connection Flow:                                                |
|   1. Client connects with JWT in query param (?token=xxx)         |
|   2. Server validates JWT, rejects unauthorized with 401          |
|   3. Server sends { type: 'welcome', clientId, user }             |
|   4. Client sends { type: 'connect' } to initiate Gateway         |
|   5. Server connects to Gateway at ws://127.0.0.1:18789           |
|   6. Server handles Gateway challenge, sends connect request      |
|   7. On 'hello-ok', server sends { type: 'connected' }            |
|   8. Client sends { type: 'send', payload } to forward messages   |
|   9. Server forwards Gateway responses as { type: 'gateway' }     |
|                                                                   |
|   Keepalive: 25-second ping/pong (critical for mobile Safari)     |
+-------------------------------------------------------------------+
```

**Message Types:**
| Type | Direction | Description |
|------|-----------|-------------|
| `welcome` | S→C | Initial connection confirmation |
| `connect` | C→S | Request Gateway connection |
| `connected` | S→C | Gateway connection established |
| `disconnected` | S→C | Gateway connection lost |
| `send` | C→S | Forward payload to Gateway |
| `gateway` | S→C | Message from Gateway |
| `ping` | C→S | Application keepalive |
| `pong` | S→C | Keepalive response |
| `error` | S→C | Error notification |

---

### Middleware

#### Authentication (`middleware/auth.ts`)

- **`authMiddleware`**: Requires valid JWT in `Authorization: Bearer <token>` header. Attaches `req.user` with `{ userId, email, role }`.
- **`optionalAuth`**: Same as above but doesn't fail - allows unauthenticated access while still attaching user if token present.

#### CORS Policy

- Allows all local network origins (192.168.x.x, 10.x.x.x, 172.16-31.x.x, localhost)
- Allows origins listed in `ALLOWED_ORIGINS`
- Allows requests without origin (server-to-server, curl, mobile apps)
- JWT authentication is the primary security layer

---

## Database Schema

### Summary

The Mission Control database uses **SQLite** with **Drizzle ORM** (better-sqlite3 driver). The schema consists of **14 tables** managing projects, tasks, knowledge, and agent state.

### Entity Relationship Diagram

```
┌──────────────────────────────────────────────────────────────────────────────────┐
│                           MISSION CONTROL DATABASE SCHEMA                         │
└──────────────────────────────────────────────────────────────────────────────────┘

┌─────────────┐
│   users     │
├─────────────┤
│ id (PK)     │
│ email (UQ)  │
│ name        │
│ role        │
└─────────────┘

┌─────────────────┐       ┌─────────────────┐       ┌─────────────────┐
│    projects     │       │     phases      │       │     tasks       │
├─────────────────┤       ├─────────────────┤       ├─────────────────┤
│ id (PK)         │◄──┐   │ id (PK)         │◄──┐   │ id (PK)         │◄──────────┐
│ name            │   │   │ project_id (FK) │───┘   │ title           │           │
│ description     │   │   │ name            │       │ description     │           │
│ goal            │   │   │ goal            │       │ working_notes   │           │
│ idea            │   │   │ idea            │       │ status          │           │
│ status          │   │   │ position        │       │ priority        │           │
│ color           │   │   └─────────────────┘       │ project_id (FK) │───────────┤
│ codebase_path   │   │                             │ phase_id (FK)   │───────────┤
│ context_files   │   │                             │ assignee        │           │
└─────────────────┘   │                             │ position        │           │
         │            │                             └─────────────────┘           │
         │            │                                      │                    │
         │            └──────────────────────────────────────┼────────────────────┘
         │                                                   │
         │     ┌──────────────────┐                          │
         │     │  knowledge_base  │                          │
         │     ├──────────────────┤                          │
         └────►│ project_id (FK)  │                          │
               │ title            │                          │
               │ content          │                          │
               │ category         │                          │
               │ tags             │                          │
               └──────────────────┘                          │
                                                             │
         ┌───────────────────────────────────────────────────┼───────────────────┐
         │                                                   │                   │
         ▼                                                   ▼                   ▼
┌─────────────────┐  ┌─────────────────┐  ┌───────────────────────┐  ┌─────────────────┐
│    subtasks     │  │   task_notes    │  │  task_dependencies    │  │ task_references │
├─────────────────┤  ├─────────────────┤  ├───────────────────────┤  ├─────────────────┤
│ id (PK)         │  │ id (PK)         │  │ id (PK)               │  │ id (PK)         │
│ task_id (FK)    │  │ task_id (FK)    │  │ task_id (FK)          │  │ task_id (FK)    │
│ title           │  │ content         │  │ depends_on_task_id(FK)│  │ file_path       │
│ completed       │  │ author          │  └───────────────────────┘  │ description     │
│ position        │  └─────────────────┘                             └─────────────────┘
└─────────────────┘


┌─────────────────┐       ┌─────────────────┐
│      tags       │       │   task_tags     │
├─────────────────┤       ├─────────────────┤
│ id (PK)         │◄──────│ tag_id (FK, PK) │
│ name (UQ)       │       │ task_id (FK, PK)│───────► tasks
│ color           │       └─────────────────┘
└─────────────────┘              (M:N)


┌─────────────────┐       ┌─────────────────┐       ┌─────────────────┐
│  emma_status    │       │  activity_log   │       │  chat_messages  │
├─────────────────┤       ├─────────────────┤       ├─────────────────┤
│ id (PK, =1)     │       │ id (PK)         │       │ id (PK)         │
│ current_task_id │───┐   │ entity_type     │       │ session_id      │
│ status          │   │   │ entity_id       │       │ content         │
│ status_message  │   │   │ action          │       │ sender          │
└─────────────────┘   │   │ actor           │       │ status          │
     (Singleton)      │   │ details         │       │ metadata        │
                      │   └─────────────────┘       └─────────────────┘
                      │          (Audit Trail)           (Chat History)
                      │
                      └──────────────────────────────────► tasks
```

### Tables

| Table | Purpose | Key Relationships |
|-------|---------|-------------------|
| `users` | User accounts | - |
| `projects` | Top-level projects with GISMO fields | → phases, tasks, knowledge_base |
| `phases` | Project phases with GISMO fields | → project, → tasks |
| `tasks` | Individual tasks | → project, → phase, → subtasks, notes, refs, deps |
| `subtasks` | Checkable items | → task |
| `task_dependencies` | Task blocking relationships | → task (blocked), → task (blocker) |
| `task_notes` | Comments on tasks | → task |
| `task_references` | Files relevant to tasks | → task |
| `tags` | Labels for tasks | ↔ tasks (M:N via task_tags) |
| `task_tags` | Junction table | → task, → tag |
| `knowledge_base` | Project knowledge docs | → project (optional) |
| `emma_status` | Agent status (singleton) | → task (current) |
| `activity_log` | Audit trail | References entities by type/id |
| `chat_messages` | Chat persistence | Grouped by session_id |

### Indexes

| Index Name | Table | Column(s) | Purpose |
|------------|-------|-----------|---------|
| `idx_chat_messages_session` | chat_messages | session_id | Fast session lookup |
| `idx_subtasks_task` | subtasks | task_id | Fast subtask retrieval |
| `idx_task_deps_task` | task_dependencies | task_id | Find blocking deps |
| `idx_task_deps_depends` | task_dependencies | depends_on_task_id | Find blocked tasks |
| `idx_kb_project` | knowledge_base | project_id | Filter by project |
| `idx_task_refs_task` | task_references | task_id | Fast reference lookup |

---

## Frontend Architecture

### Pages

| Page | Route | Purpose |
|------|-------|---------|
| `Dashboard.tsx` | `/` | Overview with stats, active tasks, agent status, Claude usage |
| `Tasks.tsx` | `/tasks` | Filterable task list with search, status, and priority filters |
| `Kanban.tsx` | `/kanban` | Drag-and-drop Kanban board with 5 status columns |
| `Projects.tsx` | `/projects` | Project listing with progress bars, CRUD operations |
| `ProjectDetail.tsx` | `/projects/:id` | Single project view with phases and tasks |
| `Knowledge.tsx` | `/knowledge` | Knowledge base with categories, Markdown content, search |
| `ChatPage.tsx` | `/chat` | Real-time chat with AI agent via WebSocket |
| `Activity.tsx` | `/activity` | Activity feed showing recent task/project changes |
| `Settings.tsx` | `/settings` | User settings and password change |
| `VoiceSettings.tsx` | `/voice-settings` | TTS/STT configuration and testing |
| `Login.tsx` | `/login` | Authentication form |
| `TestMobilePage.tsx` | `/test-mobile` | Mobile testing utilities |
| `TouchTest.tsx` | `/touch-test` | Touch interaction debugging |

### Components

#### Chat Components (`components/chat/`)
| Component | Purpose |
|-----------|---------|
| `Chat.tsx` | Main chat container with messages, status indicator, voice mode |
| `ChatInput.tsx` | Text input with send button, disabled state handling |
| `ChatMessage.tsx` | Individual message bubble (user/agent/system styling) |
| `VoiceChat.tsx` | Voice mode toggle and controls |
| `VoiceInputButton.tsx` | Microphone button for voice recording |
| `PushToTalkButton.tsx` | Hold-to-record push-to-talk interface |
| `AudioPlayer.tsx` | Audio playback for TTS responses |

#### Task Components (`components/tasks/`)
| Component | Purpose |
|-----------|---------|
| `TaskCard.tsx` | Task display card with status, priority, project badges |
| `TaskForm.tsx` | Modal form for creating/editing tasks |
| `SubtaskList.tsx` | Subtask checklist management |
| `LabelSelector.tsx` | Multi-select label assignment |

#### Layout Components (`components/layout/`)
| Component | Purpose |
|-----------|---------|
| `Sidebar.tsx` | Desktop navigation sidebar with nav items, user section |
| `MobileNav.tsx` | Bottom navigation bar for mobile devices |
| `Header.tsx` | Top header bar |

#### UI Primitives (`components/ui/`)
13 shadcn/ui components: badge, button, card, dialog, dropdown-menu, input, label, progress, select, slider, sonner, switch, textarea

### State Management

**Auth Store (`stores/authStore.ts`):**
```typescript
interface AuthState {
  user: User | null
  token: string | null
  isLoading: boolean
  error: string | null
  
  login: (email, password) => Promise<void>
  logout: () => void
  checkAuth: () => Promise<void>
  clearError: () => void
}
```

Features:
- Persisted token via `zustand/middleware/persist`
- Auto-hydration from localStorage on app load
- JWT validation via `/api/auth/me` endpoint

### Custom Hooks

| Hook | Purpose |
|------|---------|
| `useGatewayConnection` | WebSocket connection to Molty Gateway with auto-reconnect, ping keepalive |
| `useVoiceChat` | Voice recording, transcription (STT), and text-to-speech (TTS) |
| `useChatHistory` | localStorage persistence for chat messages with API sync |
| `useSpeechToText` | Browser speech recognition wrapper |

### Type Definitions (`types/index.ts`)

| Type | Description |
|------|-------------|
| `TaskStatus` | `'backlog' \| 'todo' \| 'in-progress' \| 'in-review' \| 'blocked' \| 'completed'` |
| `TaskPriority` | `'low' \| 'medium' \| 'high' \| 'urgent'` |
| `Assignee` | `'agent' \| 'human' \| 'sub-agent'` |
| `ProjectStatus` | `'active' \| 'on-hold' \| 'completed' \| 'archived'` |
| `AgentStatusType` | `'idle' \| 'working' \| 'waiting' \| 'offline'` |
| `Project` | Project with GISMO fields (goal, idea), codebasePath, contextFiles |
| `Phase` | Project phase with GISMO fields, position ordering |
| `Task` | Full task entity with workingNotes, references, dependencies |

---

## Voice Mode Architecture

```
+-------------------------------------------------------------------+
|                    VOICE MODE ARCHITECTURE                         |
+-------------------------------------------------------------------+
|                                                                   |
|   RECORDING (Push-to-Talk):                                       |
|   +---------+    MediaRecorder    +---------+    Base64    +----+ |
|   |   Mic   | ==================> |  WebM   | ===========> | API| |
|   +---------+    (webm/opus)      |  Blob   |              +----+ |
|                                                                   |
|   TRANSCRIPTION (Whisper):                                        |
|   +----------+    FFmpeg     +----------+    Whisper    +------+  |
|   |  WebM    | ============> |   WAV    | ============> | Text |  |
|   |  Audio   |   (16kHz)     |  16kHz   |   (large)     |      |  |
|   +----------+               +----------+               +------+  |
|                                                                   |
|   TEXT-TO-SPEECH (Coqui XTTS v2):                                 |
|   +----------+    XTTS v2    +----------+    Base64    +------+   |
|   |   Text   | ============> |   WAV    | ===========> | Play |   |
|   |          |   (GPU)       |  Audio   |              |      |   |
|   +----------+               +----------+              +------+   |
|                                                                   |
|   REQUIREMENTS:                                                   |
|   - HTTPS required for microphone access on mobile                |
|   - Self-signed certs in ./certs/ or Tailscale                    |
|   - GPU (CUDA) for fast Whisper/Coqui inference                   |
+-------------------------------------------------------------------+
```

---

## Test Architecture

### Test Categories & Counts

| Category | Files | ~Tests | Description |
|----------|-------|--------|-------------|
| **Unit** | 13 | ~250 | Component logic, stores, utilities, API client |
| **Integration** | 13 | ~350 | API routes with real database, WebSocket proxy |
| **E2E** | 7 | ~120 | Full browser automation via Playwright |
| **Component** | 2 | ~60 | React component rendering with mocks |
| **Hooks** | 1 | ~20 | Custom hook tests |
| **Total** | 36 | ~800 | ~98% pass rate |

### Testing Tools

| Tool | Purpose |
|------|---------|
| **Vitest** | Unit & integration test runner |
| **@testing-library/react** | React component testing |
| **Playwright** | E2E browser testing (Chromium, Mobile Chrome, Mobile Safari) |
| **supertest** | HTTP API testing |
| **@vitest/coverage-v8** | Code coverage (V8) |

### Coverage Gaps (Known Untested Areas)

**Frontend Components:**
- Most page components (Knowledge, Settings, Activity, ProjectDetail)
- Some chat components (AudioPlayer, ChatMessage, PushToTalkButton)
- Dashboard widgets, layout components, shadcn/ui primitives

**Backend Routes:**
- `chat.ts`, `claude.ts`, `voicePersonalities.ts`, `emma.ts`, `agent.ts`
- `tts.ts`, `dependencies.ts`, `references.ts`

**Estimated Overall Coverage:** ~65-70%

---

## Configuration

### Environment Variables (`.env`)

```bash
# Server
PORT=3847
NODE_ENV=development

# Molty Gateway
MOLTY_GATEWAY_URL=ws://127.0.0.1:18789
MOLTY_GATEWAY_TOKEN=<your-token>

# CORS (comma-separated origins)
ALLOWED_ORIGINS=http://localhost:5173,https://localhost:5173

# JWT
JWT_SECRET=<generated-secret>

# Voice (Local GPU)
TTS_SCRIPT=/usr/local/bin/coqui-tts-for-molty.sh
WHISPER_SCRIPT=/usr/local/bin/whisper-for-molty.sh

# Database
DATABASE_URL=./data/mission-control.db
```

### HTTPS Setup (for Voice Mode on Mobile)

```bash
# Generate self-signed certificate
mkdir -p certs
openssl req -x509 -newkey rsa:2048 \
  -keyout certs/key.pem -out certs/cert.pem \
  -days 365 -nodes \
  -subj "/CN=localhost" \
  -addext "subjectAltName=DNS:localhost,IP:YOUR_LOCAL_IP"
```

Or use Tailscale for automatic HTTPS with valid certificates.

---

## Development

```bash
# Install dependencies
npm install

# Run development server (backend + frontend)
npm run dev

# Run tests
npm test

# Run with coverage
npm test -- --coverage

# Build for production
npm run build
```

---

## Key Design Decisions

1. **SQLite over PostgreSQL**: Simpler deployment, sufficient for single-user/small team use
2. **WebSocket Proxy**: Enables browser-based chat with Molty Gateway authentication
3. **Local TTS/STT**: Privacy-preserving, no external API calls for voice
4. **localStorage Chat**: 24-hour persistence without server-side storage
5. **iOS Safari Fixes**: UUID polyfill, touch handlers, HTTPS for microphone
6. **GISMO Framework**: Projects and phases have `goal` and `idea` fields for structured context
7. **Working Notes**: Tasks have `workingNotes` for AI session continuity across interactions
