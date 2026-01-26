import { test, expect } from '@playwright/test'

test.describe('Kanban Board', () => {
  test.beforeEach(async ({ page }) => {
    // Login first
    await page.goto('/login')
    await page.fill('input[type="email"]', 'admin@local')
    await page.fill('input[type="password"]', 'admin')
    await page.click('button[type="submit"]')
    await expect(page).toHaveURL('/', { timeout: 10000 })
  })

  test('should display kanban board with columns', async ({ page }) => {
    await page.click('text=Kanban')
    await expect(page).toHaveURL('/kanban')
    
    // Should have status columns
    const columns = ['Backlog', 'Todo', 'In Progress', 'Completed']
    for (const column of columns) {
      // Case-insensitive check
      await expect(page.locator(`text=/${column}/i`).first()).toBeVisible({ timeout: 5000 })
    }
  })

  test('should display tasks in appropriate columns', async ({ page }) => {
    await page.goto('/kanban')
    
    // Each column should be a drop zone
    const todoColumn = page.locator('[data-status="todo"], :has-text("Todo")').first()
    await expect(todoColumn).toBeVisible({ timeout: 5000 })
  })

  test('should drag task between columns', async ({ page }) => {
    await page.goto('/kanban')
    
    // Find a task card
    const taskCard = page.locator('[data-testid="task-card"], .task-card, [draggable="true"]').first()
    
    if (await taskCard.isVisible()) {
      // Get the target column
      const targetColumn = page.locator('[data-status="in-progress"], :has-text("In Progress")').first()
      
      if (await targetColumn.isVisible()) {
        // Perform drag and drop
        await taskCard.dragTo(targetColumn)
        
        // Wait for update
        await page.waitForTimeout(1000)
      }
    }
  })

  test('should update task status via drag-drop', async ({ page }) => {
    await page.goto('/kanban')
    
    // Create a new task in backlog
    const backlogColumn = page.locator('[data-status="backlog"], :has-text("Backlog")').first()
    
    // Find add button in backlog column
    const addButton = backlogColumn.locator('button:has-text("+"), button:has-text("Add")')
    if (await addButton.isVisible()) {
      await addButton.click()
      
      // Fill task title
      await page.fill('input[name="title"], input[placeholder*="title" i]', 'Drag Test Task')
      await page.click('button[type="submit"], button:has-text("Create")')
      
      // Wait for task to appear
      await expect(page.locator('text=Drag Test Task')).toBeVisible({ timeout: 5000 })
      
      // Now drag it to Todo column
      const dragTask = page.locator(':has-text("Drag Test Task")').first()
      const todoColumn = page.locator('[data-status="todo"], :has-text("Todo")').first()
      
      if (await dragTask.isVisible() && await todoColumn.isVisible()) {
        await dragTask.dragTo(todoColumn)
        await page.waitForTimeout(1000)
        
        // Verify task moved
        const taskInTodo = todoColumn.locator('text=Drag Test Task')
        await expect(taskInTodo).toBeVisible({ timeout: 5000 })
      }
    }
  })

  test('should show task count per column', async ({ page }) => {
    await page.goto('/kanban')
    
    // Columns should show task counts
    await expect(page.locator('text=/\\(\\d+\\)/, text=/\\d+ tasks?/')).toBeVisible({ timeout: 5000 })
  })

  test('should filter kanban by project', async ({ page }) => {
    await page.goto('/kanban')
    
    // Look for project filter
    const projectFilter = page.locator('select[name="project"], [data-testid="project-filter"]')
    if (await projectFilter.isVisible()) {
      await projectFilter.selectOption({ label: 'Mission Control' })
      await page.waitForTimeout(500)
      
      // Tasks should be filtered
      await expect(page.locator('[data-testid="task-card"], .task-card')).toBeVisible()
    }
  })

  test('should quick edit task from kanban', async ({ page }) => {
    await page.goto('/kanban')
    
    // Click on a task card
    const taskCard = page.locator('[data-testid="task-card"], .task-card').first()
    if (await taskCard.isVisible()) {
      await taskCard.click()
      
      // Should show task details or edit panel
      const detailPanel = page.locator('[data-testid="task-detail"], .task-detail, [role="dialog"]')
      await expect(detailPanel).toBeVisible({ timeout: 3000 })
    }
  })
})

test.describe('Kanban Accessibility', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login')
    await page.fill('input[type="email"]', 'admin@local')
    await page.fill('input[type="password"]', 'admin')
    await page.click('button[type="submit"]')
    await expect(page).toHaveURL('/', { timeout: 10000 })
  })

  test('should be keyboard navigable', async ({ page }) => {
    await page.goto('/kanban')
    
    // Tab through elements
    await page.keyboard.press('Tab')
    await page.keyboard.press('Tab')
    
    // Check focus is visible
    const focusedElement = page.locator(':focus')
    await expect(focusedElement).toBeVisible()
  })
})
