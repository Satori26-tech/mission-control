import { useEffect } from 'react'
import { Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { Toaster } from '@/components/ui/sonner'
import { Sidebar } from '@/components/layout/Sidebar'
import { MobileNav } from '@/components/layout/MobileNav'
import { Header } from '@/components/layout/Header'
import { Login } from '@/pages/Login'
import { Dashboard } from '@/pages/Dashboard'
import { Tasks } from '@/pages/Tasks'
import { Projects } from '@/pages/Projects'
import { ProjectDetail } from '@/pages/ProjectDetail'
import { Kanban } from '@/pages/Kanban'
import { Activity } from '@/pages/Activity'
import { Settings } from '@/pages/Settings'
import { ChatPage } from '@/pages/ChatPage'
import { VoiceSettings } from '@/pages/VoiceSettings'
import { Knowledge } from '@/pages/Knowledge'
import { TestMobilePage } from '@/pages/TestMobilePage'
import TouchTest from '@/pages/TouchTest'
import { useAuthStore } from '@/stores/authStore'

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { token, checkAuth } = useAuthStore()
  const location = useLocation()
  
  useEffect(() => {
    checkAuth()
  }, [checkAuth])
  
  if (!token) {
    return <Navigate to="/login" state={{ from: location }} replace />
  }
  
  return <>{children}</>
}

function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background">
      <Sidebar />
      <div className="md:pl-64">
        <Header />
        <main className="pb-20 md:pb-0">
          {children}
        </main>
      </div>
      <MobileNav />
    </div>
  )
}

function App() {
  return (
    <>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/test-mobile" element={<TestMobilePage />} />
        <Route path="/touch-test" element={<TouchTest />} />
        
        <Route
          path="/"
          element={
            <ProtectedRoute>
              <AppLayout>
                <Dashboard />
              </AppLayout>
            </ProtectedRoute>
          }
        />
        
        <Route
          path="/tasks"
          element={
            <ProtectedRoute>
              <AppLayout>
                <Tasks />
              </AppLayout>
            </ProtectedRoute>
          }
        />
        
        <Route
          path="/projects"
          element={
            <ProtectedRoute>
              <AppLayout>
                <Projects />
              </AppLayout>
            </ProtectedRoute>
          }
        />
        
        <Route
          path="/projects/:id"
          element={
            <ProtectedRoute>
              <AppLayout>
                <ProjectDetail />
              </AppLayout>
            </ProtectedRoute>
          }
        />
        
        <Route
          path="/kanban"
          element={
            <ProtectedRoute>
              <AppLayout>
                <Kanban />
              </AppLayout>
            </ProtectedRoute>
          }
        />
        
        <Route
          path="/activity"
          element={
            <ProtectedRoute>
              <AppLayout>
                <Activity />
              </AppLayout>
            </ProtectedRoute>
          }
        />
        
        <Route
          path="/settings"
          element={
            <ProtectedRoute>
              <AppLayout>
                <Settings />
              </AppLayout>
            </ProtectedRoute>
          }
        />
        
        <Route
          path="/chat"
          element={
            <ProtectedRoute>
              <AppLayout>
                <ChatPage />
              </AppLayout>
            </ProtectedRoute>
          }
        />
        
        <Route
          path="/voice-settings"
          element={
            <ProtectedRoute>
              <AppLayout>
                <VoiceSettings />
              </AppLayout>
            </ProtectedRoute>
          }
        />
        
        <Route
          path="/knowledge"
          element={
            <ProtectedRoute>
              <AppLayout>
                <Knowledge />
              </AppLayout>
            </ProtectedRoute>
          }
        />
        
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      
      <Toaster position="bottom-right" />
    </>
  )
}

export default App
