import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { labels as labelsApi } from '@/lib/api'
import type { Label } from '@/types'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { toast } from 'sonner'
import { Plus, X, Tag, Check } from 'lucide-react'

interface LabelSelectorProps {
  taskId: string
  selectedLabels: Label[]
  onLabelsChange?: (labels: Label[]) => void
  readonly?: boolean
}

const PRESET_COLORS = [
  '#ef4444', // red
  '#f97316', // orange
  '#eab308', // yellow
  '#22c55e', // green
  '#06b6d4', // cyan
  '#3b82f6', // blue
  '#8b5cf6', // violet
  '#ec4899', // pink
  '#6b7280', // gray
]

export function LabelSelector({ taskId, selectedLabels, onLabelsChange, readonly = false }: LabelSelectorProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [newLabelName, setNewLabelName] = useState('')
  const [newLabelColor, setNewLabelColor] = useState(PRESET_COLORS[0])
  const [isCreating, setIsCreating] = useState(false)
  const queryClient = useQueryClient()

  const { data: allLabels = [] } = useQuery({
    queryKey: ['labels'],
    queryFn: () => labelsApi.list(),
  })

  const addToTaskMutation = useMutation({
    mutationFn: (labelId: string) => labelsApi.addToTask(taskId, labelId),
    onSuccess: (newLabels) => {
      queryClient.invalidateQueries({ queryKey: ['labels', 'task', taskId] })
      onLabelsChange?.(newLabels)
    },
    onError: (error: Error) => {
      toast.error(error.message)
    },
  })

  const removeFromTaskMutation = useMutation({
    mutationFn: (labelId: string) => labelsApi.removeFromTask(taskId, labelId),
    onSuccess: (newLabels) => {
      queryClient.invalidateQueries({ queryKey: ['labels', 'task', taskId] })
      onLabelsChange?.(newLabels)
    },
    onError: (error: Error) => {
      toast.error(error.message)
    },
  })

  const createLabelMutation = useMutation({
    mutationFn: (data: { name: string; color: string }) => labelsApi.create(data),
    onSuccess: (newLabel) => {
      queryClient.invalidateQueries({ queryKey: ['labels'] })
      setNewLabelName('')
      setIsCreating(false)
      // Auto-add to task
      addToTaskMutation.mutate(newLabel.id)
      toast.success('Label created')
    },
    onError: (error: Error) => {
      toast.error(error.message)
    },
  })

  const handleToggleLabel = (label: Label) => {
    const isSelected = selectedLabels.some(l => l.id === label.id)
    if (isSelected) {
      removeFromTaskMutation.mutate(label.id)
    } else {
      addToTaskMutation.mutate(label.id)
    }
  }

  const handleCreateLabel = () => {
    if (!newLabelName.trim()) return
    createLabelMutation.mutate({ name: newLabelName.trim(), color: newLabelColor })
  }

  return (
    <div className="space-y-2">
      {/* Selected labels display */}
      <div className="flex flex-wrap gap-1">
        {selectedLabels.map((label) => (
          <Badge
            key={label.id}
            variant="secondary"
            className="gap-1"
            style={{ 
              backgroundColor: label.color ? `${label.color}20` : undefined,
              borderColor: label.color,
              color: label.color,
            }}
          >
            {label.name}
            {!readonly && (
              <X
                className="h-3 w-3 cursor-pointer hover:opacity-70"
                onClick={() => removeFromTaskMutation.mutate(label.id)}
              />
            )}
          </Badge>
        ))}
        
        {!readonly && (
          <Popover open={isOpen} onOpenChange={setIsOpen}>
            <PopoverTrigger asChild>
              <Button variant="ghost" size="sm" className="h-6 px-2">
                <Tag className="h-3 w-3 mr-1" />
                Add Label
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-64 p-2" align="start">
              <div className="space-y-2">
                {/* Existing labels */}
                <div className="space-y-1 max-h-40 overflow-y-auto">
                  {allLabels.map((label) => {
                    const isSelected = selectedLabels.some(l => l.id === label.id)
                    return (
                      <div
                        key={label.id}
                        className="flex items-center gap-2 p-1.5 rounded cursor-pointer hover:bg-muted"
                        onClick={() => handleToggleLabel(label)}
                      >
                        <div
                          className="w-3 h-3 rounded-full"
                          style={{ backgroundColor: label.color || '#6b7280' }}
                        />
                        <span className="flex-1 text-sm">{label.name}</span>
                        {isSelected && <Check className="h-4 w-4 text-primary" />}
                      </div>
                    )
                  })}
                  {allLabels.length === 0 && !isCreating && (
                    <p className="text-sm text-muted-foreground p-2">No labels yet</p>
                  )}
                </div>

                {/* Create new label */}
                {isCreating ? (
                  <div className="space-y-2 pt-2 border-t">
                    <Input
                      value={newLabelName}
                      onChange={(e) => setNewLabelName(e.target.value)}
                      placeholder="Label name..."
                      className="h-8 text-sm"
                      autoFocus
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleCreateLabel()
                        if (e.key === 'Escape') setIsCreating(false)
                      }}
                    />
                    <div className="flex gap-1">
                      {PRESET_COLORS.map((color) => (
                        <button
                          key={color}
                          type="button"
                          className={`w-5 h-5 rounded-full ${newLabelColor === color ? 'ring-2 ring-offset-2 ring-primary' : ''}`}
                          style={{ backgroundColor: color }}
                          onClick={() => setNewLabelColor(color)}
                        />
                      ))}
                    </div>
                    <div className="flex gap-1">
                      <Button size="sm" className="flex-1" onClick={handleCreateLabel}>
                        Create
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setIsCreating(false)}>
                        Cancel
                      </Button>
                    </div>
                  </div>
                ) : (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="w-full justify-start"
                    onClick={() => setIsCreating(true)}
                  >
                    <Plus className="h-4 w-4 mr-2" />
                    Create new label
                  </Button>
                )}
              </div>
            </PopoverContent>
          </Popover>
        )}
      </div>
    </div>
  )
}
