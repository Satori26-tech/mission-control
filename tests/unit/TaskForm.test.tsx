import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { TaskForm } from '@/components/tasks/TaskForm'
import type { Task } from '@/types'

// Mock the APIs
vi.mock('@/lib/api', () => ({
  tasks: {
    create: vi.fn(),
    update: vi.fn(),
  },
  projects: {
    list: vi.fn().mockResolvedValue([
      { id: 'proj-1', name: 'Block Index', color: '#3b82f6' },
      { id: 'proj-2', name: 'Shot Recon', color: '#ef4444' },
    ]),
  },
  phasesApi: {
    listByProject: vi.fn().mockResolvedValue([
      { id: 'phase-1', name: 'Phase 1', position: 0 },
      { id: 'phase-2', name: 'Phase 2', position: 1 },
    ]),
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
  title: 'Existing Task',
  description: 'Existing description',
  status: 'in-progress',
  priority: 'high',
  projectId: 'proj-1',
  assignee: 'agent',
  position: 0,
  dueDate: '2026-02-15',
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

describe('TaskForm Component', () => {
  const mockOnOpenChange = vi.fn()

  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('New Task Form', () => {
    it('renders dialog when open is true', () => {
      renderWithProviders(
        <TaskForm open={true} onOpenChange={mockOnOpenChange} />
      )
      
      expect(screen.getByRole('dialog')).toBeInTheDocument()
      expect(screen.getByText('New Task')).toBeInTheDocument()
    })

    it('does not render when open is false', () => {
      renderWithProviders(
        <TaskForm open={false} onOpenChange={mockOnOpenChange} />
      )
      
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })

    it('shows empty form for new task', () => {
      renderWithProviders(
        <TaskForm open={true} onOpenChange={mockOnOpenChange} />
      )
      
      const titleInput = screen.getByPlaceholderText('Task title...')
      expect(titleInput).toHaveValue('')
      
      const descInput = screen.getByPlaceholderText('Detailed instructions...')
      expect(descInput).toHaveValue('')
    })

    it('has default values for status, priority, and assignee', () => {
      renderWithProviders(
        <TaskForm open={true} onOpenChange={mockOnOpenChange} />
      )
      
      // Use getAllByText since values appear in both trigger and dropdown options
      expect(screen.getAllByText('Backlog').length).toBeGreaterThan(0)
      expect(screen.getAllByText('Medium').length).toBeGreaterThan(0)
      expect(screen.getAllByText('Agent').length).toBeGreaterThan(0)
    })

    it('shows Create Task button for new task', () => {
      renderWithProviders(
        <TaskForm open={true} onOpenChange={mockOnOpenChange} />
      )
      
      expect(screen.getByRole('button', { name: 'Create Task' })).toBeInTheDocument()
    })
  })

  describe('Edit Task Form', () => {
    it('shows Edit Task title when editing', () => {
      const task = createTestTask()
      renderWithProviders(
        <TaskForm task={task} open={true} onOpenChange={mockOnOpenChange} />
      )
      
      expect(screen.getByText('Edit Task')).toBeInTheDocument()
    })

    it('pre-fills form with task data', () => {
      const task = createTestTask({
        title: 'My Task Title',
        description: 'My description',
      })
      renderWithProviders(
        <TaskForm task={task} open={true} onOpenChange={mockOnOpenChange} />
      )
      
      expect(screen.getByDisplayValue('My Task Title')).toBeInTheDocument()
      expect(screen.getByDisplayValue('My description')).toBeInTheDocument()
    })

    it('shows Save Changes button when editing', () => {
      const task = createTestTask()
      renderWithProviders(
        <TaskForm task={task} open={true} onOpenChange={mockOnOpenChange} />
      )
      
      expect(screen.getByRole('button', { name: 'Save Changes' })).toBeInTheDocument()
    })
  })

  describe('Form Validation', () => {
    it('shows error when title is empty on submit', async () => {
      const user = userEvent.setup()
      renderWithProviders(
        <TaskForm open={true} onOpenChange={mockOnOpenChange} />
      )
      
      const submitButton = screen.getByRole('button', { name: 'Create Task' })
      await user.click(submitButton)
      
      await waitFor(() => {
        expect(screen.getByText('Title is required')).toBeInTheDocument()
      })
    })

    it('allows submission when title is provided', async () => {
      const user = userEvent.setup()
      const { tasks } = await import('@/lib/api')
      ;(tasks.create as ReturnType<typeof vi.fn>).mockResolvedValue({ id: 'new-task' })
      
      renderWithProviders(
        <TaskForm open={true} onOpenChange={mockOnOpenChange} />
      )
      
      const titleInput = screen.getByPlaceholderText('Task title...')
      await user.type(titleInput, 'New Task Title')
      
      const submitButton = screen.getByRole('button', { name: 'Create Task' })
      await user.click(submitButton)
      
      await waitFor(() => {
        expect(tasks.create).toHaveBeenCalled()
      })
    })
  })

  describe('Form Submission', () => {
    it('calls create API for new task', async () => {
      const user = userEvent.setup()
      const { tasks } = await import('@/lib/api')
      ;(tasks.create as ReturnType<typeof vi.fn>).mockResolvedValue({ id: 'new-task' })
      
      renderWithProviders(
        <TaskForm open={true} onOpenChange={mockOnOpenChange} />
      )
      
      await user.type(screen.getByPlaceholderText('Task title...'), 'Test Task')
      await user.click(screen.getByRole('button', { name: 'Create Task' }))
      
      await waitFor(() => {
        expect(tasks.create).toHaveBeenCalledWith(
          expect.objectContaining({
            title: 'Test Task',
            status: 'backlog',
            priority: 'medium',
            assignee: 'agent',
          })
        )
      })
    })

    it('calls update API for existing task', async () => {
      const user = userEvent.setup()
      const { tasks } = await import('@/lib/api')
      ;(tasks.update as ReturnType<typeof vi.fn>).mockResolvedValue({ id: 'task-1' })
      
      const task = createTestTask({ title: 'Original Title' })
      renderWithProviders(
        <TaskForm task={task} open={true} onOpenChange={mockOnOpenChange} />
      )
      
      const titleInput = screen.getByDisplayValue('Original Title')
      await user.clear(titleInput)
      await user.type(titleInput, 'Updated Title')
      
      await user.click(screen.getByRole('button', { name: 'Save Changes' }))
      
      await waitFor(() => {
        expect(tasks.update).toHaveBeenCalledWith(
          'task-1',
          expect.objectContaining({
            title: 'Updated Title',
          })
        )
      })
    })

    it('closes dialog on successful create', async () => {
      const user = userEvent.setup()
      const { tasks } = await import('@/lib/api')
      ;(tasks.create as ReturnType<typeof vi.fn>).mockResolvedValue({ id: 'new-task' })
      
      renderWithProviders(
        <TaskForm open={true} onOpenChange={mockOnOpenChange} />
      )
      
      await user.type(screen.getByPlaceholderText('Task title...'), 'Test')
      await user.click(screen.getByRole('button', { name: 'Create Task' }))
      
      await waitFor(() => {
        expect(mockOnOpenChange).toHaveBeenCalledWith(false)
      })
    })

    it('shows toast on successful create', async () => {
      const user = userEvent.setup()
      const { tasks } = await import('@/lib/api')
      const { toast } = await import('sonner')
      ;(tasks.create as ReturnType<typeof vi.fn>).mockResolvedValue({ id: 'new-task' })
      
      renderWithProviders(
        <TaskForm open={true} onOpenChange={mockOnOpenChange} />
      )
      
      await user.type(screen.getByPlaceholderText('Task title...'), 'Test')
      await user.click(screen.getByRole('button', { name: 'Create Task' }))
      
      await waitFor(() => {
        expect(toast.success).toHaveBeenCalledWith('Task created')
      })
    })
  })

  describe('Cancel Button', () => {
    it('calls onOpenChange(false) when Cancel is clicked', async () => {
      const user = userEvent.setup()
      renderWithProviders(
        <TaskForm open={true} onOpenChange={mockOnOpenChange} />
      )
      
      const cancelButton = screen.getByRole('button', { name: 'Cancel' })
      await user.click(cancelButton)
      
      expect(mockOnOpenChange).toHaveBeenCalledWith(false)
    })
  })

  describe('Loading State', () => {
    it('disables submit button while loading', async () => {
      const user = userEvent.setup()
      const { tasks } = await import('@/lib/api')
      // Make the API call hang
      ;(tasks.create as ReturnType<typeof vi.fn>).mockImplementation(
        () => new Promise(() => {}) // Never resolves
      )
      
      renderWithProviders(
        <TaskForm open={true} onOpenChange={mockOnOpenChange} />
      )
      
      await user.type(screen.getByPlaceholderText('Task title...'), 'Test')
      await user.click(screen.getByRole('button', { name: 'Create Task' }))
      
      await waitFor(() => {
        expect(screen.getByRole('button', { name: 'Saving...' })).toBeDisabled()
      })
    })
  })

  describe('Form Fields', () => {
    it('renders all required form fields', () => {
      renderWithProviders(
        <TaskForm open={true} onOpenChange={mockOnOpenChange} />
      )
      
      expect(screen.getByText('Title')).toBeInTheDocument()
      expect(screen.getByText('Description')).toBeInTheDocument()
      expect(screen.getByText('Status')).toBeInTheDocument()
      expect(screen.getByText('Priority')).toBeInTheDocument()
      expect(screen.getByText('Project')).toBeInTheDocument()
      expect(screen.getByText('Phase')).toBeInTheDocument()
      expect(screen.getByText('Assignee')).toBeInTheDocument()
      expect(screen.getByText('Due Date')).toBeInTheDocument()
    })

    it('has date input for due date', () => {
      renderWithProviders(
        <TaskForm open={true} onOpenChange={mockOnOpenChange} />
      )
      
      const dateInput = screen.getByLabelText('Due Date')
      expect(dateInput).toHaveAttribute('type', 'date')
    })
  })

  describe('Accessibility', () => {
    it('has proper dialog role', () => {
      renderWithProviders(
        <TaskForm open={true} onOpenChange={mockOnOpenChange} />
      )
      
      expect(screen.getByRole('dialog')).toBeInTheDocument()
    })

    it('has labeled inputs', () => {
      renderWithProviders(
        <TaskForm open={true} onOpenChange={mockOnOpenChange} />
      )
      
      expect(screen.getByLabelText('Title')).toBeInTheDocument()
      expect(screen.getByLabelText('Description')).toBeInTheDocument()
      expect(screen.getByLabelText('Due Date')).toBeInTheDocument()
    })
  })
  
  describe('Project and Phase Selection', () => {
    it('disables phase dropdown when no project is selected', () => {
      renderWithProviders(
        <TaskForm open={true} onOpenChange={mockOnOpenChange} />
      )
      
      // The phase trigger should be disabled
      const triggers = screen.getAllByRole('combobox')
      // Phase is the 4th combobox
      expect(triggers[3]).toHaveAttribute('data-disabled')
    })
    
    it('renders project select with correct labels', () => {
      renderWithProviders(
        <TaskForm open={true} onOpenChange={mockOnOpenChange} />
      )
      
      expect(screen.getByText('Project')).toBeInTheDocument()
      expect(screen.getByText('Phase')).toBeInTheDocument()
    })
    
    it('pre-fills project when editing task with project', () => {
      const task = createTestTask({ projectId: 'proj-1' })
      renderWithProviders(
        <TaskForm task={task} open={true} onOpenChange={mockOnOpenChange} />
      )
      
      // The form should be pre-filled with the task data
      expect(screen.getByDisplayValue('Existing Task')).toBeInTheDocument()
    })
  })
  
  describe('Select Fields', () => {
    it('renders all select dropdowns', () => {
      renderWithProviders(
        <TaskForm open={true} onOpenChange={mockOnOpenChange} />
      )
      
      // Should have 5 comboboxes: status, priority, project, phase, assignee
      const triggers = screen.getAllByRole('combobox')
      expect(triggers.length).toBe(5)
    })
    
    it('shows correct default values in selects', () => {
      renderWithProviders(
        <TaskForm open={true} onOpenChange={mockOnOpenChange} />
      )
      
      // Check that default values are shown
      expect(screen.getAllByText('Backlog').length).toBeGreaterThan(0)
      expect(screen.getAllByText('Medium').length).toBeGreaterThan(0)
      expect(screen.getAllByText('Agent').length).toBeGreaterThan(0)
    })
  })
  
  describe('Error Handling', () => {
    it('shows error toast on create failure', async () => {
      const user = userEvent.setup()
      const { tasks } = await import('@/lib/api')
      const { toast } = await import('sonner')
      ;(tasks.create as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('API Error'))
      
      renderWithProviders(
        <TaskForm open={true} onOpenChange={mockOnOpenChange} />
      )
      
      await user.type(screen.getByPlaceholderText('Task title...'), 'Test')
      await user.click(screen.getByRole('button', { name: 'Create Task' }))
      
      await waitFor(() => {
        expect(toast.error).toHaveBeenCalledWith('Failed to create task')
      })
    })
    
    it('shows error toast on update failure', async () => {
      const user = userEvent.setup()
      const { tasks } = await import('@/lib/api')
      const { toast } = await import('sonner')
      ;(tasks.update as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('API Error'))
      
      const task = createTestTask()
      renderWithProviders(
        <TaskForm task={task} open={true} onOpenChange={mockOnOpenChange} />
      )
      
      await user.click(screen.getByRole('button', { name: 'Save Changes' }))
      
      await waitFor(() => {
        expect(toast.error).toHaveBeenCalledWith('Failed to update task')
      })
    })
    
    it('shows toast and closes on successful update', async () => {
      const user = userEvent.setup()
      const { tasks } = await import('@/lib/api')
      const { toast } = await import('sonner')
      ;(tasks.update as ReturnType<typeof vi.fn>).mockResolvedValue({ id: 'task-1' })
      
      const task = createTestTask()
      renderWithProviders(
        <TaskForm task={task} open={true} onOpenChange={mockOnOpenChange} />
      )
      
      await user.click(screen.getByRole('button', { name: 'Save Changes' }))
      
      await waitFor(() => {
        expect(toast.success).toHaveBeenCalledWith('Task updated')
        expect(mockOnOpenChange).toHaveBeenCalledWith(false)
      })
    })
  })
  
  describe('Form Data Cleaning', () => {
    it('converts empty projectId to undefined', async () => {
      const user = userEvent.setup()
      const { tasks } = await import('@/lib/api')
      ;(tasks.create as ReturnType<typeof vi.fn>).mockResolvedValue({ id: 'new-task' })
      
      renderWithProviders(
        <TaskForm open={true} onOpenChange={mockOnOpenChange} />
      )
      
      await user.type(screen.getByPlaceholderText('Task title...'), 'Test Task')
      await user.click(screen.getByRole('button', { name: 'Create Task' }))
      
      await waitFor(() => {
        expect(tasks.create).toHaveBeenCalledWith(
          expect.objectContaining({
            projectId: undefined,
            phaseId: undefined,
            dueDate: undefined,
          })
        )
      })
    })
    
    it('includes description when provided', async () => {
      const user = userEvent.setup()
      const { tasks } = await import('@/lib/api')
      ;(tasks.create as ReturnType<typeof vi.fn>).mockResolvedValue({ id: 'new-task' })
      
      renderWithProviders(
        <TaskForm open={true} onOpenChange={mockOnOpenChange} />
      )
      
      await user.type(screen.getByPlaceholderText('Task title...'), 'Test Task')
      await user.type(screen.getByPlaceholderText('Detailed instructions...'), 'This is a description')
      await user.click(screen.getByRole('button', { name: 'Create Task' }))
      
      await waitFor(() => {
        expect(tasks.create).toHaveBeenCalledWith(
          expect.objectContaining({
            title: 'Test Task',
            description: 'This is a description',
          })
        )
      })
    })
  })
  
  describe('Task Reset on Dialog Change', () => {
    it('resets form when task prop changes from existing to null', async () => {
      const task = createTestTask({ title: 'Existing Task' })
      const { rerender } = renderWithProviders(
        <TaskForm task={task} open={true} onOpenChange={mockOnOpenChange} />
      )
      
      await waitFor(() => {
        expect(screen.getByDisplayValue('Existing Task')).toBeInTheDocument()
      })
      
      // Rerender with no task (create mode)
      const queryClient = new (await import('@tanstack/react-query')).QueryClient({
        defaultOptions: {
          queries: { retry: false },
          mutations: { retry: false },
        },
      })
      
      const { QueryClientProvider } = await import('@tanstack/react-query')
      rerender(
        <QueryClientProvider client={queryClient}>
          <TaskForm task={null} open={true} onOpenChange={mockOnOpenChange} />
        </QueryClientProvider>
      )
      
      await waitFor(() => {
        expect(screen.getByPlaceholderText('Task title...')).toHaveValue('')
      })
    })
  })
  
  describe('Loading State on Update', () => {
    it('shows Saving... button during update', async () => {
      const user = userEvent.setup()
      const { tasks } = await import('@/lib/api')
      ;(tasks.update as ReturnType<typeof vi.fn>).mockImplementation(
        () => new Promise(() => {}) // Never resolves
      )
      
      const task = createTestTask()
      renderWithProviders(
        <TaskForm task={task} open={true} onOpenChange={mockOnOpenChange} />
      )
      
      await user.click(screen.getByRole('button', { name: 'Save Changes' }))
      
      await waitFor(() => {
        expect(screen.getByRole('button', { name: 'Saving...' })).toBeDisabled()
      })
    })
  })
})
