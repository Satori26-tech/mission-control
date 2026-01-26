import { test, expect } from '@playwright/test'

test.describe('Authentication', () => {
  test('shows login page when not authenticated', async ({ page }) => {
    await page.goto('/')
    await expect(page).toHaveURL(/.*login/)
    await expect(page.locator('text=Mission Control')).toBeVisible()
    await expect(page.locator('text=Sign in to access')).toBeVisible()
  })

  test('can log in with valid credentials', async ({ page }) => {
    await page.goto('/login')
    
    await page.fill('input[type="email"]', 'admin@local')
    await page.fill('input[type="password"]', 'admin')
    await page.click('button[type="submit"]')
    
    // Should redirect to dashboard
    await expect(page).toHaveURL('/')
    await expect(page.locator('text=Dashboard')).toBeVisible()
  })

  test('shows error with invalid credentials', async ({ page }) => {
    await page.goto('/login')
    
    await page.fill('input[type="email"]', 'admin@local')
    await page.fill('input[type="password"]', 'wrongpassword')
    await page.click('button[type="submit"]')
    
    // Should show error
    await expect(page.locator('text=Invalid credentials')).toBeVisible()
  })

  test('can log out', async ({ page }) => {
    // First log in
    await page.goto('/login')
    await page.fill('input[type="email"]', 'admin@local')
    await page.fill('input[type="password"]', 'admin')
    await page.click('button[type="submit"]')
    
    await expect(page).toHaveURL('/')
    
    // Now log out
    await page.click('text=Sign out')
    
    await expect(page).toHaveURL(/.*login/)
  })
})

test.describe('Dashboard', () => {
  test.beforeEach(async ({ page }) => {
    // Log in before each test
    await page.goto('/login')
    await page.fill('input[type="email"]', 'admin@local')
    await page.fill('input[type="password"]', 'admin')
    await page.click('button[type="submit"]')
    await expect(page).toHaveURL('/')
  })

  test('displays dashboard with stats', async ({ page }) => {
    await expect(page.locator('text=Dashboard')).toBeVisible()
    await expect(page.locator('text=To Do')).toBeVisible()
    await expect(page.locator('text=In Progress')).toBeVisible()
    await expect(page.locator('text=Done Today')).toBeVisible()
    await expect(page.locator('text=Blocked')).toBeVisible()
  })

  test('displays Emma Status widget', async ({ page }) => {
    await expect(page.locator('text=Emma Status')).toBeVisible()
  })

  test('displays Projects overview', async ({ page }) => {
    await expect(page.locator('text=Projects').first()).toBeVisible()
  })

  test('can open new task dialog', async ({ page }) => {
    await page.click('text=New Task')
    await expect(page.locator('text=New Task')).toBeVisible()
    await expect(page.locator('input[placeholder="Task title..."]')).toBeVisible()
  })
})

test.describe('Tasks', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login')
    await page.fill('input[type="email"]', 'admin@local')
    await page.fill('input[type="password"]', 'admin')
    await page.click('button[type="submit"]')
    await page.goto('/tasks')
  })

  test('displays tasks page', async ({ page }) => {
    await expect(page.locator('h1:text("Tasks")')).toBeVisible()
    await expect(page.locator('text=Manage all your tasks')).toBeVisible()
  })

  test('can filter tasks by status', async ({ page }) => {
    await page.click('text=All Status')
    await page.click('text=To Do')
    // Filters should be applied
  })

  test('can search tasks', async ({ page }) => {
    await page.fill('input[placeholder="Search tasks..."]', 'test')
  })
})

test.describe('Kanban', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login')
    await page.fill('input[type="email"]', 'admin@local')
    await page.fill('input[type="password"]', 'admin')
    await page.click('button[type="submit"]')
    await page.goto('/kanban')
  })

  test('displays kanban board', async ({ page }) => {
    await expect(page.locator('h1:text("Kanban Board")')).toBeVisible()
    await expect(page.locator('text=Backlog')).toBeVisible()
    await expect(page.locator('text=To Do')).toBeVisible()
    await expect(page.locator('text=In Progress')).toBeVisible()
    await expect(page.locator('text=In Review')).toBeVisible()
  })
})

test.describe('Projects', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login')
    await page.fill('input[type="email"]', 'admin@local')
    await page.fill('input[type="password"]', 'admin')
    await page.click('button[type="submit"]')
    await page.goto('/projects')
  })

  test('displays projects page', async ({ page }) => {
    await expect(page.locator('h1:text("Projects")')).toBeVisible()
    await expect(page.locator('text=Block Index')).toBeVisible()
    await expect(page.locator('text=Shot Recon')).toBeVisible()
  })

  test('can open new project dialog', async ({ page }) => {
    await page.click('text=New Project')
    await expect(page.locator('input[placeholder="Project name"]')).toBeVisible()
  })
})

test.describe('Mobile responsiveness', () => {
  test.use({ viewport: { width: 375, height: 667 } })

  test('shows mobile navigation', async ({ page }) => {
    await page.goto('/login')
    await page.fill('input[type="email"]', 'admin@local')
    await page.fill('input[type="password"]', 'admin')
    await page.click('button[type="submit"]')
    
    // Mobile nav should be visible at bottom
    await expect(page.locator('nav').last()).toBeVisible()
  })
})
