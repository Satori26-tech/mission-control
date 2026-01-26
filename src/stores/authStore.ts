import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { User } from '@/types'
import { auth } from '@/lib/api'

interface AuthState {
  user: User | null
  token: string | null
  isLoading: boolean
  error: string | null
  
  login: (email: string, password: string) => Promise<void>
  logout: () => void
  checkAuth: () => Promise<void>
  clearError: () => void
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, _get) => ({
      user: null,
      token: null,
      isLoading: false,
      error: null,
      
      login: async (email: string, password: string) => {
        set({ isLoading: true, error: null })
        try {
          const response = await auth.login(email, password)
          localStorage.setItem('token', response.token)
          set({ 
            user: response.user, 
            token: response.token, 
            isLoading: false 
          })
        } catch (error) {
          set({ 
            error: error instanceof Error ? error.message : 'Login failed', 
            isLoading: false 
          })
          throw error
        }
      },
      
      logout: () => {
        localStorage.removeItem('token')
        set({ user: null, token: null })
      },
      
      checkAuth: async () => {
        const token = localStorage.getItem('token')
        if (!token) {
          set({ user: null, token: null })
          return
        }
        
        try {
          const user = await auth.me()
          set({ user, token })
        } catch {
          localStorage.removeItem('token')
          set({ user: null, token: null })
        }
      },
      
      clearError: () => set({ error: null }),
    }),
    {
      name: 'auth-storage',
      partialize: (state) => ({ token: state.token }),
    }
  )
)
