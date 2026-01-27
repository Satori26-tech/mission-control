import { Router } from 'express'
import { db } from '../db/index.js'
import { tasks, projects, phases, taskDependencies } from '../db/schema.js'
import { eq, and, inArray } from 'drizzle-orm'
import { authMiddleware } from '../middleware/auth.js'

const router = Router()

/**
 * Generate a spawn prompt for a task
 * Includes project context, phase info, working notes, and dependency context
 */
function generateSpawnPrompt(
  task: any,
  project: any,
  phase: any | null,
  dependencyNotes: string[],
  files: Array<{ path: string; content: string }>
): string {
  const lines: string[] = []
  
  lines.push('# Task Assignment')
  lines.push('')
  lines.push('You are a sub-agent working on a specific task within a larger project.')
  lines.push('Work autonomously until the task is complete, updating your progress along the way.')
  lines.push('')
  
  lines.push('## Your Task')
  lines.push(`**Title:** ${task.title}`)
  lines.push(`**Priority:** ${task.priority}`)
  lines.push(`**Status:** ${task.status}`)
  lines.push('')
  
  if (task.description) {
    lines.push(task.description)
    lines.push('')
  }
  
  lines.push('## Project Context')
  lines.push(`**Project:** ${project.name}`)
  if (phase) {
    lines.push(`**Phase:** ${phase.name}`)
  }
  lines.push('')
  
  if (project.goal) {
    lines.push('### Goal')
    lines.push(project.goal)
    lines.push('')
  }
  
  if (project.idea) {
    lines.push('### Context')
    lines.push(project.idea)
    lines.push('')
  }
  
  if (project.codebasePath) {
    lines.push(`**Codebase:** ${project.codebasePath}`)
    lines.push('')
  }
  
  if (task.workingNotes) {
    lines.push('## Working Notes (from previous sessions)')
    lines.push('')
    lines.push(task.workingNotes)
    lines.push('')
  }
  
  if (dependencyNotes.length > 0) {
    lines.push('## Context from Dependencies')
    lines.push('')
    lines.push('The following tasks were completed before this one. Their notes may contain relevant context:')
    lines.push('')
    for (const note of dependencyNotes) {
      lines.push(note)
      lines.push('')
    }
  }
  
  if (files.length > 0) {
    lines.push('## Referenced Files')
    lines.push('')
    for (const file of files) {
      lines.push(`### ${file.path}`)
      lines.push('```')
      // Truncate very large files
      const content = file.content.length > 8000 
        ? file.content.slice(0, 8000) + '\n... (truncated)'
        : file.content
      lines.push(content)
      lines.push('```')
      lines.push('')
    }
  }
  
  lines.push('## Instructions')
  lines.push('')
  lines.push('1. Work on this task until complete')
  lines.push('2. Update working notes frequently as you make progress')
  lines.push('3. When done, mark the task as completed with a summary')
  lines.push('4. If blocked, explain the blocker clearly')
  lines.push('')
  lines.push('## Mission Control API')
  lines.push('')
  lines.push('Update your progress using the Mission Control skill:')
  lines.push(`- Task ID: ${task.id}`)
  lines.push('- Update notes: PUT /api/tasks/{id} with workingNotes')
  lines.push('- Mark complete: PUT /api/tasks/{id} with status="completed"')
  lines.push('- Report blocker: PUT /api/tasks/{id} with status="blocked"')
  lines.push('')
  lines.push('---')
  lines.push('*Begin work on this task now.*')
  
  return lines.join('\n')
}

/**
 * GET /api/tasks/:id/spawn-prompt
 * Generate the spawn prompt for a task (preview, no actual spawning)
 */
router.get('/tasks/:id/spawn-prompt', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params
    
    const task = db.select().from(tasks).where(eq(tasks.id, id)).get()
    if (!task) {
      return res.status(404).json({ error: 'Task not found' })
    }
    
    const project = task.projectId 
      ? db.select().from(projects).where(eq(projects.id, task.projectId)).get()
      : null
    
    const phase = task.phaseId
      ? db.select().from(phases).where(eq(phases.id, task.phaseId)).get()
      : null
    
    // Get dependency notes
    const dependencyNotes: string[] = []
    const deps = db.select().from(taskDependencies).where(eq(taskDependencies.taskId, id)).all()
    
    for (const dep of deps) {
      const depTask = db.select().from(tasks).where(eq(tasks.id, dep.dependsOnTaskId)).get()
      if (depTask && depTask.workingNotes && depTask.status === 'completed') {
        dependencyNotes.push(`**${depTask.title}:**\n${depTask.workingNotes}`)
      }
    }
    
    // For now, skip file loading (would need to read from codebasePath)
    const files: Array<{ path: string; content: string }> = []
    
    const prompt = generateSpawnPrompt(
      task,
      project || { name: 'Unassigned', goal: '', idea: '' },
      phase,
      dependencyNotes,
      files
    )
    
    res.json({
      taskId: id,
      prompt,
      task: {
        id: task.id,
        title: task.title,
        status: task.status,
        priority: task.priority
      },
      project: project ? { id: project.id, name: project.name } : null,
      phase: phase ? { id: phase.id, name: phase.name } : null,
      dependencyCount: deps.length
    })
  } catch (error) {
    console.error('Error generating spawn prompt:', error)
    res.status(500).json({ error: 'Failed to generate spawn prompt' })
  }
})

/**
 * POST /api/tasks/:id/spawn
 * Spawn a sub-agent for a task
 * Note: This requires connection to Clawdbot Gateway
 */
router.post('/tasks/:id/spawn', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params
    const { model, thinking, includeProjectContext, includeDependencyNotes } = req.body
    
    const task = db.select().from(tasks).where(eq(tasks.id, id)).get()
    if (!task) {
      return res.status(404).json({ error: 'Task not found' })
    }
    
    // Check if task already has a running sub-agent
    if (task.subAgentSession) {
      return res.status(400).json({ 
        error: 'Task already has an active sub-agent session',
        sessionKey: task.subAgentSession
      })
    }
    
    const project = task.projectId 
      ? db.select().from(projects).where(eq(projects.id, task.projectId)).get()
      : null
    
    const phase = task.phaseId
      ? db.select().from(phases).where(eq(phases.id, task.phaseId)).get()
      : null
    
    // Get dependency notes if requested
    const dependencyNotes: string[] = []
    if (includeDependencyNotes !== false) {
      const deps = db.select().from(taskDependencies).where(eq(taskDependencies.taskId, id)).all()
      for (const dep of deps) {
        const depTask = db.select().from(tasks).where(eq(tasks.id, dep.dependsOnTaskId)).get()
        if (depTask && depTask.workingNotes && depTask.status === 'completed') {
          dependencyNotes.push(`**${depTask.title}:**\n${depTask.workingNotes}`)
        }
      }
    }
    
    // Generate prompt
    const prompt = generateSpawnPrompt(
      task,
      project || { name: 'Unassigned', goal: '', idea: '' },
      phase,
      dependencyNotes,
      []
    )
    
    // TODO: Actually spawn via Clawdbot Gateway WebSocket
    // For now, return the prompt that would be used
    
    // Check if Gateway is available
    const gatewayUrl = process.env.CLAWDBOT_GATEWAY_URL || 'ws://127.0.0.1:18789'
    
    // For now, just return what we would spawn with
    // Actual Gateway integration would use sessions_spawn tool
    res.json({
      taskId: id,
      prompt,
      config: {
        model: model || 'claude-sonnet-4',
        thinking: thinking || 'low'
      },
      message: 'Spawn prompt generated. Gateway integration pending.',
      // In a real implementation, we would:
      // 1. Connect to Gateway WebSocket
      // 2. Call sessions_spawn with the prompt
      // 3. Store the returned sessionKey in task.subAgentSession
      // 4. Return the sessionKey
    })
  } catch (error) {
    console.error('Error spawning sub-agent:', error)
    res.status(500).json({ error: 'Failed to spawn sub-agent' })
  }
})

/**
 * PUT /api/tasks/:id/subagent-status
 * Update sub-agent status for a task
 */
router.put('/tasks/:id/subagent-status', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params
    const { sessionKey, status, workingNotes } = req.body
    
    const task = db.select().from(tasks).where(eq(tasks.id, id)).get()
    if (!task) {
      return res.status(404).json({ error: 'Task not found' })
    }
    
    const updates: Record<string, any> = {
      updatedAt: new Date().toISOString()
    }
    
    if (sessionKey) {
      updates.subAgentSession = sessionKey
    }
    
    // Map sub-agent status to task status if appropriate
    if (status === 'completed') {
      updates.status = 'completed'
    } else if (status === 'running') {
      updates.status = 'in-progress'
    } else if (status === 'failed') {
      updates.status = 'blocked'
    }
    
    if (workingNotes) {
      // Append to existing notes
      const existingNotes = task.workingNotes || ''
      const timestamp = new Date().toISOString()
      updates.workingNotes = existingNotes 
        ? `${existingNotes}\n\n[${timestamp}] Sub-agent update:\n${workingNotes}`
        : `[${timestamp}] Sub-agent update:\n${workingNotes}`
    }
    
    db.update(tasks).set(updates).where(eq(tasks.id, id)).run()
    
    const updatedTask = db.select().from(tasks).where(eq(tasks.id, id)).get()
    res.json(updatedTask)
  } catch (error) {
    console.error('Error updating sub-agent status:', error)
    res.status(500).json({ error: 'Failed to update sub-agent status' })
  }
})

/**
 * GET /api/orchestration/progress/:projectId
 * Get orchestration progress dashboard data for a project
 */
router.get('/orchestration/progress/:projectId', authMiddleware, async (req, res) => {
  try {
    const { projectId } = req.params
    
    const project = db.select().from(projects).where(eq(projects.id, projectId)).get()
    if (!project) {
      return res.status(404).json({ error: 'Project not found' })
    }
    
    // Get all tasks for the project
    const projectTasks = db.select().from(tasks).where(eq(tasks.projectId, projectId)).all()
    
    // Calculate progress
    const progress = {
      total: projectTasks.length,
      completed: projectTasks.filter(t => t.status === 'completed').length,
      inProgress: projectTasks.filter(t => t.status === 'in-progress').length,
      blocked: projectTasks.filter(t => t.status === 'blocked').length,
      todo: projectTasks.filter(t => t.status === 'todo').length,
      backlog: projectTasks.filter(t => t.status === 'backlog').length
    }
    
    // Get active sub-agent tasks
    const activeTasks = projectTasks
      .filter(t => t.status === 'in-progress')
      .map(t => ({
        id: t.id,
        title: t.title,
        priority: t.priority,
        subAgentSession: t.subAgentSession,
        assignee: t.assignee
      }))
    
    // Get project phases with progress
    const projectPhases = db.select().from(phases)
      .where(eq(phases.projectId, projectId))
      .all()
    
    const phaseProgress = projectPhases.map(phase => {
      const phaseTasks = projectTasks.filter(t => t.phaseId === phase.id)
      return {
        id: phase.id,
        name: phase.name,
        total: phaseTasks.length,
        completed: phaseTasks.filter(t => t.status === 'completed').length,
        percentage: phaseTasks.length > 0 
          ? Math.round((phaseTasks.filter(t => t.status === 'completed').length / phaseTasks.length) * 100)
          : 0
      }
    })
    
    // Get recently completed tasks (last 5)
    const recentCompleted = projectTasks
      .filter(t => t.status === 'completed')
      .sort((a, b) => new Date(b.updatedAt || 0).getTime() - new Date(a.updatedAt || 0).getTime())
      .slice(0, 5)
      .map(t => ({
        id: t.id,
        title: t.title,
        completedAt: t.updatedAt
      }))
    
    res.json({
      project: {
        id: project.id,
        name: project.name,
        goal: project.goal
      },
      progress,
      progressPercentage: progress.total > 0 
        ? Math.round((progress.completed / progress.total) * 100)
        : 0,
      phases: phaseProgress,
      activeTasks,
      recentCompleted
    })
  } catch (error) {
    console.error('Error getting orchestration progress:', error)
    res.status(500).json({ error: 'Failed to get progress' })
  }
})

export default router
