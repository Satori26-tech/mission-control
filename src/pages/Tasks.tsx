import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Plus, Filter, Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { TaskCard } from '@/components/tasks/TaskCard'
import { TaskForm } from '@/components/tasks/TaskForm'
import { TaskDetailPanel } from '@/components/tasks/TaskDetailPanel'
import { TaskGridSkeleton } from '@/components/skeletons'
import { tasks as tasksApi } from '@/lib/api'
import type { Task } from '@/types'

export function Tasks() {
  const [taskFormOpen, setTaskFormOpen] = useState(false)
  const [editingTask, setEditingTask] = useState<Task | null>(null)
  const [selectedTask, setSelectedTask] = useState<Task | null>(null)
  const [detailPanelOpen, setDetailPanelOpen] = useState(false)
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [priorityFilter, setPriorityFilter] = useState<string>('all')
  const [searchQuery, setSearchQuery] = useState('')
  
  const { data: tasks, isLoading } = useQuery({
    queryKey: ['tasks'],
    queryFn: () => tasksApi.list(),
    refetchInterval: 10000, // Auto-refresh every 10 seconds
  })
  
  // Status priority order (lower = show first)
  const statusOrder: Record<string, number> = {
    'in-progress': 0,
    'in-review': 1,
    'blocked': 2,
    'todo': 3,
    'backlog': 4,
    'completed': 5,
  }
  
  // Filter and sort tasks - in-progress first, completed last
  const filteredTasks = tasks?.filter(task => {
    if (statusFilter !== 'all' && task.status !== statusFilter) return false
    if (priorityFilter !== 'all' && task.priority !== priorityFilter) return false
    if (searchQuery && !task.title.toLowerCase().includes(searchQuery.toLowerCase())) return false
    return true
  }).sort((a, b) => {
    // First sort by status priority
    const statusDiff = (statusOrder[a.status] ?? 4) - (statusOrder[b.status] ?? 4)
    if (statusDiff !== 0) return statusDiff
    // Then by priority within same status
    const priorityOrder: Record<string, number> = { urgent: 0, high: 1, medium: 2, low: 3 }
    return (priorityOrder[a.priority] ?? 2) - (priorityOrder[b.priority] ?? 2)
  }) || []
  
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
          <h1 className="text-2xl font-bold">Tasks</h1>
          <p className="text-muted-foreground">Manage all your tasks</p>
        </div>
        <Button onClick={() => { setEditingTask(null); setTaskFormOpen(true) }}>
          <Plus className="h-4 w-4 mr-2" />
          New Task
        </Button>
      </div>
      
      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search tasks..."
            className="pl-9"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
        
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-full sm:w-[150px]">
            <Filter className="h-4 w-4 mr-2" />
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            <SelectItem value="backlog">Backlog</SelectItem>
            <SelectItem value="todo">To Do</SelectItem>
            <SelectItem value="in-progress">In Progress</SelectItem>
            <SelectItem value="in-review">In Review</SelectItem>
            <SelectItem value="blocked">Blocked</SelectItem>
            <SelectItem value="completed">Completed</SelectItem>
          </SelectContent>
        </Select>
        
        <Select value={priorityFilter} onValueChange={setPriorityFilter}>
          <SelectTrigger className="w-full sm:w-[150px]">
            <SelectValue placeholder="Priority" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Priority</SelectItem>
            <SelectItem value="urgent">Urgent</SelectItem>
            <SelectItem value="high">High</SelectItem>
            <SelectItem value="medium">Medium</SelectItem>
            <SelectItem value="low">Low</SelectItem>
          </SelectContent>
        </Select>
      </div>
      
      {/* Tasks Grid */}
      {isLoading ? (
        <TaskGridSkeleton count={6} />
      ) : filteredTasks.length > 0 ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filteredTasks.map(task => (
            <div key={task.id} onClick={() => handleTaskClick(task)} className="cursor-pointer">
              <TaskCard task={task} onEdit={handleEditTask} />
            </div>
          ))}
        </div>
      ) : (
        <div className="text-center py-12">
          <p className="text-muted-foreground mb-4">
            {searchQuery || statusFilter !== 'all' || priorityFilter !== 'all'
              ? 'No tasks match your filters'
              : 'No tasks yet'}
          </p>
          <Button onClick={() => { setEditingTask(null); setTaskFormOpen(true) }}>
            <Plus className="h-4 w-4 mr-2" />
            Create a task
          </Button>
        </div>
      )}
      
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
