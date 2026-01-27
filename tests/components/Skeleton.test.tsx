import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { Skeleton } from '@/components/ui/skeleton'
import {
  DashboardStatsSkeleton,
  TaskCardSkeleton,
  TaskGridSkeleton,
  ProjectCardSkeleton,
  ProjectGridSkeleton,
  ActivityItemSkeleton,
  ActivityListSkeleton,
} from '@/components/skeletons'

describe('Skeleton', () => {
  it('renders with default classes', () => {
    render(<Skeleton data-testid="skeleton" />)
    const skeleton = screen.getByTestId('skeleton')
    expect(skeleton).toBeInTheDocument()
    expect(skeleton).toHaveClass('animate-pulse', 'rounded-md', 'bg-muted')
  })

  it('accepts custom className', () => {
    render(<Skeleton data-testid="skeleton" className="h-10 w-10" />)
    const skeleton = screen.getByTestId('skeleton')
    expect(skeleton).toHaveClass('h-10', 'w-10')
  })
})

describe('DashboardStatsSkeleton', () => {
  it('renders four stat card skeletons', () => {
    render(<DashboardStatsSkeleton />)
    const cards = screen.getAllByTestId('stat-skeleton')
    expect(cards).toHaveLength(4)
  })

  it('each stat card has icon and text skeletons', () => {
    render(<DashboardStatsSkeleton />)
    // Each card should have visible skeleton elements
    const cards = screen.getAllByTestId('stat-skeleton')
    cards.forEach(card => {
      // Each card should have skeleton children
      expect(card.querySelectorAll('.animate-pulse').length).toBeGreaterThan(0)
    })
  })
})

describe('TaskCardSkeleton', () => {
  it('renders a task card skeleton', () => {
    render(<TaskCardSkeleton />)
    const skeleton = screen.getByTestId('task-card-skeleton')
    expect(skeleton).toBeInTheDocument()
  })

  it('has title, badges, and metadata placeholders', () => {
    render(<TaskCardSkeleton />)
    const skeleton = screen.getByTestId('task-card-skeleton')
    // Should have multiple skeleton lines for title, description, badges, metadata
    const pulseElements = skeleton.querySelectorAll('.animate-pulse')
    expect(pulseElements.length).toBeGreaterThanOrEqual(3)
  })
})

describe('TaskGridSkeleton', () => {
  it('renders default 6 task card skeletons', () => {
    render(<TaskGridSkeleton />)
    const cards = screen.getAllByTestId('task-card-skeleton')
    expect(cards).toHaveLength(6)
  })

  it('renders custom count of task cards', () => {
    render(<TaskGridSkeleton count={3} />)
    const cards = screen.getAllByTestId('task-card-skeleton')
    expect(cards).toHaveLength(3)
  })
})

describe('ProjectCardSkeleton', () => {
  it('renders a project card skeleton', () => {
    render(<ProjectCardSkeleton />)
    const skeleton = screen.getByTestId('project-card-skeleton')
    expect(skeleton).toBeInTheDocument()
  })

  it('has icon, title, progress bar placeholders', () => {
    render(<ProjectCardSkeleton />)
    const skeleton = screen.getByTestId('project-card-skeleton')
    const pulseElements = skeleton.querySelectorAll('.animate-pulse')
    expect(pulseElements.length).toBeGreaterThanOrEqual(4)
  })
})

describe('ProjectGridSkeleton', () => {
  it('renders default 3 project card skeletons', () => {
    render(<ProjectGridSkeleton />)
    const cards = screen.getAllByTestId('project-card-skeleton')
    expect(cards).toHaveLength(3)
  })

  it('renders custom count of project cards', () => {
    render(<ProjectGridSkeleton count={5} />)
    const cards = screen.getAllByTestId('project-card-skeleton')
    expect(cards).toHaveLength(5)
  })
})

describe('ActivityItemSkeleton', () => {
  it('renders an activity item skeleton', () => {
    render(<ActivityItemSkeleton />)
    const skeleton = screen.getByTestId('activity-item-skeleton')
    expect(skeleton).toBeInTheDocument()
  })

  it('has bullet, text, and timestamp placeholders', () => {
    render(<ActivityItemSkeleton />)
    const skeleton = screen.getByTestId('activity-item-skeleton')
    const pulseElements = skeleton.querySelectorAll('.animate-pulse')
    expect(pulseElements.length).toBeGreaterThanOrEqual(2)
  })
})

describe('ActivityListSkeleton', () => {
  it('renders default 5 activity item skeletons', () => {
    render(<ActivityListSkeleton />)
    const items = screen.getAllByTestId('activity-item-skeleton')
    expect(items).toHaveLength(5)
  })

  it('renders custom count of activity items', () => {
    render(<ActivityListSkeleton count={3} />)
    const items = screen.getAllByTestId('activity-item-skeleton')
    expect(items).toHaveLength(3)
  })
})
