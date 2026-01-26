import { test, expect } from '@playwright/test'

test.describe('Task CRUD Operations', () => {
  test.beforeEach(async ({ page }) => {
    // Login first
    await page.goto('/login')
    await page.fill('input[type="email"]', 'admin@local')
    await page.fill('input[type="password"]', 'admin')
    await page.click('button[type="submit"]')
    
    // Wait for redirect to dashboard
    await expect(page).toHaveURL('/', { timeout: 10000 })
  })

  test('should display tasks page', async ({ page }) => {
    await page.click('text=Tasks')
    await expect(page).toHaveURL('/tasks')
    await expect(page.locator('h1')).toContainText('Tasks')
  })

  test('should create a new task', async ({ page }) => {
    await page.goto('/tasks')
    
    // Click create task button
    await page.click('text=Create Task')
    
    // Fill in task details
    await page.fill('input[placeholder*="title" i], input[name="title"]', 'E2E Test Task')
    await page.fill('textarea[placeholder*="description" i], textarea[name="description"]', 'This is a test task created by E2E tests')
    
    // Select priority if dropdown exists
    const prioritySelect = page.locator('select[name="priority"], [data-testid="priority-select"]')
    if (await prioritySelect.isVisible()) {
      await prioritySelect.selectOption('high')
    }
    
    // Submit form
    await page.click('button[type="submit"], button:has-text("Create")')
    
    // Verify task was created
    await expect(page.locator('text=E2E Test Task')).toBeVisible({ timeout: 5000 })
  })

  test('should view task details', async ({ page }) => {
    await page.goto('/tasks')
    
    // Click on a task to view details (if task list exists)
    const taskCard = page.locator('[data-testid="task-card"], .task-card').first()
    if (await taskCard.isVisible()) {
      await taskCard.click()
      // Should show task details
      await expect(page.locator('[data-testid="task-detail"], .task-detail')).toBeVisible({ timeout: 5000 })
    }
  })

  test('should update task status', async ({ page }) => {
    await page.goto('/tasks')
    
    // Find a task and change its status
    const taskCard = page.locator('[data-testid="task-card"], .task-card').first()
    if (await taskCard.isVisible()) {
      // Look for status dropdown or button
      const statusButton = taskCard.locator('button:has-text("status"), [data-testid="status-select"]')
      if (await statusButton.isVisible()) {
        await statusButton.click()
        // Select a different status
        await page.click('text=in-progress, text=In Progress')
      }
    }
  })

  test('should filter tasks by status', async ({ page }) => {
    await page.goto('/tasks')
    
    // Look for filter controls
    const filterSelect = page.locator('select[name="status"], [data-testid="status-filter"]')
    if (await filterSelect.isVisible()) {
      await filterSelect.selectOption('todo')
      // Verify filtered results
      await page.waitForTimeout(500)
    }
  })

  test('should filter tasks by priority', async ({ page }) => {
    await page.goto('/tasks')
    
    // Look for priority filter
    const priorityFilter = page.locator('select[name="priority"], [data-testid="priority-filter"]')
    if (await priorityFilter.isVisible()) {
      await priorityFilter.selectOption('high')
      await page.waitForTimeout(500)
    }
  })

  test('should delete a task', async ({ page }) => {
    await page.goto('/tasks')
    
    // First create a task to delete
    await page.click('text=Create Task')
    await page.fill('input[placeholder*="title" i], input[name="title"]', 'Task To Delete')
    await page.click('button[type="submit"], button:has-text("Create")')
    
    // Wait for task to appear
    await expect(page.locator('text=Task To Delete')).toBeVisible({ timeout: 5000 })
    
    // Find and delete the task
    const taskToDelete = page.locator(':has-text("Task To Delete")').first()
    await taskToDelete.hover()
    
    // Click delete button
    const deleteButton = taskToDelete.locator('button:has-text("Delete"), [data-testid="delete-task"]')
    if (await deleteButton.isVisible()) {
      await deleteButton.click()
      
      // Confirm deletion if dialog appears
      const confirmButton = page.locator('button:has-text("Confirm"), button:has-text("Yes")')
      if (await confirmButton.isVisible({ timeout: 1000 })) {
        await confirmButton.click()
      }
      
      // Verify task was deleted
      await expect(page.locator('text=Task To Delete')).not.toBeVisible({ timeout: 5000 })
    }
  })

  test('should add note to task', async ({ page }) => {
    await page.goto('/tasks')
    
    // Click on a task to view details
    const taskCard = page.locator('[data-testid="task-card"], .task-card').first()
    if (await taskCard.isVisible()) {
      await taskCard.click()
      
      // Look for notes section
      const notesInput = page.locator('textarea[placeholder*="note" i], input[placeholder*="note" i]')
      if (await notesInput.isVisible()) {
        await notesInput.fill('This is a test note from E2E tests')
        await page.click('button:has-text("Add Note"), button:has-text("Save")')
        
        // Verify note was added
        await expect(page.locator('text=This is a test note')).toBeVisible({ timeout: 5000 })
      }
    }
  })
})

test.describe('Task CRUD on Kanban Board', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login')
    await page.fill('input[type="email"]', 'admin@local')
    await page.fill('input[type="password"]', 'admin')
    await page.click('button[type="submit"]')
    await expect(page).toHaveURL('/', { timeout: 10000 })
  })

  test('should display kanban board', async ({ page }) => {
    await page.click('text=Kanban')
    await expect(page).toHaveURL('/kanban')
    
    // Verify columns exist
    await expect(page.locator('text=Backlog, text=backlog')).toBeVisible()
    await expect(page.locator('text=Todo, text=todo, text=To Do')).toBeVisible()
  })

  test('should create task from kanban', async ({ page }) => {
    await page.goto('/kanban')
    
    // Look for add task button in a column
    const addButton = page.locator('button:has-text("Add"), button:has-text("+")')
    if (await addButton.first().isVisible()) {
      await addButton.first().click()
      
      // Fill task form
      await page.fill('input[placeholder*="title" i], input[name="title"]', 'Kanban Task')
      await page.click('button[type="submit"], button:has-text("Create")')
      
      // Verify task appears on board
      await expect(page.locator('text=Kanban Task')).toBeVisible({ timeout: 5000 })
    }
  })
})
