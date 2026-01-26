import { test, expect } from '@playwright/test'

test.describe('Authentication', () => {
  test('should display login page', async ({ page }) => {
    await page.goto('/login')
    
    // Should show login form
    await expect(page.locator('input[type="email"]')).toBeVisible()
    await expect(page.locator('input[type="password"]')).toBeVisible()
    await expect(page.locator('button[type="submit"]')).toBeVisible()
  })

  test('should login with valid credentials', async ({ page }) => {
    await page.goto('/login')
    
    await page.fill('input[type="email"]', 'admin@local')
    await page.fill('input[type="password"]', 'admin')
    await page.click('button[type="submit"]')
    
    // Should redirect to dashboard
    await expect(page).toHaveURL('/', { timeout: 10000 })
    
    // Should show user is logged in
    await expect(page.locator('text=Dashboard, text=Welcome, text=Projects')).toBeVisible({ timeout: 5000 })
  })

  test('should persist login session', async ({ page }) => {
    // Login
    await page.goto('/login')
    await page.fill('input[type="email"]', 'admin@local')
    await page.fill('input[type="password"]', 'admin')
    await page.click('button[type="submit"]')
    await expect(page).toHaveURL('/', { timeout: 10000 })
    
    // Refresh page
    await page.reload()
    
    // Should still be logged in
    await expect(page).not.toHaveURL('/login')
  })

  test('should logout successfully', async ({ page }) => {
    // Login first
    await page.goto('/login')
    await page.fill('input[type="email"]', 'admin@local')
    await page.fill('input[type="password"]', 'admin')
    await page.click('button[type="submit"]')
    await expect(page).toHaveURL('/', { timeout: 10000 })
    
    // Find and click logout
    const logoutButton = page.locator('button:has-text("Logout"), button:has-text("Sign Out"), a:has-text("Logout")')
    
    // May need to open menu first
    const menuButton = page.locator('[data-testid="user-menu"], button:has-text("Menu")')
    if (await menuButton.isVisible()) {
      await menuButton.click()
    }
    
    if (await logoutButton.isVisible({ timeout: 3000 })) {
      await logoutButton.click()
      
      // Should redirect to login
      await expect(page).toHaveURL('/login', { timeout: 5000 })
    }
  })

  test('should protect routes when not authenticated', async ({ page }) => {
    // Clear any existing session
    await page.goto('/login')
    await page.evaluate(() => {
      localStorage.clear()
      sessionStorage.clear()
    })
    
    // Try to access protected routes
    const protectedRoutes = ['/tasks', '/projects', '/kanban', '/settings']
    
    for (const route of protectedRoutes) {
      await page.goto(route)
      await expect(page).toHaveURL('/login', { timeout: 5000 })
    }
  })
})

test.describe('Password Change', () => {
  test('should navigate to settings', async ({ page }) => {
    // Login
    await page.goto('/login')
    await page.fill('input[type="email"]', 'admin@local')
    await page.fill('input[type="password"]', 'admin')
    await page.click('button[type="submit"]')
    await expect(page).toHaveURL('/', { timeout: 10000 })
    
    // Go to settings
    await page.click('text=Settings')
    await expect(page).toHaveURL('/settings')
  })
})
