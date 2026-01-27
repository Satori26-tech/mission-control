import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { Sidebar } from '../../src/components/layout/Sidebar'

// Mock auth store
const mockLogout = vi.fn()
vi.mock('../../src/stores/authStore', () => ({
  useAuthStore: vi.fn(() => ({
    user: { id: '1', email: 'test@example.com', name: 'Test User' },
    logout: mockLogout,
  })),
}))

const renderWithRouter = (ui: React.ReactElement, initialRoute = '/') => {
  return render(
    <MemoryRouter initialEntries={[initialRoute]}>
      {ui}
    </MemoryRouter>
  )
}

describe('Sidebar Component', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('Navigation Items', () => {
    it('renders all navigation items', () => {
      renderWithRouter(<Sidebar />)

      expect(screen.getByText('Dashboard')).toBeInTheDocument()
      expect(screen.getByText('Projects')).toBeInTheDocument()
      expect(screen.getByText('Tasks')).toBeInTheDocument()
      expect(screen.getByText('Kanban')).toBeInTheDocument()
      expect(screen.getByText('Activity')).toBeInTheDocument()
      expect(screen.getByText('Settings')).toBeInTheDocument()
    })

    it('renders navigation links with correct hrefs', () => {
      renderWithRouter(<Sidebar />)

      // Use exact text matching to avoid conflicts with external links like "Molty Dashboard"
      expect(screen.getByRole('link', { name: 'Dashboard' })).toHaveAttribute('href', '/')
      expect(screen.getByRole('link', { name: /^projects$/i })).toHaveAttribute('href', '/projects')
      expect(screen.getByRole('link', { name: /^tasks$/i })).toHaveAttribute('href', '/tasks')
      expect(screen.getByRole('link', { name: /^kanban$/i })).toHaveAttribute('href', '/kanban')
      expect(screen.getByRole('link', { name: /^activity$/i })).toHaveAttribute('href', '/activity')
      expect(screen.getByRole('link', { name: /^settings$/i })).toHaveAttribute('href', '/settings')
    })
  })

  describe('Active Route Highlighting', () => {
    it('highlights Dashboard when on root path', () => {
      renderWithRouter(<Sidebar />, '/')

      const dashboardLink = screen.getByRole('link', { name: 'Dashboard' })
      expect(dashboardLink).toHaveClass('bg-primary')
    })

    it('highlights Projects when on projects path', () => {
      renderWithRouter(<Sidebar />, '/projects')

      const projectsLink = screen.getByRole('link', { name: /projects/i })
      expect(projectsLink).toHaveClass('bg-primary')
    })

    it('highlights Kanban when on kanban path', () => {
      renderWithRouter(<Sidebar />, '/kanban')

      const kanbanLink = screen.getByRole('link', { name: /kanban/i })
      expect(kanbanLink).toHaveClass('bg-primary')
    })

    it('highlights Activity when on activity path', () => {
      renderWithRouter(<Sidebar />, '/activity')

      const activityLink = screen.getByRole('link', { name: /activity/i })
      expect(activityLink).toHaveClass('bg-primary')
    })

    it('highlights Tasks when on tasks path', () => {
      renderWithRouter(<Sidebar />, '/tasks')

      const tasksLink = screen.getByRole('link', { name: /tasks/i })
      expect(tasksLink).toHaveClass('bg-primary')
    })

    it('highlights Settings when on settings path', () => {
      renderWithRouter(<Sidebar />, '/settings')

      const settingsLink = screen.getByRole('link', { name: /settings/i })
      expect(settingsLink).toHaveClass('bg-primary')
    })
  })

  describe('User Section', () => {
    it('shows user name when logged in', () => {
      renderWithRouter(<Sidebar />)

      expect(screen.getByText('Test User')).toBeInTheDocument()
    })

    it('shows user email when logged in', () => {
      renderWithRouter(<Sidebar />)

      expect(screen.getByText('test@example.com')).toBeInTheDocument()
    })

    it('renders user avatar with first initial', () => {
      renderWithRouter(<Sidebar />)

      // The avatar should show "T" for "Test User"
      expect(screen.getByText('T')).toBeInTheDocument()
    })

    it('renders Sign out button', () => {
      renderWithRouter(<Sidebar />)

      expect(screen.getByRole('button', { name: /sign out/i })).toBeInTheDocument()
    })

    it('calls logout when Sign out is clicked', () => {
      renderWithRouter(<Sidebar />)

      const signOutButton = screen.getByRole('button', { name: /sign out/i })
      fireEvent.click(signOutButton)

      expect(mockLogout).toHaveBeenCalledTimes(1)
    })
  })

  describe('App Branding', () => {
    it('displays Mission Control title', () => {
      renderWithRouter(<Sidebar />)

      expect(screen.getByText('Mission Control')).toBeInTheDocument()
    })

    it('displays subtitle', () => {
      renderWithRouter(<Sidebar />)

      expect(screen.getByText('Task Command Center')).toBeInTheDocument()
    })
  })

  describe('Accessibility', () => {
    it('has navigation links', () => {
      renderWithRouter(<Sidebar />)

      const links = screen.getAllByRole('link')
      expect(links.length).toBeGreaterThanOrEqual(6) // At least the 6 main nav items
    })

    it('Sign out button is clickable', () => {
      renderWithRouter(<Sidebar />)

      const signOutButton = screen.getByRole('button', { name: /sign out/i })
      expect(signOutButton).toBeEnabled()
    })
  })

  describe('User Without Name', () => {
    it('shows U as fallback initial when user has no name', async () => {
      // Import mock to modify it
      const { useAuthStore } = await import('../../src/stores/authStore')
      vi.mocked(useAuthStore).mockReturnValueOnce({
        user: { id: '1', email: 'test@example.com', name: '' },
        logout: mockLogout,
      })

      renderWithRouter(<Sidebar />)

      // Should show 'U' as fallback
      expect(screen.getByText('U')).toBeInTheDocument()
    })
  })
})
