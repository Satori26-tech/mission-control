import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { subtasks as subtasksApi } from '@/lib/api'
import type { Subtask } from '@/types'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Checkbox } from '@/components/ui/checkbox'
import { toast } from 'sonner'
import { Plus, Trash2, GripVertical } from 'lucide-react'

interface SubtaskListProps {
  taskId: string
  readonly?: boolean
}

export function SubtaskList({ taskId, readonly = false }: SubtaskListProps) {
  const [newSubtaskTitle, setNewSubtaskTitle] = useState('')
  const [isAdding, setIsAdding] = useState(false)
  const queryClient = useQueryClient()

  const { data: subtaskList = [], isLoading } = useQuery({
    queryKey: ['subtasks', taskId],
    queryFn: () => subtasksApi.listByTask(taskId),
  })

  const createMutation = useMutation({
    mutationFn: (title: string) => subtasksApi.create({ taskId, title }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['subtasks', taskId] })
      setNewSubtaskTitle('')
      setIsAdding(false)
      toast.success('Subtask added')
    },
    onError: (error: Error) => {
      toast.error(error.message)
    },
  })

  const toggleMutation = useMutation({
    mutationFn: (id: string) => subtasksApi.toggle(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['subtasks', taskId] })
    },
    onError: (error: Error) => {
      toast.error(error.message)
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => subtasksApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['subtasks', taskId] })
      toast.success('Subtask removed')
    },
    onError: (error: Error) => {
      toast.error(error.message)
    },
  })

  const handleAdd = () => {
    if (!newSubtaskTitle.trim()) return
    createMutation.mutate(newSubtaskTitle.trim())
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      handleAdd()
    } else if (e.key === 'Escape') {
      setIsAdding(false)
      setNewSubtaskTitle('')
    }
  }

  const completedCount = subtaskList.filter(s => s.completed).length
  const totalCount = subtaskList.length
  const progressPercent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0

  if (isLoading) {
    return <div className="text-sm text-muted-foreground">Loading subtasks...</div>
  }

  return (
    <div className="space-y-3">
      {/* Progress indicator */}
      {totalCount > 0 && (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <div className="flex-1 h-1.5 bg-muted rounded-full overflow-hidden">
            <div 
              className="h-full bg-primary transition-all duration-300"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
          <span>{completedCount}/{totalCount}</span>
        </div>
      )}

      {/* Subtask list */}
      <div className="space-y-1">
        {subtaskList.map((subtask) => (
          <div
            key={subtask.id}
            className="flex items-center gap-2 p-2 rounded hover:bg-muted/50 group"
          >
            {!readonly && (
              <GripVertical className="h-4 w-4 text-muted-foreground opacity-0 group-hover:opacity-100 cursor-grab" />
            )}
            <Checkbox
              checked={subtask.completed}
              onCheckedChange={() => !readonly && toggleMutation.mutate(subtask.id)}
              disabled={readonly}
            />
            <span className={`flex-1 text-sm ${subtask.completed ? 'line-through text-muted-foreground' : ''}`}>
              {subtask.title}
            </span>
            {!readonly && (
              <Button
                variant="ghost"
                size="icon"
                className="h-6 w-6 opacity-0 group-hover:opacity-100"
                onClick={() => deleteMutation.mutate(subtask.id)}
              >
                <Trash2 className="h-3 w-3" />
              </Button>
            )}
          </div>
        ))}
      </div>

      {/* Add subtask */}
      {!readonly && (
        <>
          {isAdding ? (
            <div className="flex items-center gap-2">
              <Input
                value={newSubtaskTitle}
                onChange={(e) => setNewSubtaskTitle(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Subtask title..."
                className="h-8 text-sm"
                autoFocus
              />
              <Button size="sm" onClick={handleAdd} disabled={!newSubtaskTitle.trim()}>
                Add
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setIsAdding(false)}>
                Cancel
              </Button>
            </div>
          ) : (
            <Button
              variant="ghost"
              size="sm"
              className="w-full justify-start text-muted-foreground"
              onClick={() => setIsAdding(true)}
            >
              <Plus className="h-4 w-4 mr-2" />
              Add subtask
            </Button>
          )}
        </>
      )}
    </div>
  )
}
