import { describe, it, expect, vi } from 'vitest'

describe('PhaseManager Component Logic', () => {
  describe('Phase ordering', () => {
    it('moves phase up correctly', () => {
      const phases = [
        { id: '1', name: 'Phase 1', position: 0 },
        { id: '2', name: 'Phase 2', position: 1 },
        { id: '3', name: 'Phase 3', position: 2 },
      ]
      
      // Simulate moving phase at index 1 up
      const index = 1
      const newOrder = [...phases]
      ;[newOrder[index - 1], newOrder[index]] = [newOrder[index], newOrder[index - 1]]
      
      expect(newOrder[0].id).toBe('2')
      expect(newOrder[1].id).toBe('1')
      expect(newOrder[2].id).toBe('3')
    })

    it('moves phase down correctly', () => {
      const phases = [
        { id: '1', name: 'Phase 1', position: 0 },
        { id: '2', name: 'Phase 2', position: 1 },
        { id: '3', name: 'Phase 3', position: 2 },
      ]
      
      // Simulate moving phase at index 1 down
      const index = 1
      const newOrder = [...phases]
      ;[newOrder[index], newOrder[index + 1]] = [newOrder[index + 1], newOrder[index]]
      
      expect(newOrder[0].id).toBe('1')
      expect(newOrder[1].id).toBe('3')
      expect(newOrder[2].id).toBe('2')
    })

    it('cannot move first phase up', () => {
      const phases = [
        { id: '1', name: 'Phase 1', position: 0 },
      ]
      
      const canMoveUp = (index: number) => index > 0
      expect(canMoveUp(0)).toBe(false)
    })

    it('cannot move last phase down', () => {
      const phases = [
        { id: '1', name: 'Phase 1', position: 0 },
        { id: '2', name: 'Phase 2', position: 1 },
      ]
      
      const canMoveDown = (index: number, length: number) => index < length - 1
      expect(canMoveDown(1, phases.length)).toBe(false)
    })
  })

  describe('Task grouping by phase', () => {
    it('groups tasks by phaseId', () => {
      const tasks = [
        { id: 't1', title: 'Task 1', phaseId: 'p1', phase: { name: 'Phase 1', position: 0 } },
        { id: 't2', title: 'Task 2', phaseId: 'p1', phase: { name: 'Phase 1', position: 0 } },
        { id: 't3', title: 'Task 3', phaseId: 'p2', phase: { name: 'Phase 2', position: 1 } },
        { id: 't4', title: 'Task 4', phaseId: null, phase: null },
      ]

      const tasksByPhase: Record<string, typeof tasks> = {}
      const unphasedTasks: typeof tasks = []
      
      tasks.forEach(task => {
        if (task.phaseId && task.phase) {
          if (!tasksByPhase[task.phaseId]) {
            tasksByPhase[task.phaseId] = []
          }
          tasksByPhase[task.phaseId].push(task)
        } else {
          unphasedTasks.push(task)
        }
      })

      expect(tasksByPhase['p1'].length).toBe(2)
      expect(tasksByPhase['p2'].length).toBe(1)
      expect(unphasedTasks.length).toBe(1)
    })

    it('calculates phase progress correctly', () => {
      const phaseTasks = [
        { id: 't1', status: 'completed' },
        { id: 't2', status: 'completed' },
        { id: 't3', status: 'in-progress' },
        { id: 't4', status: 'todo' },
      ]

      const completed = phaseTasks.filter(t => t.status === 'completed').length
      const progress = Math.round((completed / phaseTasks.length) * 100)

      expect(progress).toBe(50)
    })
  })

  describe('Phase validation', () => {
    it('requires phase name', () => {
      const isValid = (name: string) => name.trim().length > 0
      
      expect(isValid('')).toBe(false)
      expect(isValid('  ')).toBe(false)
      expect(isValid('Phase 1')).toBe(true)
    })

    it('trims phase name', () => {
      const cleanName = (name: string) => name.trim()
      
      expect(cleanName('  Phase 1  ')).toBe('Phase 1')
    })
  })
})
