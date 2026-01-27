import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { phasesApi } from '@/lib/api'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { toast } from 'sonner'
import type { Phase } from '@/types'

interface PhaseManagerProps {
  projectId: string
  projectName: string
}

export function PhaseManager({ projectId, projectName }: PhaseManagerProps) {
  const queryClient = useQueryClient()
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [editingPhase, setEditingPhase] = useState<Phase | null>(null)
  const [newPhaseName, setNewPhaseName] = useState('')
  const [newPhaseDesc, setNewPhaseDesc] = useState('')
  const [newPhaseGoal, setNewPhaseGoal] = useState('')
  const [newPhaseIdea, setNewPhaseIdea] = useState('')

  const { data: phases, isLoading } = useQuery({
    queryKey: ['phases', projectId],
    queryFn: () => phasesApi.listByProject(projectId),
    refetchInterval: 10000,
  })

  const createMutation = useMutation({
    mutationFn: (data: { projectId: string; name: string; description?: string; goal?: string; idea?: string }) =>
      phasesApi.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['phases', projectId] })
      toast.success('Phase created')
      setIsCreateOpen(false)
      setNewPhaseName('')
      setNewPhaseDesc('')
      setNewPhaseGoal('')
      setNewPhaseIdea('')
    },
    onError: () => toast.error('Failed to create phase'),
  })

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<Phase> }) =>
      phasesApi.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['phases', projectId] })
      toast.success('Phase updated')
      setEditingPhase(null)
    },
    onError: () => toast.error('Failed to update phase'),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => phasesApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['phases', projectId] })
      queryClient.invalidateQueries({ queryKey: ['tasks'] })
      toast.success('Phase deleted')
    },
    onError: () => toast.error('Failed to delete phase'),
  })

  const reorderMutation = useMutation({
    mutationFn: (phaseIds: string[]) => phasesApi.reorder(phaseIds),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['phases', projectId] })
    },
  })

  const handleCreate = () => {
    if (!newPhaseName.trim()) return
    createMutation.mutate({
      projectId,
      name: newPhaseName.trim(),
      description: newPhaseDesc.trim() || undefined,
      goal: newPhaseGoal.trim() || undefined,
      idea: newPhaseIdea.trim() || undefined,
    })
  }

  const handleUpdate = () => {
    if (!editingPhase || !editingPhase.name.trim()) return
    updateMutation.mutate({
      id: editingPhase.id,
      data: {
        name: editingPhase.name,
        description: editingPhase.description,
        goal: editingPhase.goal,
        idea: editingPhase.idea,
      },
    })
  }

  const handleMoveUp = (index: number) => {
    if (!phases || index === 0) return
    const newOrder = [...phases]
    ;[newOrder[index - 1], newOrder[index]] = [newOrder[index], newOrder[index - 1]]
    reorderMutation.mutate(newOrder.map(p => p.id))
  }

  const handleMoveDown = (index: number) => {
    if (!phases || index === phases.length - 1) return
    const newOrder = [...phases]
    ;[newOrder[index], newOrder[index + 1]] = [newOrder[index + 1], newOrder[index]]
    reorderMutation.mutate(newOrder.map(p => p.id))
  }

  if (isLoading) {
    return <div className="text-muted-foreground">Loading phases...</div>
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold">Phases</h3>
        <Button onClick={() => setIsCreateOpen(true)} size="sm">
          + Add Phase
        </Button>
      </div>

      {!phases?.length ? (
        <Card className="border-dashed">
          <CardContent className="py-8 text-center text-muted-foreground">
            <p>No phases yet. Create phases to organize tasks into stages.</p>
            <p className="text-sm mt-2">Example: Phase 1: Planning, Phase 2: Development, Phase 3: Testing</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {phases.map((phase, index) => (
            <Card key={phase.id} className="group">
              <CardContent className="py-3 px-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="flex flex-col gap-0.5">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-5 w-5 opacity-0 group-hover:opacity-100"
                        onClick={() => handleMoveUp(index)}
                        disabled={index === 0}
                      >
                        ▲
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-5 w-5 opacity-0 group-hover:opacity-100"
                        onClick={() => handleMoveDown(index)}
                        disabled={index === phases.length - 1}
                      >
                        ▼
                      </Button>
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-medium">{phase.name}</span>
                        <Badge variant="secondary" className="text-xs">
                          {phase.taskCount || 0} tasks
                        </Badge>
                        {phase.completedCount ? (
                          <Badge variant="outline" className="text-xs text-emerald-400">
                            {phase.completedCount} done
                          </Badge>
                        ) : null}
                      </div>
                      {phase.description && (
                        <p className="text-sm text-muted-foreground mt-0.5">
                          {phase.description}
                        </p>
                      )}
                      {phase.goal && (
                        <p className="text-xs text-primary mt-1">
                          🎯 {phase.goal.length > 80 ? phase.goal.substring(0, 80) + '...' : phase.goal}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setEditingPhase(phase)}
                    >
                      Edit
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-destructive hover:text-destructive"
                      onClick={() => {
                        if (confirm(`Delete "${phase.name}"? Tasks will become unphased.`)) {
                          deleteMutation.mutate(phase.id)
                        }
                      }}
                    >
                      Delete
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Create Dialog */}
      <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Add Phase to {projectName}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Phase Name</Label>
              <Input
                placeholder="e.g., Phase 1: Planning"
                value={newPhaseName}
                onChange={(e) => setNewPhaseName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleCreate()}
              />
            </div>
            <div className="space-y-2">
              <Label>Description (optional)</Label>
              <Textarea
                placeholder="Brief description of this phase"
                value={newPhaseDesc}
                onChange={(e) => setNewPhaseDesc(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label>🎯 Goal (GISMO)</Label>
              <Textarea
                placeholder="2-3 sentences: What do we want to achieve in this phase?"
                value={newPhaseGoal}
                onChange={(e) => setNewPhaseGoal(e.target.value)}
                rows={2}
              />
            </div>
            <div className="space-y-2">
              <Label>💡 Idea (GISMO)</Label>
              <Textarea
                placeholder="2-3 paragraphs: Why does this phase matter? What's the approach?"
                value={newPhaseIdea}
                onChange={(e) => setNewPhaseIdea(e.target.value)}
                rows={4}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsCreateOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleCreate} disabled={!newPhaseName.trim()}>
              Create Phase
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog open={!!editingPhase} onOpenChange={() => setEditingPhase(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Edit Phase</DialogTitle>
          </DialogHeader>
          {editingPhase && (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Phase Name</Label>
                <Input
                  value={editingPhase.name}
                  onChange={(e) =>
                    setEditingPhase({ ...editingPhase, name: e.target.value })
                  }
                />
              </div>
              <div className="space-y-2">
                <Label>Description</Label>
                <Textarea
                  value={editingPhase.description || ''}
                  onChange={(e) =>
                    setEditingPhase({ ...editingPhase, description: e.target.value })
                  }
                />
              </div>
              <div className="space-y-2">
                <Label>🎯 Goal (GISMO)</Label>
                <Textarea
                  placeholder="2-3 sentences: What do we want to achieve?"
                  value={editingPhase.goal || ''}
                  onChange={(e) =>
                    setEditingPhase({ ...editingPhase, goal: e.target.value })
                  }
                  rows={2}
                />
              </div>
              <div className="space-y-2">
                <Label>💡 Idea (GISMO)</Label>
                <Textarea
                  placeholder="2-3 paragraphs: Why does this matter? What's the approach?"
                  value={editingPhase.idea || ''}
                  onChange={(e) =>
                    setEditingPhase({ ...editingPhase, idea: e.target.value })
                  }
                  rows={4}
                />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingPhase(null)}>
              Cancel
            </Button>
            <Button onClick={handleUpdate}>Save Changes</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
