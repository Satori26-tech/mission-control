import { describe, it, expect } from 'vitest'
import { 
  cn, 
  formatDate, 
  formatDateTime, 
  formatRelativeTime,
  getStatusColor,
  getPriorityColor,
  getStatusLabel,
  getPriorityLabel 
} from '@/lib/utils'

describe('cn utility', () => {
  it('merges class names', () => {
    expect(cn('foo', 'bar')).toBe('foo bar')
  })

  it('handles conditional classes', () => {
    expect(cn('foo', false && 'bar', 'baz')).toBe('foo baz')
  })

  it('merges tailwind classes correctly', () => {
    expect(cn('p-4', 'p-2')).toBe('p-2')
  })
})

describe('formatDate', () => {
  it('formats a date string', () => {
    const result = formatDate('2026-01-25T12:00:00')
    expect(result).toContain('Jan')
    expect(result).toContain('2026')
  })

  it('formats a Date object', () => {
    const result = formatDate(new Date('2026-01-25T12:00:00'))
    expect(result).toContain('Jan')
  })
})

describe('formatRelativeTime', () => {
  it('returns "just now" for recent times', () => {
    const now = new Date()
    const result = formatRelativeTime(now)
    expect(result).toBe('just now')
  })

  it('returns minutes for times within an hour', () => {
    const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000)
    const result = formatRelativeTime(tenMinutesAgo)
    expect(result).toBe('10m ago')
  })

  it('returns hours for times within a day', () => {
    const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000)
    const result = formatRelativeTime(twoHoursAgo)
    expect(result).toBe('2h ago')
  })

  it('returns days for times within a week', () => {
    const threeDaysAgo = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000)
    const result = formatRelativeTime(threeDaysAgo)
    expect(result).toBe('3d ago')
  })
})

describe('getStatusColor', () => {
  it('returns correct color for backlog', () => {
    expect(getStatusColor('backlog')).toBe('bg-zinc-500')
  })

  it('returns correct color for todo', () => {
    expect(getStatusColor('todo')).toBe('bg-blue-500')
  })

  it('returns correct color for in-progress', () => {
    expect(getStatusColor('in-progress')).toBe('bg-amber-500')
  })

  it('returns correct color for completed', () => {
    expect(getStatusColor('completed')).toBe('bg-emerald-500')
  })

  it('returns default for unknown status', () => {
    expect(getStatusColor('unknown')).toBe('bg-zinc-500')
  })
})

describe('getPriorityColor', () => {
  it('returns correct color for low', () => {
    expect(getPriorityColor('low')).toBe('text-zinc-400')
  })

  it('returns correct color for urgent', () => {
    expect(getPriorityColor('urgent')).toBe('text-red-400')
  })
})

describe('getStatusLabel', () => {
  it('returns correct label for backlog', () => {
    expect(getStatusLabel('backlog')).toBe('Backlog')
  })

  it('returns correct label for in-progress', () => {
    expect(getStatusLabel('in-progress')).toBe('In Progress')
  })

  it('returns original for unknown', () => {
    expect(getStatusLabel('unknown')).toBe('unknown')
  })
})

describe('getPriorityLabel', () => {
  it('returns correct label for low', () => {
    expect(getPriorityLabel('low')).toBe('Low')
  })

  it('returns correct label for urgent', () => {
    expect(getPriorityLabel('urgent')).toBe('Urgent')
  })
})
