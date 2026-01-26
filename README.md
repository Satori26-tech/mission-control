# Mission Control 🚀

A modern task and project management dashboard designed for coordinating work between humans and AI assistants. Track your AI agent's activity, monitor Claude API usage, and manage complex multi-phase projects.

![Dashboard Preview](docs/dashboard.png)

![Kanban Board](docs/kanban.png)

## ✨ Features

### Core Functionality
- **📊 Dashboard** - Real-time overview of tasks, projects, and agent status
- **✅ Task Management** - Create, edit, track tasks with priorities and statuses
- **📁 Projects** - Organize tasks into projects with progress tracking
- **🔄 Phases** - Break projects into development phases (e.g., MVP, Beta, Polish)
- **📋 Kanban Board** - Drag-and-drop task management across columns

### AI Integration
- **🤖 Agent Status** - Real-time status updates from your AI assistant
- **📈 Claude Usage Monitor** - Track daily token usage and limits at a glance
- **🔗 Sub-agent Tracking** - Monitor spawned sub-agent sessions

### User Experience
- **📱 Mobile Responsive** - Full functionality on any device
- **🌙 Dark Mode** - Beautiful dark theme with blue/green accents
- **🔐 Secure** - JWT authentication, ready for Cloudflare Tunnel
- **⚡ Real-time Updates** - Auto-refresh with TanStack Query

---

## 🚀 Quick Start

### Prerequisites
- Node.js 18+ (recommended: 20+)
- npm or yarn

### Installation

```bash
# Clone the repository
git clone https://github.com/YOUR_USERNAME/mission-control.git
cd mission-control

# Install dependencies
npm install

# Initialize the database
npm run db:seed

# Start development server
npm run dev
```

Open http://localhost:5173 in your browser.

**Default credentials:** `admin@local` / `admin`

### Network Access

The app binds to all network interfaces for easy access from other devices:

```bash
# Find your local IP
ip addr | grep inet

# Access from any device on your network
http://YOUR_IP:5173
```

---

## 🛠️ Tech Stack

### Frontend
- **React 18** - Modern UI library
- **TypeScript** - Type-safe development
- **Vite** - Fast build tool and dev server
- **Tailwind CSS** - Utility-first styling
- **Shadcn/UI** - Beautiful component library (Radix primitives)
- **TanStack Query** - Server state management with caching
- **Zustand** - Lightweight client state
- **React Router v6** - Client-side routing

### Backend
- **Express** - Fast, minimal Node.js framework
- **SQLite** - Simple, embedded database (no external deps)
- **Drizzle ORM** - Lightweight, type-safe ORM
- **JWT + bcrypt** - Secure authentication

---

## 📁 Project Structure

```
mission-control/
├── server/                 # Express backend
│   ├── db/                # Database schema & setup
│   │   ├── schema.ts      # Drizzle table definitions
│   │   ├── index.ts       # DB initialization
│   │   └── seed.ts        # Initial data seeding
│   ├── routes/            # API route handlers
│   │   ├── auth.ts        # Authentication
│   │   ├── projects.ts    # Project CRUD
│   │   ├── phases.ts      # Phase management
│   │   ├── tasks.ts       # Task CRUD
│   │   ├── agent.ts       # Agent status
│   │   ├── claude.ts      # Claude usage API
│   │   └── activity.ts    # Activity logging
│   └── middleware/        # Express middleware
│       ├── auth.ts        # JWT verification
│       └── error.ts       # Error handling
│
├── src/                   # React frontend
│   ├── components/        # Reusable UI components
│   │   ├── ui/           # Shadcn/UI primitives
│   │   ├── layout/       # Page layout components
│   │   ├── dashboard/    # Dashboard widgets
│   │   ├── agent/        # Agent status panel
│   │   ├── projects/     # Project components
│   │   └── tasks/        # Task components
│   ├── pages/            # Route pages
│   ├── hooks/            # Custom React hooks
│   ├── lib/              # Utilities & API client
│   ├── stores/           # Zustand stores
│   └── types/            # TypeScript definitions
│
├── tests/                 # Test suites
│   ├── unit/             # Unit tests (Vitest)
│   ├── integration/      # Integration tests
│   └── e2e/              # Playwright E2E tests
│
├── data/                  # SQLite database (gitignored)
└── public/               # Static assets
```

---

## 🔧 Configuration

### Environment Variables

Create a `.env` file in the project root:

```env
# Server
PORT=3847
JWT_SECRET=your-secret-key-here
NODE_ENV=development

# Database
DATABASE_URL=./data/mission-control.db

# Frontend (Vite)
VITE_API_URL=http://localhost:3847/api
```

### Changing the Default Password

After first login, go to **Settings** → **Change Password** to update the admin password.

---

## 🧪 Testing

```bash
# Run all tests
npm run test:all

# Unit tests only
npm run test:unit

# Integration tests
npm run test:integration

# E2E tests (Playwright)
npm run test:e2e

# Watch mode for development
npm run test
```

---

## 🌐 API Reference

### Authentication
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/login` | Login, returns JWT |
| GET | `/api/auth/me` | Get current user |
| POST | `/api/auth/change-password` | Update password |

### Projects
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/projects` | List all projects |
| POST | `/api/projects` | Create project |
| GET | `/api/projects/:id` | Get project details |
| PUT | `/api/projects/:id` | Update project |
| DELETE | `/api/projects/:id` | Delete project |

### Phases
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/phases/project/:projectId` | List phases by project |
| POST | `/api/phases` | Create phase |
| PUT | `/api/phases/:id` | Update phase |
| DELETE | `/api/phases/:id` | Delete phase |
| PUT | `/api/phases/reorder` | Reorder phases |

### Tasks
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/tasks` | List tasks (filterable) |
| POST | `/api/tasks` | Create task |
| GET | `/api/tasks/:id` | Get task details |
| PUT | `/api/tasks/:id` | Update task |
| DELETE | `/api/tasks/:id` | Delete task |
| POST | `/api/tasks/:id/notes` | Add note to task |
| PUT | `/api/tasks/reorder` | Reorder tasks |

### Agent
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/agent/status` | Get agent's current status |
| PUT | `/api/agent/status` | Update agent's status |
| GET | `/api/agent/tasks` | Get tasks assigned to agent |

### Claude Usage
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/claude/usage` | Get Claude API usage stats |

### Activity
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/activity` | Get activity log (paginated) |

---

## 🔒 Cloudflare Tunnel Setup

For secure remote access without port forwarding:

1. **Install cloudflared**
   ```bash
   # macOS
   brew install cloudflare/cloudflare/cloudflared
   
   # Linux
   curl -L --output cloudflared.deb https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64.deb
   sudo dpkg -i cloudflared.deb
   ```

2. **Create a tunnel**
   ```bash
   cloudflared tunnel login
   cloudflared tunnel create mission-control
   ```

3. **Configure the tunnel** (`~/.cloudflared/config.yml`)
   ```yaml
   url: http://localhost:5173
   tunnel: <your-tunnel-id>
   credentials-file: /path/to/credentials.json
   ```

4. **Run the tunnel**
   ```bash
   cloudflared tunnel run mission-control
   ```

---

## 🤖 Agent Integration

Mission Control is designed to work with AI assistants like Claude via Clawdbot. Here's how your agent interacts:

### Heartbeat Workflow
1. Agent checks `/api/tasks?assignee=agent&status=todo` during heartbeats
2. Agent updates status via `PUT /api/agent/status`
3. Agent adds notes via `POST /api/tasks/:id/notes`
4. Agent marks tasks complete when done

### Status Types
- `idle` - No active work
- `working` - Currently processing a task
- `waiting` - Blocked, waiting for input
- `offline` - Agent not responding

### Claude Usage Monitoring
The dashboard shows real-time Claude API usage by querying `clawdbot status`. This helps you:
- Track daily token consumption
- See when you're approaching limits
- Monitor session costs
- Know when limits reset

---

## 📝 Development Phases

### Phase 1: Foundation (MVP) ✅
- [x] Project setup (Vite, React, Tailwind, Shadcn)
- [x] Database schema and migrations
- [x] Auth system (login, JWT)
- [x] Basic API endpoints (CRUD for projects/tasks)
- [x] Dashboard with task list
- [x] Create/edit tasks
- [x] Mobile responsive layout

### Phase 2: Enhanced UI (In Progress)
- [ ] Kanban board view
- [ ] Drag-and-drop reordering
- [ ] Project management
- [x] Phases system
- [ ] Tags system
- [x] Activity log
- [x] Claude usage monitoring

### Phase 3: Agent Integration
- [x] Agent status panel
- [ ] Sub-agent spawning
- [x] Task notes and updates
- [ ] Real-time WebSocket updates

### Phase 4: Polish
- [ ] Dark/light theme toggle
- [ ] Keyboard shortcuts
- [ ] Export/import data
- [ ] Full documentation

---

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/amazing-feature`
3. Write tests (TDD encouraged)
4. Commit your changes: `git commit -m 'Add amazing feature'`
5. Push to the branch: `git push origin feature/amazing-feature`
6. Open a Pull Request

---

## 📄 License

MIT License - feel free to use this for your own projects!

---

## 🙏 Acknowledgments

- [Shadcn/UI](https://ui.shadcn.com/) for the beautiful component library
- [Drizzle ORM](https://orm.drizzle.team/) for the lightweight ORM
- [TanStack Query](https://tanstack.com/query) for server state management
- [Clawdbot](https://github.com/clawdbot/clawdbot) for AI assistant integration

---

Built with ❤️ for seamless human-AI collaboration
