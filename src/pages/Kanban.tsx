import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { TaskForm } from '@/components/tasks/TaskForm'
import { tasks as tasksApi } from '@/lib/api'
import { cn, getStatusLabel, getPriorityLabel } from '@/lib/utils'
import type { Task, TaskStatus } from '@/types'
import { toast } from 'sonner'

const columns: { id: TaskStatus; title: string; color: string }[] = [
  { id: 'backlog', title: 'Backlog', color: 'border-gray-500' },
  { id: 'todo', title: 'To Do', color: 'border-blue-500' },
  { id: 'in-progress', title: 'In Progress', color: 'border-yellow-500' },
  { id: 'in-review', title: 'In Review', color: 'border-purple-500' },
  { id: 'completed', title: 'Completed', color: 'border-green-500' },
]

interface KanbanCardProps {
  task: Task
  onEdit: (task: Task) => void
  onDragStart: (e: React.DragEvent, task: Task) => void
}

function KanbanCard({ task, onEdit, onDragStart }: KanbanCardProps) {
  return (
    <div
      draggable
      onDragStart={(e) => onDragStart(e, task)}
      onClick={() => onEdit(task)}
      className="bg-card border rounded-lg p-3 cursor-pointer hover:border-primary/50 transition-colors"
    >
      <h4 className="font-medium text-sm mb-2 line-clamp-2">{task.title}</h4>
      
      <div className="flex flex-wrap gap-1.5">
        <Badge variant={task.priority as "low" | "medium" | "high" | "urgent"} className="text-xs">
          {getPriorityLabel(task.priority)}
        </Badge>
        
        {task.project && (
          <Badge variant="outline" className="text-xs">
            {task.project.name}
          </Badge>
        )}
      </div>
      
      <div className="flex items-center gap-2 mt-2 text-xs text-muted-foreground">
        <span className="capitalize">{task.assignee}</span>
      </div>
    </div>
  )
}

export function Kanban() {
  const queryClient = useQueryClient()
  const [taskFormOpen, setTaskFormOpen] = useState(false)
  const [editingTask, setEditingTask] = useState<Task | null>(null)
  const [draggedTask, setDraggedTask] = useState<Task | null>(null)
  
  const { data: tasks, isLoading } = useQuery({
    queryKey: ['tasks'],
    queryFn: () => tasksApi.list(),
    refetchInterval: 10000, // Auto-refresh every 10 seconds
  })
  
  const updateMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: TaskStatus }) =>
      tasksApi.update(id, { status }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] })
      toast.success('Task moved')
    },
    onError: () => {
      toast.error('Failed to move task')
    },
  })
  
  const handleDragStart = (e: React.DragEvent, task: Task) => {
    setDraggedTask(task)
    e.dataTransfer.effectAllowed = 'move'
  }
  
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
  }
  
  const handleDrop = (e: React.DragEvent, status: TaskStatus) => {
    e.preventDefault()
    if (draggedTask && draggedTask.status !== status) {
      updateMutation.mutate({ id: draggedTask.id, status })
    }
    setDraggedTask(null)
  }
  
  const handleEditTask = (task: Task) => {
    setEditingTask(task)
    setTaskFormOpen(true)
  }
  
  const getTasksByStatus = (status: TaskStatus) => 
    tasks?.filter(t => t.status === status) || []
  
  return (
    <div className="p-4 md:p-6 h-[calc(100vh-4rem)] md:h-screen flex flex-col">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold">Kanban Board</h1>
          <p className="text-muted-foreground">Drag and drop to update status</p>
        </div>
        <Button onClick={() => { setEditingTask(null); setTaskFormOpen(true) }}>
          <Plus className="h-4 w-4 mr-2" />
          New Task
        </Button>
      </div>
      
      {/* Kanban Board */}
      <div className="flex-1 overflow-x-auto pb-4">
        <div className="flex gap-4 min-w-max h-full">
          {columns.map(column => (
            <div
              key={column.id}
              className="w-72 flex flex-col"
              onDragOver={handleDragOver}
              onDrop={(e) => handleDrop(e, column.id)}
            >
              <Card className={cn("flex-1 flex flex-col border-t-4", column.color)}>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium flex items-center justify-between">
                    {column.title}
                    <Badge variant="secondary" className="ml-2">
                      {getTasksByStatus(column.id).length}
                    </Badge>
                  </CardTitle>
                </CardHeader>
                <CardContent className="flex-1 overflow-y-auto space-y-3 pb-4">
                  {isLoading ? (
                    <div className="space-y-3">
                      {[1, 2].map(i => (
                        <div key={i} className="h-24 bg-muted rounded-lg animate-pulse" />
                      ))}
                    </div>
                  ) : (
                    <>
                      {getTasksByStatus(column.id).map(task => (
                        <KanbanCard
                          key={task.id}
                          task={task}
                          onEdit={handleEditTask}
                          onDragStart={handleDragStart}
                        />
                      ))}
                      
                      {getTasksByStatus(column.id).length === 0 && (
                        <div className="h-24 border-2 border-dashed rounded-lg flex items-center justify-center">
                          <p className="text-xs text-muted-foreground">Drop here</p>
                        </div>
                      )}
                    </>
                  )}
                </CardContent>
              </Card>
            </div>
          ))}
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
    </div>
  )
}
