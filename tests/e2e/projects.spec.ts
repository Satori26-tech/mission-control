import { test, expect } from '@playwright/test'

test.describe('Project CRUD Operations', () => {
  test.beforeEach(async ({ page }) => {
    // Login first
    await page.goto('/login')
    await page.fill('input[type="email"]', 'admin@local')
    await page.fill('input[type="password"]', 'admin')
    await page.click('button[type="submit"]')
    
    // Wait for redirect to dashboard
    await expect(page).toHaveURL('/', { timeout: 10000 })
  })

  test('should display projects page', async ({ page }) => {
    await page.click('text=Projects')
    await expect(page).toHaveURL('/projects')
    await expect(page.locator('h1')).toContainText('Projects')
  })

  test('should display project list', async ({ page }) => {
    await page.goto('/projects')
    
    // Should show at least one project (Mission Control)
    await expect(page.locator('text=Mission Control')).toBeVisible({ timeout: 5000 })
  })

  test('should create a new project', async ({ page }) => {
    await page.goto('/projects')
    
    // Click create project button
    await page.click('button:has-text("Create"), button:has-text("New Project"), button:has-text("Add")')
    
    // Fill in project details
    await page.fill('input[placeholder*="name" i], input[name="name"]', 'E2E Test Project')
    await page.fill('textarea[placeholder*="description" i], textarea[name="description"]', 'Project created by E2E tests')
    
    // Fill goal and idea (GISMO) if fields exist
    const goalField = page.locator('textarea[placeholder*="goal" i], textarea[name="goal"]')
    if (await goalField.isVisible()) {
      await goalField.fill('Test goal for E2E project.')
    }
    
    const ideaField = page.locator('textarea[placeholder*="idea" i], textarea[name="idea"]')
    if (await ideaField.isVisible()) {
      await ideaField.fill('Test idea explaining the context for this E2E project.')
    }
    
    // Select color if color picker exists
    const colorInput = page.locator('input[type="color"], [data-testid="color-picker"]')
    if (await colorInput.isVisible()) {
      await colorInput.fill('#ff5500')
    }
    
    // Submit form
    await page.click('button[type="submit"], button:has-text("Create")')
    
    // Verify project was created
    await expect(page.locator('text=E2E Test Project')).toBeVisible({ timeout: 5000 })
  })

  test('should view project details', async ({ page }) => {
    await page.goto('/projects')
    
    // Click on Mission Control project
    await page.click('text=Mission Control')
    
    // Should show project details page
    await expect(page.locator('h1, h2').filter({ hasText: 'Mission Control' })).toBeVisible({ timeout: 5000 })
    
    // Should show phases
    await expect(page.locator('text=Phases, text=Phase')).toBeVisible()
  })

  test('should display project goal and idea', async ({ page }) => {
    await page.goto('/projects')
    await page.click('text=Mission Control')
    
    // Should display goal (GISMO)
    const goalSection = page.locator('text=Goal, :has-text("🎯")')
    await expect(goalSection).toBeVisible({ timeout: 5000 })
    
    // Should display idea
    const ideaSection = page.locator('text=Idea, :has-text("💡")')
    await expect(ideaSection).toBeVisible({ timeout: 5000 })
  })

  test('should update project', async ({ page }) => {
    await page.goto('/projects')
    
    // Find and click edit on a project
    const projectCard = page.locator(':has-text("E2E Test Project"), :has-text("Mission Control")').first()
    await projectCard.hover()
    
    const editButton = page.locator('button:has-text("Edit"), [data-testid="edit-project"]')
    if (await editButton.isVisible()) {
      await editButton.click()
      
      // Update description
      const descField = page.locator('textarea[name="description"]')
      if (await descField.isVisible()) {
        await descField.fill('Updated description by E2E tests')
        await page.click('button[type="submit"], button:has-text("Save")')
        
        // Verify update
        await expect(page.locator('text=Updated description')).toBeVisible({ timeout: 5000 })
      }
    }
  })

  test('should delete a project', async ({ page }) => {
    await page.goto('/projects')
    
    // First create a project to delete
    await page.click('button:has-text("Create"), button:has-text("New Project")')
    await page.fill('input[placeholder*="name" i], input[name="name"]', 'Project To Delete')
    await page.click('button[type="submit"], button:has-text("Create")')
    
    // Wait for project to appear
    await expect(page.locator('text=Project To Delete')).toBeVisible({ timeout: 5000 })
    
    // Find and delete the project
    const projectCard = page.locator(':has-text("Project To Delete")').first()
    await projectCard.hover()
    
    const deleteButton = page.locator('button:has-text("Delete"), [data-testid="delete-project"]')
    if (await deleteButton.isVisible()) {
      await deleteButton.click()
      
      // Confirm deletion if dialog appears
      const confirmButton = page.locator('button:has-text("Confirm"), button:has-text("Yes"), button:has-text("Delete")')
      if (await confirmButton.isVisible({ timeout: 2000 })) {
        await confirmButton.click()
      }
      
      // Verify project was deleted
      await expect(page.locator('text=Project To Delete')).not.toBeVisible({ timeout: 5000 })
    }
  })
})

test.describe('Project Phases', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login')
    await page.fill('input[type="email"]', 'admin@local')
    await page.fill('input[type="password"]', 'admin')
    await page.click('button[type="submit"]')
    await expect(page).toHaveURL('/', { timeout: 10000 })
  })

  test('should display phases for project', async ({ page }) => {
    await page.goto('/projects')
    await page.click('text=Mission Control')
    
    // Should show phases section
    await expect(page.locator('text=Phases')).toBeVisible()
    await expect(page.locator('text=Phase 1')).toBeVisible({ timeout: 5000 })
  })

  test('should create a new phase', async ({ page }) => {
    await page.goto('/projects')
    await page.click('text=Mission Control')
    
    // Click add phase button
    await page.click('button:has-text("Add Phase")')
    
    // Fill phase details
    await page.fill('input[placeholder*="name" i], input[name="name"]', 'E2E Test Phase')
    
    // Fill goal if available
    const goalField = page.locator('textarea[placeholder*="goal" i]')
    if (await goalField.isVisible()) {
      await goalField.fill('Test phase goal.')
    }
    
    // Submit
    await page.click('button[type="submit"], button:has-text("Create")')
    
    // Verify phase was created
    await expect(page.locator('text=E2E Test Phase')).toBeVisible({ timeout: 5000 })
  })

  test('should edit phase with goal and idea', async ({ page }) => {
    await page.goto('/projects')
    await page.click('text=Mission Control')
    
    // Find a phase and click edit
    const phaseCard = page.locator(':has-text("Phase 1")').first()
    await phaseCard.hover()
    
    const editButton = phaseCard.locator('button:has-text("Edit")')
    if (await editButton.isVisible()) {
      await editButton.click()
      
      // Check goal field is in edit dialog
      const goalField = page.locator('textarea[placeholder*="goal" i]')
      await expect(goalField).toBeVisible()
      
      // Check idea field is in edit dialog
      const ideaField = page.locator('textarea[placeholder*="idea" i]')
      await expect(ideaField).toBeVisible()
      
      // Close dialog
      await page.click('button:has-text("Cancel")')
    }
  })

  test('should show phase progress', async ({ page }) => {
    await page.goto('/projects')
    await page.click('text=Mission Control')
    
    // Phases should show task counts
    await expect(page.locator('text=/\\d+ tasks?/')).toBeVisible({ timeout: 5000 })
  })
})
