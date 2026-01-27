import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AgentStatus } from '@/components/agent/AgentStatus'

// Mock the API
vi.mock('@/lib/api', () => ({
  agent: {
    getStatus: vi.fn(),
  },
}))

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

describe('AgentStatus Component', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('Loading State', () => {
    it('shows loading skeleton when data is loading', async () => {
      const { agent } = await import('@/lib/api')
      ;(agent.getStatus as ReturnType<typeof vi.fn>).mockImplementation(
        () => new Promise(() => {}) // Never resolves
      )
      
      renderWithProviders(<AgentStatus />)
      
      expect(screen.getByText('Agent Status')).toBeInTheDocument()
      // Check for skeleton elements (animate-pulse class)
      const skeletons = document.querySelectorAll('.animate-pulse')
      expect(skeletons.length).toBeGreaterThan(0)
    })
  })

  describe('Idle Status', () => {
    it('displays idle status correctly', async () => {
      const { agent } = await import('@/lib/api')
      ;(agent.getStatus as ReturnType<typeof vi.fn>).mockResolvedValue({
        status: 'idle',
        statusMessage: 'Ready for tasks',
        updatedAt: new Date().toISOString(),
      })
      
      renderWithProviders(<AgentStatus />)
      
      await waitFor(() => {
        expect(screen.getByText('Idle')).toBeInTheDocument()
      })
      expect(screen.getByText('Ready for tasks')).toBeInTheDocument()
    })

    it('shows zinc indicator for idle status', async () => {
      const { agent } = await import('@/lib/api')
      ;(agent.getStatus as ReturnType<typeof vi.fn>).mockResolvedValue({
        status: 'idle',
        updatedAt: new Date().toISOString(),
      })
      
      renderWithProviders(<AgentStatus />)
      
      await waitFor(() => {
        const indicator = document.querySelector('.bg-zinc-500')
        expect(indicator).toBeInTheDocument()
      })
    })
  })

  describe('Working Status', () => {
    it('displays working status correctly', async () => {
      const { agent } = await import('@/lib/api')
      ;(agent.getStatus as ReturnType<typeof vi.fn>).mockResolvedValue({
        status: 'working',
        statusMessage: 'Processing tasks',
        updatedAt: new Date().toISOString(),
      })
      
      renderWithProviders(<AgentStatus />)
      
      await waitFor(() => {
        expect(screen.getByText('Working')).toBeInTheDocument()
      })
      expect(screen.getByText('Processing tasks')).toBeInTheDocument()
    })

    it('shows emerald indicator for working status', async () => {
      const { agent } = await import('@/lib/api')
      ;(agent.getStatus as ReturnType<typeof vi.fn>).mockResolvedValue({
        status: 'working',
        updatedAt: new Date().toISOString(),
      })
      
      renderWithProviders(<AgentStatus />)
      
      await waitFor(() => {
        const indicator = document.querySelector('.bg-emerald-500')
        expect(indicator).toBeInTheDocument()
      })
    })

    it('displays current task when working', async () => {
      const { agent } = await import('@/lib/api')
      ;(agent.getStatus as ReturnType<typeof vi.fn>).mockResolvedValue({
        status: 'working',
        statusMessage: 'Writing tests',
        currentTask: {
          id: 'task-1',
          title: 'Write unit tests',
        },
        updatedAt: new Date().toISOString(),
      })
      
      renderWithProviders(<AgentStatus />)
      
      await waitFor(() => {
        expect(screen.getByText('Currently working on:')).toBeInTheDocument()
        expect(screen.getByText('Write unit tests')).toBeInTheDocument()
      })
    })
  })

  describe('Waiting Status', () => {
    it('displays waiting status correctly', async () => {
      const { agent } = await import('@/lib/api')
      ;(agent.getStatus as ReturnType<typeof vi.fn>).mockResolvedValue({
        status: 'waiting',
        statusMessage: 'Waiting for approval',
        updatedAt: new Date().toISOString(),
      })
      
      renderWithProviders(<AgentStatus />)
      
      await waitFor(() => {
        expect(screen.getByText('Waiting')).toBeInTheDocument()
      })
    })

    it('shows amber indicator for waiting status', async () => {
      const { agent } = await import('@/lib/api')
      ;(agent.getStatus as ReturnType<typeof vi.fn>).mockResolvedValue({
        status: 'waiting',
        updatedAt: new Date().toISOString(),
      })
      
      renderWithProviders(<AgentStatus />)
      
      await waitFor(() => {
        const indicator = document.querySelector('.bg-amber-500')
        expect(indicator).toBeInTheDocument()
      })
    })
  })

  describe('Offline Status', () => {
    it('displays offline status correctly', async () => {
      const { agent } = await import('@/lib/api')
      ;(agent.getStatus as ReturnType<typeof vi.fn>).mockResolvedValue({
        status: 'offline',
        updatedAt: new Date().toISOString(),
      })
      
      renderWithProviders(<AgentStatus />)
      
      await waitFor(() => {
        expect(screen.getByText('Offline')).toBeInTheDocument()
      })
    })

    it('shows red indicator for offline status', async () => {
      const { agent } = await import('@/lib/api')
      ;(agent.getStatus as ReturnType<typeof vi.fn>).mockResolvedValue({
        status: 'offline',
        updatedAt: new Date().toISOString(),
      })
      
      renderWithProviders(<AgentStatus />)
      
      await waitFor(() => {
        const indicator = document.querySelector('.bg-red-500')
        expect(indicator).toBeInTheDocument()
      })
    })

    it('defaults to offline when status is null', async () => {
      const { agent } = await import('@/lib/api')
      ;(agent.getStatus as ReturnType<typeof vi.fn>).mockResolvedValue(null)
      
      renderWithProviders(<AgentStatus />)
      
      await waitFor(() => {
        expect(screen.getByText('Offline')).toBeInTheDocument()
      })
    })
  })

  describe('Time Display', () => {
    it('shows relative time since update', async () => {
      const { agent } = await import('@/lib/api')
      const recentDate = new Date()
      recentDate.setMinutes(recentDate.getMinutes() - 5) // 5 minutes ago
      
      ;(agent.getStatus as ReturnType<typeof vi.fn>).mockResolvedValue({
        status: 'idle',
        updatedAt: recentDate.toISOString(),
      })
      
      renderWithProviders(<AgentStatus />)
      
      await waitFor(() => {
        expect(screen.getByText(/Updated/)).toBeInTheDocument()
      })
    })
  })

  describe('Card Structure', () => {
    it('renders card with Agent Status title', async () => {
      const { agent } = await import('@/lib/api')
      ;(agent.getStatus as ReturnType<typeof vi.fn>).mockResolvedValue({
        status: 'idle',
        updatedAt: new Date().toISOString(),
      })
      
      renderWithProviders(<AgentStatus />)
      
      await waitFor(() => {
        expect(screen.getByText('Agent Status')).toBeInTheDocument()
      })
    })

    it('includes Bot icon in header', async () => {
      const { agent } = await import('@/lib/api')
      ;(agent.getStatus as ReturnType<typeof vi.fn>).mockResolvedValue({
        status: 'idle',
        updatedAt: new Date().toISOString(),
      })
      
      renderWithProviders(<AgentStatus />)
      
      await waitFor(() => {
        // Lucide icons have specific class patterns
        const botIcon = document.querySelector('.lucide-bot')
        expect(botIcon).toBeInTheDocument()
      })
    })
  })

  describe('Status Message', () => {
    it('displays status message when provided', async () => {
      const { agent } = await import('@/lib/api')
      ;(agent.getStatus as ReturnType<typeof vi.fn>).mockResolvedValue({
        status: 'working',
        statusMessage: 'Building awesome features',
        updatedAt: new Date().toISOString(),
      })
      
      renderWithProviders(<AgentStatus />)
      
      await waitFor(() => {
        expect(screen.getByText('Building awesome features')).toBeInTheDocument()
      })
    })

    it('does not show status message section when not provided', async () => {
      const { agent } = await import('@/lib/api')
      ;(agent.getStatus as ReturnType<typeof vi.fn>).mockResolvedValue({
        status: 'idle',
        updatedAt: new Date().toISOString(),
      })
      
      renderWithProviders(<AgentStatus />)
      
      await waitFor(() => {
        expect(screen.getByText('Idle')).toBeInTheDocument()
      })
      
      // Status message should not be present
      expect(screen.queryByText('Building awesome features')).not.toBeInTheDocument()
    })
  })
})
