# Sub-Agent Orchestration Architecture

## Overview

Mission Control can orchestrate multiple Clawdbot sub-agents to work on complex, multi-day projects. This document describes the architecture for spawning sub-agents, passing context between them, and tracking progress.

## Core Concepts

### Task-to-Agent Mapping

```
PROJECT
├── Phase 1
│   ├── Task A → Sub-agent session 1
│   ├── Task B → Sub-agent session 2
│   └── Task C → Main agent (simple task)
├── Phase 2
│   ├── Task D → Sub-agent session 3 (depends on Task A)
│   └── Task E → Sub-agent session 4 (depends on Task B)
└── Phase 3
    └── Task F → Main agent (final review)
```

### Sub-Agent Session Lifecycle

```
1. SPAWN
   └── Mission Control calls Clawdbot sessions_spawn
   └── Passes task context + working notes as initial prompt
   └── Records session key in task.subAgentSession

2. WORK
   └── Sub-agent works autonomously
   └── Periodically updates workingNotes via MC API
   └── Mission Control can poll session status

3. COMPLETE
   └── Sub-agent announces completion
   └── Mission Control receives announcement
   └── Updates task status + captures final notes
   └── Triggers next task if dependencies met

4. HANDOFF
   └── Next task loads previous task's workingNotes
   └── Context flows through the dependency chain
```

## Database Schema Updates

### tasks table additions

```sql
-- Sub-agent tracking
sub_agent_session TEXT,           -- Clawdbot session key
sub_agent_started_at TEXT,        -- When sub-agent was spawned
sub_agent_completed_at TEXT,      -- When sub-agent finished
sub_agent_status TEXT,            -- 'pending' | 'running' | 'completed' | 'failed'
```

### New table: orchestration_runs

```sql
CREATE TABLE orchestration_runs (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects(id),
  phase_id TEXT REFERENCES phases(id),
  status TEXT DEFAULT 'running',      -- 'running' | 'paused' | 'completed' | 'failed'
  started_at TEXT DEFAULT CURRENT_TIMESTAMP,
  completed_at TEXT,
  config TEXT,                         -- JSON: model, thinking level, etc.
  FOREIGN KEY (project_id) REFERENCES projects(id)
);
```

### New table: orchestration_checkpoints

```sql
CREATE TABLE orchestration_checkpoints (
  id TEXT PRIMARY KEY,
  run_id TEXT NOT NULL REFERENCES orchestration_runs(id),
  task_id TEXT NOT NULL REFERENCES tasks(id),
  type TEXT NOT NULL,                  -- 'phase_complete' | 'human_review' | 'budget_limit'
  status TEXT DEFAULT 'pending',       -- 'pending' | 'approved' | 'rejected'
  message TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  resolved_at TEXT,
  resolved_by TEXT,                    -- 'human' | 'auto'
  FOREIGN KEY (run_id) REFERENCES orchestration_runs(id),
  FOREIGN KEY (task_id) REFERENCES tasks(id)
);
```

## API Endpoints

### POST /api/orchestration/start

Start autonomous execution of a project or phase.

```json
{
  "projectId": "...",
  "phaseId": "...",           // Optional: specific phase
  "config": {
    "model": "claude-sonnet-4",
    "thinking": "low",
    "maxConcurrent": 2,
    "checkpoints": ["phase_complete", "human_review"]
  }
}
```

### POST /api/tasks/:id/spawn

Spawn a sub-agent for a specific task.

```json
{
  "model": "claude-sonnet-4",
  "thinking": "low",
  "includeProjectContext": true,
  "includeDependencyNotes": true
}
```

Response:
```json
{
  "sessionKey": "agent:main:subagent:abc123",
  "taskId": "...",
  "spawnedAt": "2026-01-27T..."
}
```

### GET /api/orchestration/runs/:id

Get orchestration run status with task progress.

### POST /api/orchestration/checkpoints/:id/resolve

Approve or reject a checkpoint.

```json
{
  "action": "approve" | "reject",
  "message": "Looks good, continue"
}
```

## Sub-Agent Prompt Template

When spawning a sub-agent, Mission Control generates a prompt that includes:

```markdown
# Task Assignment

You are a sub-agent working on a specific task within a larger project.

## Your Task
**Title:** {task.title}
**Priority:** {task.priority}

{task.description}

## Project Context
**Project:** {project.name}
**Phase:** {phase.name}

{project.goal}

{project.idea}

## Working Notes (from previous work)
{task.workingNotes}

## Context from Dependencies
{dependencyNotes}

## Referenced Files
{fileContents}

## Instructions

1. Work on this task until complete
2. Update working notes frequently via the Mission Control API
3. When done, mark the task as completed
4. If blocked, update status to 'blocked' with explanation

## API Access
- Update notes: PUT /api/tasks/{task.id} with workingNotes
- Mark complete: PUT /api/tasks/{task.id} with status="completed"
- Report blocker: PUT /api/tasks/{task.id} with status="blocked"
```

## Context Handoff Flow

```
Task A (completed)
    │
    │ workingNotes: "Found bug in line 47, fixed by..."
    │
    ▼
Task B (starting, depends on A)
    │
    │ Prompt includes:
    │ "## Context from Dependencies
    │  **Task A - Fix the bug:**
    │  Found bug in line 47, fixed by..."
    │
    ▼
Task B works with full context
```

## Progress Dashboard Data Model

```typescript
interface OrchestrationDashboard {
  run: {
    id: string;
    status: 'running' | 'paused' | 'completed';
    startedAt: string;
    project: { id: string; name: string };
    phase?: { id: string; name: string };
  };
  
  progress: {
    total: number;
    completed: number;
    inProgress: number;
    blocked: number;
    pending: number;
  };
  
  activeTasks: Array<{
    id: string;
    title: string;
    subAgentSession?: string;
    subAgentStatus?: string;
    startedAt?: string;
  }>;
  
  pendingCheckpoints: Array<{
    id: string;
    type: string;
    task: { id: string; title: string };
    message: string;
    createdAt: string;
  }>;
  
  recentActivity: Array<{
    type: 'task_completed' | 'task_started' | 'checkpoint_created';
    task: { id: string; title: string };
    timestamp: string;
  }>;
}
```

## Human-in-the-Loop Checkpoints

Checkpoints pause orchestration until human approval:

1. **Phase Complete** - Review before starting next phase
2. **Human Review Required** - Task flagged for review
3. **Budget Limit** - Token usage threshold reached
4. **External Action** - Need to send email, make API call, etc.

When a checkpoint triggers:
1. Orchestration pauses
2. Notification sent to user (Signal, etc.)
3. User reviews and approves/rejects
4. Orchestration resumes or handles rejection

## Implementation Priority

1. **Core API** - spawn endpoint, task session tracking
2. **Context Handoff** - dependency notes loading
3. **Progress Tracking** - orchestration_runs table, status updates
4. **Dashboard** - React component for progress view
5. **Checkpoints** - human-in-the-loop system
