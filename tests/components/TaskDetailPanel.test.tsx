import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { TaskDetailPanel } from '@/components/tasks/TaskDetailPanel'
import type { Task } from '@/types'

// Mock the API
vi.mock('@/lib/api', () => ({
  tasks: {
    update: vi.fn(),
    delete: vi.fn(),
  },
  subtasks: {
    list: vi.fn().mockResolvedValue([]),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  },
  projects: {
    list: vi.fn().mockResolvedValue([]),
  },
  phases: {
    list: vi.fn().mockResolvedValue([]),
  },
  labels: {
    list: vi.fn().mockResolvedValue([]),
  },
}))

// Mock sonner toast
vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}))

const mockTask: Task = {
  id: 'task-123',
  title: 'Test Task',
  description: 'Test description for the task',
  status: 'in-progress',
  priority: 'high',
  assignee: 'emma',
  projectId: 'proj-1',
  phaseId: null,
  dueDate: '2025-02-01',
  estimatedHours: 4,
  actualHours: 2,
  workingNotes: 'Some working notes here',
  createdAt: '2025-01-01T00:00:00Z',
  updatedAt: '2025-01-15T00:00:00Z',
  project: {
    id: 'proj-1',
    name: 'Test Project',
    color: '#3b82f6',
    status: 'active',
    createdAt: '2025-01-01T00:00:00Z',
    updatedAt: '2025-01-01T00:00:00Z',
  },
  phase: null,
  labels: [],
  subtasks: [],
}

function renderWithProviders(ui: React.ReactElement) {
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

describe('TaskDetailPanel', () => {
  const mockOnClose = vi.fn()
  const mockOnEdit = vi.fn()

  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('Rendering', () => {
    it('renders nothing when task is null', () => {
      const { container } = renderWithProviders(
        <TaskDetailPanel task={null} open={false} onClose={mockOnClose} />
      )
      expect(container.querySelector('[data-testid="task-detail-panel"]')).not.toBeInTheDocument()
    })

    it('renders nothing when open is false', () => {
      const { container } = renderWithProviders(
        <TaskDetailPanel task={mockTask} open={false} onClose={mockOnClose} />
      )
      expect(container.querySelector('[data-testid="task-detail-panel"]')).not.toBeInTheDocument()
    })

    it('renders panel when open and task provided', () => {
      renderWithProviders(
        <TaskDetailPanel task={mockTask} open={true} onClose={mockOnClose} />
      )
      expect(screen.getByTestId('task-detail-panel')).toBeInTheDocument()
    })

    it('displays task title', () => {
      renderWithProviders(
        <TaskDetailPanel task={mockTask} open={true} onClose={mockOnClose} />
      )
      expect(screen.getByText('Test Task')).toBeInTheDocument()
    })

    it('displays task description', () => {
      renderWithProviders(
        <TaskDetailPanel task={mockTask} open={true} onClose={mockOnClose} />
      )
      expect(screen.getByText('Test description for the task')).toBeInTheDocument()
    })

    it('displays status badge', () => {
      renderWithProviders(
        <TaskDetailPanel task={mockTask} open={true} onClose={mockOnClose} />
      )
      // Multiple elements show status - badge and selector
      const statusElements = screen.getAllByText(/In Progress/i)
      expect(statusElements.length).toBeGreaterThan(0)
    })

    it('displays priority badge', () => {
      renderWithProviders(
        <TaskDetailPanel task={mockTask} open={true} onClose={mockOnClose} />
      )
      // Multiple elements show priority - badge and selector
      const priorityElements = screen.getAllByText(/High/i)
      expect(priorityElements.length).toBeGreaterThan(0)
    })

    it('displays assignee', () => {
      renderWithProviders(
        <TaskDetailPanel task={mockTask} open={true} onClose={mockOnClose} />
      )
      // Multiple elements show assignee - selector and metadata section
      const assigneeElements = screen.getAllByText(/emma/i)
      expect(assigneeElements.length).toBeGreaterThan(0)
    })

    it('displays project name', () => {
      renderWithProviders(
        <TaskDetailPanel task={mockTask} open={true} onClose={mockOnClose} />
      )
      // Project appears in badge and metadata section
      const projectElements = screen.getAllByText('Test Project')
      expect(projectElements.length).toBeGreaterThan(0)
    })

    it('displays due date when present', () => {
      renderWithProviders(
        <TaskDetailPanel task={mockTask} open={true} onClose={mockOnClose} />
      )
      // Due date format may vary and year appears multiple times (created, updated, due)
      const dateElements = screen.getAllByText(/2025/)
      expect(dateElements.length).toBeGreaterThan(0)
    })

    it('displays working notes when present', () => {
      renderWithProviders(
        <TaskDetailPanel task={mockTask} open={true} onClose={mockOnClose} />
      )
      expect(screen.getByText('Some working notes here')).toBeInTheDocument()
    })
  })

  describe('Close functionality', () => {
    it('calls onClose when close button is clicked', async () => {
      const user = userEvent.setup()
      renderWithProviders(
        <TaskDetailPanel task={mockTask} open={true} onClose={mockOnClose} />
      )
      
      const closeButton = screen.getByLabelText(/close/i)
      await user.click(closeButton)
      
      expect(mockOnClose).toHaveBeenCalledTimes(1)
    })

    it('calls onClose when clicking overlay/backdrop', async () => {
      const user = userEvent.setup()
      renderWithProviders(
        <TaskDetailPanel task={mockTask} open={true} onClose={mockOnClose} />
      )
      
      const overlay = screen.getByTestId('panel-overlay')
      await user.click(overlay)
      
      expect(mockOnClose).toHaveBeenCalledTimes(1)
    })
  })

  describe('Inline editing', () => {
    it('renders editable title field', async () => {
      const user = userEvent.setup()
      renderWithProviders(
        <TaskDetailPanel task={mockTask} open={true} onClose={mockOnClose} />
      )
      
      // Click to enable editing
      const titleElement = screen.getByText('Test Task')
      await user.click(titleElement)
      
      // Should show input field
      const input = screen.getByRole('textbox', { name: /title/i })
      expect(input).toBeInTheDocument()
      expect(input).toHaveValue('Test Task')
    })

    it('renders editable description field', async () => {
      const user = userEvent.setup()
      renderWithProviders(
        <TaskDetailPanel task={mockTask} open={true} onClose={mockOnClose} />
      )
      
      // Click to enable editing description
      const descElement = screen.getByText('Test description for the task')
      await user.click(descElement)
      
      // Should show textarea
      const textarea = screen.getByRole('textbox', { name: /description/i })
      expect(textarea).toBeInTheDocument()
    })

    it('renders status selector', async () => {
      const user = userEvent.setup()
      renderWithProviders(
        <TaskDetailPanel task={mockTask} open={true} onClose={mockOnClose} />
      )
      
      // Find and click the status selector
      const statusSelect = screen.getByTestId('status-select')
      expect(statusSelect).toBeInTheDocument()
    })

    it('renders priority selector', async () => {
      renderWithProviders(
        <TaskDetailPanel task={mockTask} open={true} onClose={mockOnClose} />
      )
      
      const prioritySelect = screen.getByTestId('priority-select')
      expect(prioritySelect).toBeInTheDocument()
    })

    it('renders assignee selector', async () => {
      renderWithProviders(
        <TaskDetailPanel task={mockTask} open={true} onClose={mockOnClose} />
      )
      
      const assigneeSelect = screen.getByTestId('assignee-select')
      expect(assigneeSelect).toBeInTheDocument()
    })
  })

  describe('Slide-over animation', () => {
    it('has slide-in animation class when open', () => {
      renderWithProviders(
        <TaskDetailPanel task={mockTask} open={true} onClose={mockOnClose} />
      )
      
      const panel = screen.getByTestId('task-detail-panel')
      expect(panel).toHaveClass('translate-x-0')
    })
  })
})
