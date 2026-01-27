import { useQuery } from '@tanstack/react-query'
import { Plus, CheckCircle, Clock, AlertCircle, Folder } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { AgentStatus } from '@/components/agent/AgentStatus'
import { ClaudeUsage } from '@/components/dashboard/ClaudeUsage'
import { TaskCard } from '@/components/tasks/TaskCard'
import { TaskForm } from '@/components/tasks/TaskForm'
import { TaskDetailPanel } from '@/components/tasks/TaskDetailPanel'
import { 
  DashboardStatsSkeleton, 
  DashboardTasksSkeleton,
  ProjectsOverviewSkeleton,
  ActivityListSkeleton 
} from '@/components/skeletons'
import { tasks as tasksApi, projects as projectsApi, activity as activityApi } from '@/lib/api'
import { formatRelativeTime } from '@/lib/utils'
import { useState } from 'react'
import type { Task } from '@/types'

export function Dashboard() {
  const [taskFormOpen, setTaskFormOpen] = useState(false)
  const [editingTask, setEditingTask] = useState<Task | null>(null)
  const [selectedTask, setSelectedTask] = useState<Task | null>(null)
  const [detailPanelOpen, setDetailPanelOpen] = useState(false)
  
  const { data: tasks, isLoading: tasksLoading } = useQuery({
    queryKey: ['tasks'],
    queryFn: () => tasksApi.list(),
    refetchInterval: 10000, // Auto-refresh every 10 seconds
  })
  
  const { data: projects, isLoading: projectsLoading } = useQuery({
    queryKey: ['projects'],
    queryFn: projectsApi.list,
    refetchInterval: 10000,
  })
  
  const { data: recentActivity, isLoading: activityLoading } = useQuery({
    queryKey: ['activity'],
    queryFn: () => activityApi.list(10),
    refetchInterval: 5000, // Activity refreshes every 5 seconds
  })
  
  // Stats
  const todoTasks = tasks?.filter(t => t.status === 'todo') || []
  const inProgressTasks = tasks?.filter(t => t.status === 'in-progress') || []
  const completedToday = tasks?.filter(t => {
    if (t.status !== 'completed') return false
    const today = new Date().toDateString()
    return new Date(t.updatedAt).toDateString() === today
  }) || []
  const blockedTasks = tasks?.filter(t => t.status === 'blocked') || []
  
  const handleEditTask = (task: Task) => {
    setEditingTask(task)
    setTaskFormOpen(true)
  }
  
  const handleTaskClick = (task: Task) => {
    setSelectedTask(task)
    setDetailPanelOpen(true)
  }
  
  return (
    <div className="p-4 md:p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Dashboard</h1>
          <p className="text-muted-foreground">Overview of tasks and projects</p>
        </div>
        <Button onClick={() => { setEditingTask(null); setTaskFormOpen(true) }}>
          <Plus className="h-4 w-4 mr-2" />
          New Task
        </Button>
      </div>
      
      {/* Stats Grid */}
      {tasksLoading ? (
        <DashboardStatsSkeleton />
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-lg bg-blue-500/10 flex items-center justify-center">
                  <Clock className="h-5 w-5 text-blue-500" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{todoTasks.length}</p>
                  <p className="text-xs text-muted-foreground">To Do</p>
                </div>
              </div>
            </CardContent>
          </Card>
          
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-lg bg-amber-500/10 flex items-center justify-center">
                  <Clock className="h-5 w-5 text-amber-500" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{inProgressTasks.length}</p>
                  <p className="text-xs text-muted-foreground">In Progress</p>
                </div>
              </div>
            </CardContent>
          </Card>
          
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-lg bg-emerald-500/10 flex items-center justify-center">
                  <CheckCircle className="h-5 w-5 text-emerald-500" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{completedToday.length}</p>
                  <p className="text-xs text-muted-foreground">Done Today</p>
                </div>
              </div>
            </CardContent>
          </Card>
          
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-lg bg-red-500/10 flex items-center justify-center">
                  <AlertCircle className="h-5 w-5 text-red-500" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{blockedTasks.length}</p>
                  <p className="text-xs text-muted-foreground">Blocked</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
      
      {/* Main Grid */}
      <div className="grid md:grid-cols-3 gap-6">
        {/* Left Column - Tasks */}
        <div className="md:col-span-2 space-y-6">
          {tasksLoading ? (
            <DashboardTasksSkeleton />
          ) : (
            <>
              {/* In Progress */}
              {inProgressTasks.length > 0 && (
                <div>
                  <h2 className="font-semibold mb-3 flex items-center gap-2">
                    <div className="h-2 w-2 rounded-full bg-amber-500" />
                    In Progress
                  </h2>
                  <div className="space-y-3">
                    {inProgressTasks.map(task => (
                      <div key={task.id} onClick={() => handleTaskClick(task)} className="cursor-pointer">
                        <TaskCard task={task} onEdit={handleEditTask} />
                      </div>
                    ))}
                  </div>
                </div>
              )}
              
              {/* To Do */}
              {todoTasks.length > 0 && (
                <div>
                  <h2 className="font-semibold mb-3 flex items-center gap-2">
                    <div className="h-2 w-2 rounded-full bg-blue-500" />
                    To Do
                  </h2>
                  <div className="space-y-3">
                    {todoTasks.slice(0, 5).map(task => (
                      <div key={task.id} onClick={() => handleTaskClick(task)} className="cursor-pointer">
                        <TaskCard task={task} onEdit={handleEditTask} />
                      </div>
                    ))}
                    {todoTasks.length > 5 && (
                      <p className="text-sm text-muted-foreground text-center py-2">
                        +{todoTasks.length - 5} more tasks
                      </p>
                    )}
                  </div>
                </div>
              )}
              
              {/* Empty State */}
              {!inProgressTasks.length && !todoTasks.length && (
                <Card className="p-8 text-center">
                  <p className="text-muted-foreground mb-4">No active tasks</p>
                  <Button onClick={() => { setEditingTask(null); setTaskFormOpen(true) }}>
                    <Plus className="h-4 w-4 mr-2" />
                    Create your first task
                  </Button>
                </Card>
              )}
            </>
          )}
        </div>
        
        {/* Right Column - Status & Activity */}
        <div className="space-y-6">
          {/* Claude Usage */}
          <ClaudeUsage />
          
          {/* Agent Status */}
          <AgentStatus />
          
          {/* Projects Overview */}
          {projectsLoading ? (
            <ProjectsOverviewSkeleton />
          ) : (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-lg flex items-center gap-2">
                  <Folder className="h-5 w-5" />
                  Projects
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {projects?.slice(0, 4).map(project => (
                  <div key={project.id} className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div 
                        className="h-3 w-3 rounded-full" 
                        style={{ backgroundColor: project.color || '#888' }}
                      />
                      <span className="text-sm">{project.name}</span>
                    </div>
                    <span className="text-xs text-muted-foreground">
                      {project.completedCount}/{project.taskCount}
                    </span>
                  </div>
                ))}
                {!projects?.length && (
                  <p className="text-sm text-muted-foreground">No projects yet</p>
                )}
              </CardContent>
            </Card>
          )}
          
          {/* Recent Activity */}
          {activityLoading ? (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-lg">Recent Activity</CardTitle>
              </CardHeader>
              <CardContent>
                <ActivityListSkeleton count={5} />
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-lg">Recent Activity</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {recentActivity?.slice(0, 5).map(activity => (
                  <div key={activity.id} className="flex items-start gap-2 text-sm">
                    <div className="h-2 w-2 rounded-full bg-primary mt-1.5 shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="truncate">
                        <span className="capitalize">{activity.actor}</span>
                        {' '}{activity.action}{' '}
                        {activity.entityType}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {formatRelativeTime(activity.createdAt)}
                      </p>
                    </div>
                  </div>
                ))}
                {!recentActivity?.length && (
                  <p className="text-sm text-muted-foreground">No recent activity</p>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </div>
      
      {/* Task Form Modal */}
      <TaskForm
        task={editingTask}
        open={taskFormOpen}
        onOpenChange={(open) => {
          setTaskFormOpen(open)
          if (!open) setEditingTask(null)
        }}
      />
      
      {/* Task Detail Panel */}
      <TaskDetailPanel
        task={selectedTask}
        open={detailPanelOpen}
        onClose={() => {
          setDetailPanelOpen(false)
          setSelectedTask(null)
        }}
      />
    </div>
  )
}
