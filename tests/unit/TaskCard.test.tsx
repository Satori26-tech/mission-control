import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { TaskCard } from '@/components/tasks/TaskCard'
import type { Task } from '@/types'

// Mock the API
vi.mock('@/lib/api', () => ({
  tasks: {
    delete: vi.fn(),
    update: vi.fn(),
  },
}))

// Mock sonner toast
vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}))

const createTestTask = (overrides: Partial<Task> = {}): Task => ({
  id: 'task-1',
  title: 'Test Task',
  description: 'Test description',
  status: 'todo',
  priority: 'medium',
  assignee: 'emma',
  position: 0,
  createdAt: '2026-01-25T00:00:00Z',
  updatedAt: '2026-01-25T00:00:00Z',
  ...overrides,
})

const renderWithProviders = (ui: React.ReactElement) => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  })
  return render(
    <QueryClientProvider client={queryClient}>
      {ui}
    </QueryClientProvider>
  )
}

describe('TaskCard Component', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('Rendering', () => {
    it('renders task title', () => {
      const task = createTestTask({ title: 'My Important Task' })
      renderWithProviders(<TaskCard task={task} />)
      
      expect(screen.getByText('My Important Task')).toBeInTheDocument()
    })

    it('renders task description when provided', () => {
      const task = createTestTask({ description: 'This is the task description' })
      renderWithProviders(<TaskCard task={task} />)
      
      expect(screen.getByText('This is the task description')).toBeInTheDocument()
    })

    it('does not render description when not provided', () => {
      const task = createTestTask({ description: undefined })
      renderWithProviders(<TaskCard task={task} />)
      
      expect(screen.queryByText('This is the task description')).not.toBeInTheDocument()
    })

    it('renders status badge with correct label', () => {
      const task = createTestTask({ status: 'in-progress' })
      renderWithProviders(<TaskCard task={task} />)
      
      expect(screen.getByText('In Progress')).toBeInTheDocument()
    })

    it('renders priority badge with correct label', () => {
      const task = createTestTask({ priority: 'high' })
      renderWithProviders(<TaskCard task={task} />)
      
      expect(screen.getByText('High')).toBeInTheDocument()
    })

    it('renders assignee name', () => {
      const task = createTestTask({ assignee: 'emma' })
      renderWithProviders(<TaskCard task={task} />)
      
      expect(screen.getByText('emma')).toBeInTheDocument()
    })

    it('renders due date when provided', () => {
      const task = createTestTask({ dueDate: '2026-02-15' })
      renderWithProviders(<TaskCard task={task} />)
      
      // Date might be Feb 14 or Feb 15 depending on timezone
      expect(screen.getByText(/Feb 1[45]/)).toBeInTheDocument()
    })

    it('does not render due date when not provided', () => {
      const task = createTestTask({ dueDate: undefined })
      renderWithProviders(<TaskCard task={task} />)
      
      // Should not have a date element
      const calendarIcons = screen.queryAllByRole('img', { hidden: true })
      // Just check no date text is rendered
      expect(screen.queryByText(/Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec/)).toBeNull()
    })
  })

  describe('Project Badge', () => {
    it('renders project badge when task has project', () => {
      const task = createTestTask({
        project: { name: 'Block Index', color: '#3b82f6' },
      })
      renderWithProviders(<TaskCard task={task} />)
      
      expect(screen.getByText('Block Index')).toBeInTheDocument()
    })

    it('does not render project badge when task has no project', () => {
      const task = createTestTask({ project: undefined })
      renderWithProviders(<TaskCard task={task} />)
      
      expect(screen.queryByText('Block Index')).not.toBeInTheDocument()
    })

    it('applies project color to badge border', () => {
      const task = createTestTask({
        project: { name: 'Shot Recon', color: '#ef4444' },
      })
      renderWithProviders(<TaskCard task={task} />)
      
      const badge = screen.getByText('Shot Recon')
      expect(badge).toHaveStyle({ borderColor: '#ef4444' })
    })
  })

  describe('Phase Badge', () => {
    it('renders phase badge when task has phase', () => {
      const task = createTestTask({
        phase: { name: 'Phase 1: Planning', position: 0 },
      })
      renderWithProviders(<TaskCard task={task} />)
      
      expect(screen.getByText('Phase 1: Planning')).toBeInTheDocument()
    })

    it('does not render phase badge when task has no phase', () => {
      const task = createTestTask({ phase: undefined })
      renderWithProviders(<TaskCard task={task} />)
      
      expect(screen.queryByText(/Phase/)).not.toBeInTheDocument()
    })
  })

  describe('Status Variations', () => {
    const statuses = [
      { status: 'backlog', label: 'Backlog' },
      { status: 'todo', label: 'To Do' },
      { status: 'in-progress', label: 'In Progress' },
      { status: 'in-review', label: 'In Review' },
      { status: 'blocked', label: 'Blocked' },
      { status: 'completed', label: 'Completed' },
    ] as const

    statuses.forEach(({ status, label }) => {
      it(`renders correct label for ${status} status`, () => {
        const task = createTestTask({ status })
        renderWithProviders(<TaskCard task={task} />)
        
        expect(screen.getByText(label)).toBeInTheDocument()
      })
    })
  })

  describe('Priority Variations', () => {
    const priorities = [
      { priority: 'low', label: 'Low' },
      { priority: 'medium', label: 'Medium' },
      { priority: 'high', label: 'High' },
      { priority: 'urgent', label: 'Urgent' },
    ] as const

    priorities.forEach(({ priority, label }) => {
      it(`renders correct label for ${priority} priority`, () => {
        const task = createTestTask({ priority })
        renderWithProviders(<TaskCard task={task} />)
        
        expect(screen.getByText(label)).toBeInTheDocument()
      })
    })
  })

  describe('Edit Callback', () => {
    it('calls onEdit with task when Edit is clicked', async () => {
      const user = userEvent.setup()
      const onEdit = vi.fn()
      const task = createTestTask()
      
      renderWithProviders(<TaskCard task={task} onEdit={onEdit} />)
      
      // Open dropdown menu
      const menuButton = screen.getByRole('button')
      await user.click(menuButton)
      
      // Click Edit
      const editButton = screen.getByText('Edit')
      await user.click(editButton)
      
      expect(onEdit).toHaveBeenCalledWith(task)
      expect(onEdit).toHaveBeenCalledTimes(1)
    })
  })

  describe('Delete Functionality', () => {
    it('calls delete API when Delete is clicked', async () => {
      const user = userEvent.setup()
      const { tasks } = await import('@/lib/api')
      ;(tasks.delete as ReturnType<typeof vi.fn>).mockResolvedValue({})
      
      const task = createTestTask()
      renderWithProviders(<TaskCard task={task} />)
      
      // Open dropdown menu
      const menuButton = screen.getByRole('button')
      await user.click(menuButton)
      
      // Click Delete
      const deleteButton = screen.getByText('Delete')
      await user.click(deleteButton)
      
      await waitFor(() => {
        expect(tasks.delete).toHaveBeenCalledWith('task-1')
      })
    })
  })

  describe('Accessibility', () => {
    it('has accessible dropdown trigger', () => {
      const task = createTestTask()
      renderWithProviders(<TaskCard task={task} />)
      
      const button = screen.getByRole('button')
      expect(button).toBeInTheDocument()
    })

    it('renders as a card element', () => {
      const task = createTestTask()
      const { container } = renderWithProviders(<TaskCard task={task} />)
      
      // Check for card structure
      expect(container.querySelector('[class*="card"]')).toBeInTheDocument()
    })
  })
})
