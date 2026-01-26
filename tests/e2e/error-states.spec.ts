import { test, expect } from '@playwright/test'

test.describe('Error States', () => {
  test.describe('Authentication Errors', () => {
    test('should show error for invalid credentials', async ({ page }) => {
      await page.goto('/login')
      
      await page.fill('input[type="email"]', 'wrong@email.com')
      await page.fill('input[type="password"]', 'wrongpassword')
      await page.click('button[type="submit"]')
      
      // Should show error message
      await expect(page.locator('text=/invalid|error|incorrect|failed/i')).toBeVisible({ timeout: 5000 })
      
      // Should stay on login page
      await expect(page).toHaveURL('/login')
    })

    test('should show error for empty credentials', async ({ page }) => {
      await page.goto('/login')
      
      // Try to submit without filling in fields
      await page.click('button[type="submit"]')
      
      // Should show validation error
      await expect(page.locator('text=/required|empty|fill/i')).toBeVisible({ timeout: 3000 })
    })

    test('should redirect to login when not authenticated', async ({ page }) => {
      // Try to access protected route directly
      await page.goto('/tasks')
      
      // Should redirect to login
      await expect(page).toHaveURL('/login', { timeout: 5000 })
    })

    test('should redirect to login when token expires', async ({ page }) => {
      // Login first
      await page.goto('/login')
      await page.fill('input[type="email"]', 'admin@local')
      await page.fill('input[type="password"]', 'admin')
      await page.click('button[type="submit"]')
      await expect(page).toHaveURL('/', { timeout: 10000 })
      
      // Clear token from storage
      await page.evaluate(() => {
        localStorage.removeItem('token')
      })
      
      // Refresh page
      await page.reload()
      
      // Should redirect to login
      await expect(page).toHaveURL('/login', { timeout: 5000 })
    })
  })

  test.describe('Form Validation Errors', () => {
    test.beforeEach(async ({ page }) => {
      await page.goto('/login')
      await page.fill('input[type="email"]', 'admin@local')
      await page.fill('input[type="password"]', 'admin')
      await page.click('button[type="submit"]')
      await expect(page).toHaveURL('/', { timeout: 10000 })
    })

    test('should show error for empty task title', async ({ page }) => {
      await page.goto('/tasks')
      await page.click('button:has-text("Create"), button:has-text("Add")')
      
      // Try to submit without title
      const submitButton = page.locator('button[type="submit"], button:has-text("Create")')
      if (await submitButton.isVisible()) {
        await submitButton.click()
        
        // Should show validation error
        await expect(page.locator('text=/required|title|empty/i')).toBeVisible({ timeout: 3000 })
      }
    })

    test('should show error for empty project name', async ({ page }) => {
      await page.goto('/projects')
      await page.click('button:has-text("Create"), button:has-text("New")')
      
      // Try to submit without name
      const submitButton = page.locator('button[type="submit"], button:has-text("Create")')
      if (await submitButton.isVisible()) {
        await submitButton.click()
        
        // Should show validation error
        await expect(page.locator('text=/required|name|empty/i')).toBeVisible({ timeout: 3000 })
      }
    })
  })

  test.describe('Network Errors', () => {
    test.beforeEach(async ({ page }) => {
      await page.goto('/login')
      await page.fill('input[type="email"]', 'admin@local')
      await page.fill('input[type="password"]', 'admin')
      await page.click('button[type="submit"]')
      await expect(page).toHaveURL('/', { timeout: 10000 })
    })

    test('should handle API timeout gracefully', async ({ page }) => {
      // Slow down API responses
      await page.route('**/api/**', async (route) => {
        await new Promise(resolve => setTimeout(resolve, 30000)) // 30s delay
        await route.continue()
      })
      
      await page.goto('/tasks')
      
      // Should show loading state
      await expect(page.locator('text=/loading/i')).toBeVisible({ timeout: 3000 })
    })

    test('should show error when API is down', async ({ page }) => {
      // Make API calls fail
      await page.route('**/api/tasks**', (route) => {
        route.fulfill({
          status: 500,
          body: JSON.stringify({ error: 'Internal server error' }),
        })
      })
      
      await page.goto('/tasks')
      
      // Should show error state or message
      await expect(page.locator('text=/error|failed|unavailable/i')).toBeVisible({ timeout: 5000 })
    })
  })

  test.describe('404 Errors', () => {
    test.beforeEach(async ({ page }) => {
      await page.goto('/login')
      await page.fill('input[type="email"]', 'admin@local')
      await page.fill('input[type="password"]', 'admin')
      await page.click('button[type="submit"]')
      await expect(page).toHaveURL('/', { timeout: 10000 })
    })

    test('should show 404 for non-existent project', async ({ page }) => {
      await page.goto('/projects/non-existent-id-12345')
      
      // Should show not found message
      await expect(page.locator('text=/not found|404|doesn.*exist/i')).toBeVisible({ timeout: 5000 })
    })

    test('should show 404 for non-existent page', async ({ page }) => {
      await page.goto('/this-page-does-not-exist')
      
      // Should show 404 or redirect
      const is404 = await page.locator('text=/not found|404/i').isVisible({ timeout: 3000 }).catch(() => false)
      const isHome = page.url().endsWith('/') || page.url().endsWith('/login')
      
      expect(is404 || isHome).toBe(true)
    })
  })

  test.describe('Permission Errors', () => {
    test('should handle unauthorized access gracefully', async ({ page }) => {
      await page.goto('/login')
      await page.fill('input[type="email"]', 'admin@local')
      await page.fill('input[type="password"]', 'admin')
      await page.click('button[type="submit"]')
      await expect(page).toHaveURL('/', { timeout: 10000 })
      
      // Simulate unauthorized response
      await page.route('**/api/admin/**', (route) => {
        route.fulfill({
          status: 403,
          body: JSON.stringify({ error: 'Forbidden' }),
        })
      })
      
      // Access should be denied gracefully
      await page.goto('/admin')
      
      // Should either show error or redirect
      const hasError = await page.locator('text=/forbidden|unauthorized|access denied/i').isVisible({ timeout: 3000 }).catch(() => false)
      const redirected = !page.url().includes('/admin')
      
      expect(hasError || redirected).toBe(true)
    })
  })
})

test.describe('Error Recovery', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login')
    await page.fill('input[type="email"]', 'admin@local')
    await page.fill('input[type="password"]', 'admin')
    await page.click('button[type="submit"]')
    await expect(page).toHaveURL('/', { timeout: 10000 })
  })

  test('should recover from temporary API failure', async ({ page }) => {
    let callCount = 0
    
    // First call fails, second succeeds
    await page.route('**/api/tasks**', (route) => {
      callCount++
      if (callCount === 1) {
        route.fulfill({
          status: 500,
          body: JSON.stringify({ error: 'Temporary error' }),
        })
      } else {
        route.continue()
      }
    })
    
    await page.goto('/tasks')
    
    // Click retry if available
    const retryButton = page.locator('button:has-text("Retry"), button:has-text("Try Again")')
    if (await retryButton.isVisible({ timeout: 3000 })) {
      await retryButton.click()
      
      // Should recover
      await expect(page.locator('[data-testid="task-card"], .task-card, text=Tasks')).toBeVisible({ timeout: 5000 })
    }
  })
})
