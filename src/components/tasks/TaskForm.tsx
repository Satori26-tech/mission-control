import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import { tasks as tasksApi, projects as projectsApi, phasesApi } from '@/lib/api'
import type { Task } from '@/types'
import { toast } from 'sonner'

const taskSchema = z.object({
  title: z.string().min(1, 'Title is required'),
  description: z.string().optional(),
  status: z.enum(['backlog', 'todo', 'in-progress', 'in-review', 'blocked', 'completed']),
  priority: z.enum(['low', 'medium', 'high', 'urgent']),
  projectId: z.string().optional(),
  phaseId: z.string().optional(),
  assignee: z.enum(['agent', 'human', 'sub-agent']),
  dueDate: z.string().optional(),
})

type TaskFormData = z.infer<typeof taskSchema>

interface TaskFormProps {
  task?: Task | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function TaskForm({ task, open, onOpenChange }: TaskFormProps) {
  const queryClient = useQueryClient()
  const isEditing = !!task
  
  const { data: projects } = useQuery({
    queryKey: ['projects'],
    queryFn: projectsApi.list,
  })
  
  const [selectedProjectId, setSelectedProjectId] = useState<string>('')
  
  const form = useForm<TaskFormData>({
    resolver: zodResolver(taskSchema),
    defaultValues: {
      title: '',
      description: '',
      status: 'backlog',
      priority: 'medium',
      projectId: '',
      phaseId: '',
      assignee: 'agent',
      dueDate: '',
    },
  })
  
  // Fetch phases for selected project
  const { data: phases } = useQuery({
    queryKey: ['phases', selectedProjectId],
    queryFn: () => selectedProjectId ? phasesApi.listByProject(selectedProjectId) : Promise.resolve([]),
    enabled: !!selectedProjectId,
  })
  
  useEffect(() => {
    if (task) {
      form.reset({
        title: task.title,
        description: task.description || '',
        status: task.status,
        priority: task.priority,
        projectId: task.projectId || '',
        phaseId: task.phaseId || '',
        assignee: task.assignee,
        dueDate: task.dueDate || '',
      })
      setSelectedProjectId(task.projectId || '')
    } else {
      form.reset({
        title: '',
        description: '',
        status: 'backlog',
        priority: 'medium',
        projectId: '',
        phaseId: '',
        assignee: 'agent',
        dueDate: '',
      })
      setSelectedProjectId('')
    }
  }, [task, form])
  
  const createMutation = useMutation({
    mutationFn: (data: TaskFormData) => tasksApi.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] })
      toast.success('Task created')
      onOpenChange(false)
    },
    onError: () => {
      toast.error('Failed to create task')
    },
  })
  
  const updateMutation = useMutation({
    mutationFn: (data: TaskFormData) => tasksApi.update(task!.id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] })
      toast.success('Task updated')
      onOpenChange(false)
    },
    onError: () => {
      toast.error('Failed to update task')
    },
  })
  
  const onSubmit = (data: TaskFormData) => {
    // Convert empty strings to undefined
    const cleanedData = {
      ...data,
      projectId: data.projectId || undefined,
      phaseId: data.phaseId || undefined,
      dueDate: data.dueDate || undefined,
    }
    
    if (isEditing) {
      updateMutation.mutate(cleanedData)
    } else {
      createMutation.mutate(cleanedData)
    }
  }
  
  const isLoading = createMutation.isPending || updateMutation.isPending
  
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>{isEditing ? 'Edit Task' : 'New Task'}</DialogTitle>
        </DialogHeader>
        
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="title">Title</Label>
            <Input
              id="title"
              placeholder="Task title..."
              {...form.register('title')}
            />
            {form.formState.errors.title && (
              <p className="text-sm text-destructive">
                {form.formState.errors.title.message}
              </p>
            )}
          </div>
          
          <div className="space-y-2">
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              placeholder="Detailed instructions..."
              rows={4}
              {...form.register('description')}
            />
          </div>
          
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Status</Label>
              <Select
                value={form.watch('status')}
                onValueChange={(value) => form.setValue('status', value as TaskFormData['status'])}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="backlog">Backlog</SelectItem>
                  <SelectItem value="todo">To Do</SelectItem>
                  <SelectItem value="in-progress">In Progress</SelectItem>
                  <SelectItem value="in-review">In Review</SelectItem>
                  <SelectItem value="blocked">Blocked</SelectItem>
                  <SelectItem value="completed">Completed</SelectItem>
                </SelectContent>
              </Select>
            </div>
            
            <div className="space-y-2">
              <Label>Priority</Label>
              <Select
                value={form.watch('priority')}
                onValueChange={(value) => form.setValue('priority', value as TaskFormData['priority'])}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="low">Low</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="high">High</SelectItem>
                  <SelectItem value="urgent">Urgent</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Project</Label>
              <Select
                value={form.watch('projectId') || 'none'}
                onValueChange={(value) => {
                  const newProjectId = value === 'none' ? '' : value
                  form.setValue('projectId', newProjectId)
                  setSelectedProjectId(newProjectId)
                  form.setValue('phaseId', '') // Reset phase when project changes
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select project" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No project</SelectItem>
                  {projects?.map((project) => (
                    <SelectItem key={project.id} value={project.id}>
                      {project.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            
            <div className="space-y-2">
              <Label>Phase</Label>
              <Select
                value={form.watch('phaseId') || 'none'}
                onValueChange={(value) => form.setValue('phaseId', value === 'none' ? '' : value)}
                disabled={!selectedProjectId || !phases?.length}
              >
                <SelectTrigger>
                  <SelectValue placeholder={!selectedProjectId ? "Select project first" : phases?.length ? "Select phase" : "No phases"} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No phase</SelectItem>
                  {phases?.map((phase) => (
                    <SelectItem key={phase.id} value={phase.id}>
                      {phase.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          
          <div className="space-y-2">
            <Label>Assignee</Label>
            <Select
              value={form.watch('assignee')}
              onValueChange={(value) => form.setValue('assignee', value as TaskFormData['assignee'])}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="agent">Agent</SelectItem>
                <SelectItem value="human">Human</SelectItem>
                <SelectItem value="sub-agent">Sub-agent</SelectItem>
              </SelectContent>
            </Select>
          </div>
          
          <div className="space-y-2">
            <Label htmlFor="dueDate">Due Date</Label>
            <Input
              id="dueDate"
              type="date"
              {...form.register('dueDate')}
            />
          </div>
          
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isLoading}>
              {isLoading ? 'Saving...' : isEditing ? 'Save Changes' : 'Create Task'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
