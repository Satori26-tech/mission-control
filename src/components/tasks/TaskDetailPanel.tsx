import { useState, useEffect, useRef } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { X, Calendar, User, Folder, Flag, FileText, CheckSquare } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { tasks as tasksApi } from '@/lib/api'
import { cn, formatDate, getStatusLabel, getPriorityLabel } from '@/lib/utils'
import type { Task } from '@/types'
import { toast } from 'sonner'

interface TaskDetailPanelProps {
  task: Task | null
  open: boolean
  onClose: () => void
  onEdit?: (task: Task) => void
}

const STATUS_OPTIONS = [
  { value: 'backlog', label: 'Backlog' },
  { value: 'todo', label: 'To Do' },
  { value: 'in-progress', label: 'In Progress' },
  { value: 'in-review', label: 'In Review' },
  { value: 'blocked', label: 'Blocked' },
  { value: 'completed', label: 'Completed' },
]

const PRIORITY_OPTIONS = [
  { value: 'urgent', label: 'Urgent' },
  { value: 'high', label: 'High' },
  { value: 'medium', label: 'Medium' },
  { value: 'low', label: 'Low' },
]

const ASSIGNEE_OPTIONS = [
  { value: 'emma', label: 'Emma (AI)' },
  { value: 'human', label: 'Human' },
  { value: 'unassigned', label: 'Unassigned' },
]

export function TaskDetailPanel({ task, open, onClose }: TaskDetailPanelProps) {
  const queryClient = useQueryClient()
  const panelRef = useRef<HTMLDivElement>(null)
  
  // Editing states
  const [editingTitle, setEditingTitle] = useState(false)
  const [editingDescription, setEditingDescription] = useState(false)
  const [editingNotes, setEditingNotes] = useState(false)
  
  // Form values
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [workingNotes, setWorkingNotes] = useState('')
  const [status, setStatus] = useState('')
  const [priority, setPriority] = useState('')
  const [assignee, setAssignee] = useState('')
  
  // Sync form values when task changes
  useEffect(() => {
    if (task) {
      setTitle(task.title)
      setDescription(task.description || '')
      setWorkingNotes(task.workingNotes || '')
      setStatus(task.status)
      setPriority(task.priority)
      setAssignee(task.assignee)
    }
  }, [task])
  
  // Close editing when panel closes
  useEffect(() => {
    if (!open) {
      setEditingTitle(false)
      setEditingDescription(false)
      setEditingNotes(false)
    }
  }, [open])
  
  const updateMutation = useMutation({
    mutationFn: (data: Partial<Task>) => tasksApi.update(task!.id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] })
      toast.success('Task updated')
    },
    onError: () => {
      toast.error('Failed to update task')
    },
  })
  
  const handleTitleSave = () => {
    if (title.trim() && title !== task?.title) {
      updateMutation.mutate({ title: title.trim() })
    }
    setEditingTitle(false)
  }
  
  const handleDescriptionSave = () => {
    if (description !== task?.description) {
      updateMutation.mutate({ description: description.trim() || undefined })
    }
    setEditingDescription(false)
  }
  
  const handleNotesSave = () => {
    if (workingNotes !== task?.workingNotes) {
      updateMutation.mutate({ workingNotes: workingNotes.trim() || undefined })
    }
    setEditingNotes(false)
  }
  
  const handleStatusChange = (value: string) => {
    setStatus(value)
    updateMutation.mutate({ status: value as Task['status'] })
  }
  
  const handlePriorityChange = (value: string) => {
    setPriority(value)
    updateMutation.mutate({ priority: value as Task['priority'] })
  }
  
  const handleAssigneeChange = (value: string) => {
    setAssignee(value)
    updateMutation.mutate({ assignee: value as Task['assignee'] })
  }
  
  const handleOverlayClick = (e: React.MouseEvent) => {
    if (e.target === e.currentTarget) {
      onClose()
    }
  }
  
  if (!task || !open) return null
  
  return (
    <>
      {/* Overlay */}
      <div
        className="fixed inset-0 bg-black/50 z-40 transition-opacity"
        onClick={handleOverlayClick}
        data-testid="panel-overlay"
      />
      
      {/* Panel */}
      <div
        ref={panelRef}
        data-testid="task-detail-panel"
        className={cn(
          "fixed right-0 top-0 h-full w-full sm:w-[480px] bg-background border-l shadow-xl z-50",
          "transform transition-transform duration-300 ease-out",
          open ? "translate-x-0" : "translate-x-full"
        )}
      >
        {/* Header */}
        <div className="sticky top-0 bg-background border-b px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileText className="h-5 w-5 text-muted-foreground" />
            <span className="font-medium">Task Details</span>
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={onClose}
            aria-label="Close panel"
          >
            <X className="h-5 w-5" />
          </Button>
        </div>
        
        {/* Content */}
        <div className="overflow-y-auto h-[calc(100%-65px)] p-6 space-y-6">
          {/* Title */}
          <div>
            {editingTitle ? (
              <div className="space-y-2">
                <Label htmlFor="edit-title">Title</Label>
                <Input
                  id="edit-title"
                  aria-label="Title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  onBlur={handleTitleSave}
                  onKeyDown={(e) => e.key === 'Enter' && handleTitleSave()}
                  autoFocus
                />
              </div>
            ) : (
              <h2
                className="text-xl font-semibold cursor-pointer hover:text-primary transition-colors"
                onClick={() => setEditingTitle(true)}
              >
                {task.title}
              </h2>
            )}
          </div>
          
          {/* Badges */}
          <div className="flex flex-wrap gap-2">
            <Badge variant={task.status}>{getStatusLabel(task.status)}</Badge>
            <Badge variant={task.priority}>{getPriorityLabel(task.priority)}</Badge>
            {task.project && (
              <Badge variant="outline" style={{ borderColor: task.project.color }}>
                {task.project.name}
              </Badge>
            )}
            {task.phase && (
              <Badge variant="secondary">{task.phase.name}</Badge>
            )}
          </div>
          
          {/* Quick Actions - Status, Priority, Assignee */}
          <div className="grid grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label className="text-xs text-muted-foreground flex items-center gap-1">
                <CheckSquare className="h-3 w-3" />
                Status
              </Label>
              <Select value={status} onValueChange={handleStatusChange} data-testid="status-select">
                <SelectTrigger data-testid="status-select" className="h-9">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {STATUS_OPTIONS.map(opt => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            
            <div className="space-y-2">
              <Label className="text-xs text-muted-foreground flex items-center gap-1">
                <Flag className="h-3 w-3" />
                Priority
              </Label>
              <Select value={priority} onValueChange={handlePriorityChange} data-testid="priority-select">
                <SelectTrigger data-testid="priority-select" className="h-9">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PRIORITY_OPTIONS.map(opt => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            
            <div className="space-y-2">
              <Label className="text-xs text-muted-foreground flex items-center gap-1">
                <User className="h-3 w-3" />
                Assignee
              </Label>
              <Select value={assignee} onValueChange={handleAssigneeChange} data-testid="assignee-select">
                <SelectTrigger data-testid="assignee-select" className="h-9">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ASSIGNEE_OPTIONS.map(opt => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          
          {/* Description */}
          <div className="space-y-2">
            <Label className="text-xs text-muted-foreground">Description</Label>
            {editingDescription ? (
              <div>
                <Textarea
                  aria-label="Description"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  onBlur={handleDescriptionSave}
                  rows={4}
                  autoFocus
                  placeholder="Add a description..."
                />
              </div>
            ) : (
              <div
                className="min-h-[80px] p-3 border rounded-md cursor-pointer hover:border-primary transition-colors text-sm"
                onClick={() => setEditingDescription(true)}
              >
                {task.description || (
                  <span className="text-muted-foreground">Click to add description...</span>
                )}
              </div>
            )}
          </div>
          
          {/* Metadata */}
          <div className="space-y-3 pt-4 border-t">
            {task.project && (
              <div className="flex items-center gap-3 text-sm">
                <Folder className="h-4 w-4 text-muted-foreground" />
                <span className="text-muted-foreground">Project:</span>
                <span
                  className="font-medium"
                  style={{ color: task.project.color }}
                >
                  {task.project.name}
                </span>
              </div>
            )}
            
            {task.dueDate && (
              <div className="flex items-center gap-3 text-sm">
                <Calendar className="h-4 w-4 text-muted-foreground" />
                <span className="text-muted-foreground">Due:</span>
                <span className="font-medium">{formatDate(task.dueDate)}</span>
              </div>
            )}
            
            <div className="flex items-center gap-3 text-sm">
              <User className="h-4 w-4 text-muted-foreground" />
              <span className="text-muted-foreground">Assignee:</span>
              <span className="font-medium capitalize">{task.assignee}</span>
            </div>
          </div>
          
          {/* Working Notes */}
          <div className="space-y-2 pt-4 border-t">
            <Label className="text-xs text-muted-foreground">Working Notes</Label>
            {editingNotes ? (
              <Textarea
                aria-label="Working Notes"
                value={workingNotes}
                onChange={(e) => setWorkingNotes(e.target.value)}
                onBlur={handleNotesSave}
                rows={6}
                autoFocus
                placeholder="Add working notes for context..."
              />
            ) : (
              <div
                className="min-h-[100px] p-3 border rounded-md cursor-pointer hover:border-primary transition-colors text-sm whitespace-pre-wrap"
                onClick={() => setEditingNotes(true)}
              >
                {task.workingNotes || (
                  <span className="text-muted-foreground">Click to add working notes...</span>
                )}
              </div>
            )}
          </div>
          
          {/* Timestamps */}
          <div className="text-xs text-muted-foreground pt-4 border-t space-y-1">
            <p>Created: {formatDate(task.createdAt)}</p>
            <p>Updated: {formatDate(task.updatedAt)}</p>
          </div>
        </div>
      </div>
    </>
  )
}
