# Mission Control - Product Requirements Document

## Overview

**Mission Control** is a task and project management dashboard that serves as a command center for coordinating work between a human operator (the user) and an AI assistant (the AI assistant). It provides visibility into active tasks, project progress, and enables seamless task assignment and tracking.

## Problem Statement

Currently, task management happens through conversation threads and memory files, making it difficult to:
- See all active tasks at a glance
- Track progress on multi-step projects
- Provide detailed context for complex tasks
- Monitor what the agent is actively working on
- Coordinate multiple sub-agent workstreams

## Solution

A modern, responsive web application that provides:
- Visual dashboard for task/project management
- Real-time status updates on the agent's work
- Detailed context and instructions per task
- Sub-agent spawning and monitoring
- Secure remote access via Cloudflare Tunnel

---

## Core Features

### 1. Dashboard (Home)
- **Active Work Panel**: What the agent is currently working on
- **Task Queue**: Upcoming tasks in priority order
- **Recent Activity**: Timeline of completed work
- **Quick Stats**: Tasks completed today/week, active projects, pending items

### 2. Projects
- Create/edit/archive projects
- Project status: `active`, `on-hold`, `completed`, `archived`
- Project description and goals
- Nested tasks within projects
- Progress percentage (based on task completion)
- Due dates (optional)

### 3. Tasks
- Create/edit/delete tasks
- Task fields:
  - **Title**: Short description
  - **Description**: Detailed context and instructions (Markdown supported)
  - **Status**: `backlog`, `todo`, `in-progress`, `in-review`, `blocked`, `completed`
  - **Priority**: `low`, `medium`, `high`, `urgent`
  - **Project**: Parent project (optional)
  - **Tags**: Flexible labeling
  - **Due Date**: Optional deadline
  - **Assignee**: `emma`, `human`, `sub-agent`
  - **Sub-agent Session**: Link to spawned session (if applicable)
  - **Attachments/Links**: Reference materials
  - **Notes**: Running log of updates
- Drag-and-drop reordering
- Bulk actions (move, tag, delete)

### 4. Kanban Board View
- Visual board with columns per status
- Drag tasks between columns
- Filter by project, priority, assignee
- Swimlanes by project (optional)

### 5. Sub-Agent Integration
- Spawn sub-agent directly from task
- Track sub-agent session status
- View sub-agent output/results
- Auto-update task when sub-agent completes

### 6. the agent Status Panel
- Current focus (which task)
- Recent completions
- Blockers/waiting items
- Manual status update capability

### 7. Activity Log
- Full history of all changes
- Who made changes (human vs the agent)
- Timestamps
- Filterable by project/task

### 8. Settings
- User profile
- Theme (dark/light)
- Notification preferences
- API keys management
- Cloudflare Tunnel config info

---

## Technical Architecture

### Frontend
- **Framework**: React 18 + TypeScript
- **Build Tool**: Vite
- **Styling**: Tailwind CSS
- **Components**: Shadcn/UI (Radix primitives)
- **State Management**: TanStack Query + Zustand
- **Drag & Drop**: @dnd-kit
- **Routing**: React Router v6
- **Forms**: React Hook Form + Zod validation

### Backend
- **Runtime**: Node.js + Express
- **Database**: SQLite (simple, local, no external deps)
- **ORM**: Drizzle ORM (lightweight, type-safe)
- **Authentication**: JWT with bcrypt password hashing
- **API**: RESTful JSON API

### Security
- JWT-based authentication
- Password hashing with bcrypt
- HTTPS required for production
- Rate limiting on auth endpoints
- Session expiry (configurable)

### Deployment
- Runs locally on configurable port (default: 3847)
- Cloudflare Tunnel compatible
- Single `npm run dev` for development
- `npm run build && npm start` for production

---

## Database Schema

### Users
```sql
CREATE TABLE users (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  name TEXT NOT NULL,
  role TEXT DEFAULT 'user', -- 'admin', 'user'
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
```

### Projects
```sql
CREATE TABLE projects (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  status TEXT DEFAULT 'active', -- 'active', 'on-hold', 'completed', 'archived'
  color TEXT, -- hex color for UI
  due_date DATETIME,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
```

### Tasks
```sql
CREATE TABLE tasks (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT, -- Markdown
  status TEXT DEFAULT 'backlog', -- 'backlog', 'todo', 'in-progress', 'in-review', 'blocked', 'completed'
  priority TEXT DEFAULT 'medium', -- 'low', 'medium', 'high', 'urgent'
  project_id TEXT REFERENCES projects(id),
  assignee TEXT DEFAULT 'emma', -- 'emma', 'human', 'sub-agent'
  due_date DATETIME,
  position INTEGER, -- for ordering
  sub_agent_session TEXT, -- session key if spawned
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
```

### Tags
```sql
CREATE TABLE tags (
  id TEXT PRIMARY KEY,
  name TEXT UNIQUE NOT NULL,
  color TEXT
);

CREATE TABLE task_tags (
  task_id TEXT REFERENCES tasks(id),
  tag_id TEXT REFERENCES tags(id),
  PRIMARY KEY (task_id, tag_id)
);
```

### Task Notes
```sql
CREATE TABLE task_notes (
  id TEXT PRIMARY KEY,
  task_id TEXT REFERENCES tasks(id),
  content TEXT NOT NULL,
  author TEXT NOT NULL, -- 'emma', 'human', 'system'
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
```

### Activity Log
```sql
CREATE TABLE activity_log (
  id TEXT PRIMARY KEY,
  entity_type TEXT NOT NULL, -- 'task', 'project'
  entity_id TEXT NOT NULL,
  action TEXT NOT NULL, -- 'created', 'updated', 'deleted', 'status_changed'
  actor TEXT NOT NULL, -- 'emma', 'human', 'system'
  details TEXT, -- JSON
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
```

### the agent Status
```sql
CREATE TABLE emma_status (
  id INTEGER PRIMARY KEY CHECK (id = 1), -- singleton
  current_task_id TEXT REFERENCES tasks(id),
  status TEXT DEFAULT 'idle', -- 'idle', 'working', 'waiting', 'offline'
  status_message TEXT,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
```

---

## API Endpoints

### Auth
- `POST /api/auth/login` - Login, returns JWT
- `POST /api/auth/logout` - Invalidate token
- `GET /api/auth/me` - Get current user

### Projects
- `GET /api/projects` - List all projects
- `POST /api/projects` - Create project
- `GET /api/projects/:id` - Get project details
- `PUT /api/projects/:id` - Update project
- `DELETE /api/projects/:id` - Delete project

### Tasks
- `GET /api/tasks` - List tasks (filterable)
- `POST /api/tasks` - Create task
- `GET /api/tasks/:id` - Get task details
- `PUT /api/tasks/:id` - Update task
- `DELETE /api/tasks/:id` - Delete task
- `POST /api/tasks/:id/notes` - Add note to task
- `PUT /api/tasks/reorder` - Bulk reorder tasks

### Tags
- `GET /api/tags` - List all tags
- `POST /api/tags` - Create tag
- `DELETE /api/tags/:id` - Delete tag

### the agent
- `GET /api/emma/status` - Get the agent's current status
- `PUT /api/emma/status` - Update the agent's status
- `POST /api/emma/spawn` - Spawn sub-agent for task

### Activity
- `GET /api/activity` - Get activity log (paginated)

---

## UI/UX Requirements

### Responsive Design
- **Desktop**: Full dashboard with sidebar navigation
- **Tablet**: Collapsible sidebar, adjusted grid
- **Mobile**: Bottom navigation, card-based views, touch-friendly

### Theme
- Dark mode default (matches developer aesthetic)
- Light mode toggle available
- Consistent with Block Index design language

### Key Interactions
- Drag-and-drop for task reordering and status changes
- Inline editing for quick updates
- Keyboard shortcuts for power users
- Toast notifications for actions
- Loading states and optimistic updates

---

## Integration with the agent (Clawdbot)

### How the agent Interacts
1. **Heartbeat Check**: the agent checks `/api/tasks?assignee=emma&status=todo` during heartbeats
2. **Status Updates**: the agent calls `PUT /api/emma/status` when starting/completing work
3. **Task Notes**: the agent adds notes via `POST /api/tasks/:id/notes` for progress updates
4. **Completion**: the agent updates task status to `completed` when done
5. **Sub-agents**: the agent can spawn sub-agents and link them to tasks

### Clawdbot Integration Points
- the agent reads tasks assigned to her
- the agent updates her status panel
- the agent logs activity for transparency
- Sub-agent sessions tracked and linked

---

## File Structure

```
emma-mission-control/
├── README.md
├── PRD.md
├── package.json
├── vite.config.ts
├── tailwind.config.ts
├── tsconfig.json
├── .env.example
├── .gitignore
│
├── server/
│   ├── index.ts           # Express entry point
│   ├── db/
│   │   ├── schema.ts      # Drizzle schema
│   │   ├── migrations/    # SQL migrations
│   │   └── seed.ts        # Initial data
│   ├── routes/
│   │   ├── auth.ts
│   │   ├── projects.ts
│   │   ├── tasks.ts
│   │   ├── tags.ts
│   │   ├── emma.ts
│   │   └── activity.ts
│   ├── middleware/
│   │   ├── auth.ts
│   │   └── error.ts
│   └── utils/
│       └── jwt.ts
│
├── src/
│   ├── main.tsx
│   ├── App.tsx
│   ├── index.css
│   ├── components/
│   │   ├── ui/            # Shadcn components
│   │   ├── layout/
│   │   │   ├── Sidebar.tsx
│   │   │   ├── Header.tsx
│   │   │   └── MobileNav.tsx
│   │   ├── dashboard/
│   │   │   ├── ActiveWork.tsx
│   │   │   ├── TaskQueue.tsx
│   │   │   ├── RecentActivity.tsx
│   │   │   └── QuickStats.tsx
│   │   ├── projects/
│   │   │   ├── ProjectCard.tsx
│   │   │   ├── ProjectForm.tsx
│   │   │   └── ProjectList.tsx
│   │   ├── tasks/
│   │   │   ├── TaskCard.tsx
│   │   │   ├── TaskForm.tsx
│   │   │   ├── TaskList.tsx
│   │   │   ├── TaskDetail.tsx
│   │   │   └── KanbanBoard.tsx
│   │   └── emma/
│   │       └── the agentStatus.tsx
│   ├── pages/
│   │   ├── Dashboard.tsx
│   │   ├── Projects.tsx
│   │   ├── Tasks.tsx
│   │   ├── Kanban.tsx
│   │   ├── Activity.tsx
│   │   ├── Settings.tsx
│   │   └── Login.tsx
│   ├── hooks/
│   │   ├── useAuth.ts
│   │   ├── useTasks.ts
│   │   └── useProjects.ts
│   ├── lib/
│   │   ├── api.ts         # API client
│   │   ├── utils.ts
│   │   └── constants.ts
│   ├── stores/
│   │   └── authStore.ts   # Zustand store
│   └── types/
│       └── index.ts
│
└── public/
    └── favicon.ico
```

---

## Development Phases

### Phase 1: Foundation (MVP)
- [x] Project setup (Vite, React, Tailwind, Shadcn)
- [ ] Database schema and migrations
- [ ] Auth system (login, JWT)
- [ ] Basic API endpoints (CRUD for projects/tasks)
- [ ] Dashboard with task list
- [ ] Create/edit tasks
- [ ] Mobile responsive layout

### Phase 2: Enhanced UI
- [ ] Kanban board view
- [ ] Drag-and-drop reordering
- [ ] Project management
- [ ] Tags system
- [ ] Activity log

### Phase 3: the agent Integration
- [ ] the agent status panel
- [ ] Sub-agent spawning
- [ ] Task notes and updates
- [ ] Real-time status updates

### Phase 4: Polish
- [ ] Dark/light theme toggle
- [ ] Keyboard shortcuts
- [ ] Export/import data
- [ ] Documentation

---

## Success Metrics

1. **Usability**: Can create and assign a task in under 30 seconds
2. **Visibility**: Dashboard shows the agent's current work at a glance
3. **Reliability**: App runs stably on local machine
4. **Accessibility**: Fully usable on mobile devices
5. **Security**: Secure enough for Cloudflare Tunnel exposure

---

## Open Questions

1. Should we support multiple users or single-user only?
   - **Recommendation**: Start single-user, add multi-user later if needed

2. Real-time updates via WebSocket or polling?
   - **Recommendation**: Start with polling (simpler), add WebSocket later

3. Should tasks support subtasks?
   - **Recommendation**: Not in MVP, consider for Phase 2

---

## Appendix

### Environment Variables
```env
# Server
PORT=3847
JWT_SECRET=your-secret-key-here
NODE_ENV=development

# Database
DATABASE_URL=./data/mission-control.db

# Frontend (for Vite)
VITE_API_URL=http://localhost:3847/api
```

### Default Login
- Email: `admin@local`
- Password: Set on first run

---

*Document Version: 1.0*
*Created: January 25, 2026*
*Author: the agent*
