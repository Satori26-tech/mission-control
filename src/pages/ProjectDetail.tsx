import { useParams, useNavigate, Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Columns3 } from 'lucide-react'
import { projects as projectsApi, tasks as tasksApi } from '@/lib/api'
import { PhaseManager } from '@/components/phases/PhaseManager'
import { TaskCard } from '@/components/tasks/TaskCard'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import type { Task } from '@/types'

export function ProjectDetail() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()

  const { data: project, isLoading: projectLoading } = useQuery({
    queryKey: ['project', id],
    queryFn: () => projectsApi.get(id!),
    enabled: !!id,
  })

  const { data: tasks, isLoading: tasksLoading } = useQuery({
    queryKey: ['tasks', { projectId: id }],
    queryFn: () => tasksApi.list({ projectId: id }),
    enabled: !!id,
    refetchInterval: 10000,
  })

  if (projectLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-muted-foreground">Loading project...</div>
      </div>
    )
  }

  if (!project) {
    return (
      <div className="flex flex-col items-center justify-center h-64 gap-4">
        <div className="text-muted-foreground">Project not found</div>
        <Button onClick={() => navigate('/projects')}>Back to Projects</Button>
      </div>
    )
  }

  // Group tasks by phase
  const tasksByPhase: Record<string, Task[]> = {}
  const unphasedTasks: Task[] = []
  
  tasks?.forEach(task => {
    if (task.phaseId && task.phase) {
      if (!tasksByPhase[task.phaseId]) {
        tasksByPhase[task.phaseId] = []
      }
      tasksByPhase[task.phaseId].push(task)
    } else {
      unphasedTasks.push(task)
    }
  })

  const completedCount = tasks?.filter(t => t.status === 'completed').length || 0
  const totalCount = tasks?.length || 0
  const progress = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <Button variant="ghost" size="sm" onClick={() => navigate('/projects')}>
              ← Back
            </Button>
          </div>
          <div className="flex items-center gap-3">
            {project.color && (
              <div
                className="w-4 h-4 rounded-full"
                style={{ backgroundColor: project.color }}
              />
            )}
            <h1 className="text-2xl font-bold">{project.name}</h1>
            <Badge variant={project.status === 'active' ? 'default' : 'secondary'}>
              {project.status}
            </Badge>
          </div>
          {project.description && (
            <p className="text-muted-foreground mt-2 max-w-2xl">
              {project.description}
            </p>
          )}
          {/* GISMO Goal & Idea */}
          {project.goal && (
            <div className="mt-4 p-4 bg-muted/50 rounded-lg max-w-2xl">
              <h3 className="text-sm font-semibold text-primary mb-1">🎯 Goal</h3>
              <p className="text-sm">{project.goal}</p>
              {project.idea && (
                <>
                  <h3 className="text-sm font-semibold text-primary mt-3 mb-1">💡 Idea</h3>
                  <p className="text-sm text-muted-foreground whitespace-pre-line">{project.idea}</p>
                </>
              )}
            </div>
          )}
        </div>
        <div className="text-right space-y-2">
          <div>
            <div className="text-2xl font-bold">{progress}%</div>
            <div className="text-sm text-muted-foreground">
              {completedCount} of {totalCount} tasks done
            </div>
          </div>
          <Link to={`/kanban?project=${id}`}>
            <Button variant="outline" size="sm">
              <Columns3 className="h-4 w-4 mr-2" />
              Kanban View
            </Button>
          </Link>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="h-2 bg-muted rounded-full overflow-hidden">
        <div
          className="h-full bg-primary transition-all"
          style={{ width: `${progress}%` }}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Phase Manager */}
        <div className="lg:col-span-1">
          <Card>
            <CardContent className="pt-6">
              <PhaseManager projectId={project.id} projectName={project.name} />
            </CardContent>
          </Card>
        </div>

        {/* Tasks by Phase */}
        <div className="lg:col-span-2 space-y-6">
          {/* Unphased Tasks */}
          {unphasedTasks.length > 0 && (
            <div>
              <h3 className="text-lg font-semibold mb-3 flex items-center gap-2">
                <span className="text-muted-foreground">📋</span>
                Unphased Tasks
                <Badge variant="outline">{unphasedTasks.length}</Badge>
              </h3>
              <div className="space-y-2">
                {unphasedTasks.map(task => (
                  <TaskCard key={task.id} task={task} />
                ))}
              </div>
            </div>
          )}

          {/* Phased Tasks */}
          {Object.entries(tasksByPhase).map(([phaseId, phaseTasks]) => {
            const phase = phaseTasks[0]?.phase
            if (!phase) return null
            
            const phaseCompleted = phaseTasks.filter(t => t.status === 'completed').length
            const phaseProgress = Math.round((phaseCompleted / phaseTasks.length) * 100)
            
            return (
              <div key={phaseId}>
                <h3 className="text-lg font-semibold mb-3 flex items-center gap-2">
                  <span className="text-muted-foreground">📦</span>
                  {phase.name}
                  <Badge variant="outline">{phaseTasks.length}</Badge>
                  <span className="text-sm font-normal text-muted-foreground">
                    {phaseProgress}% complete
                  </span>
                </h3>
                <div className="space-y-2">
                  {phaseTasks.map(task => (
                    <TaskCard key={task.id} task={task} />
                  ))}
                </div>
              </div>
            )
          })}

          {!tasks?.length && !tasksLoading && (
            <Card className="border-dashed">
              <CardContent className="py-12 text-center text-muted-foreground">
                <p>No tasks in this project yet.</p>
                <p className="text-sm mt-2">Create tasks and assign them to this project.</p>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}
