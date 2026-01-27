import { test, expect, Page } from '@playwright/test'

// Mobile Safari configuration to catch mobile-specific issues
const mobileSafariConfig = {
  viewport: { width: 390, height: 844 }, // iPhone 14 dimensions
  userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
  deviceScaleFactor: 3,
  isMobile: true,
  hasTouch: true,
}

// Helper function to login and navigate to chat
async function loginAndGoToChat(page: Page) {
  await page.goto('/login')
  await page.waitForLoadState('domcontentloaded')
  
  // Wait for login form to be ready
  await page.waitForSelector('input[type="email"]', { timeout: 10000 })
  
  // Fill login form
  await page.fill('input[type="email"]', 'admin@local')
  await page.fill('input[type="password"]', 'admin')
  
  // Click sign in button
  await page.getByRole('button', { name: /Sign in/i }).click()
  
  // Wait for redirect to dashboard
  await expect(page).toHaveURL('/', { timeout: 15000 })
  await page.waitForLoadState('domcontentloaded')
  
  // Navigate to chat
  await page.goto('/chat')
  await page.waitForLoadState('domcontentloaded')
  
  // Wait for chat page specific content (the "Chat with Agent" heading)
  await page.waitForSelector('h1:has-text("Chat")', { timeout: 10000 })
}

test.describe('Chat Page - Desktop', () => {
  test('should display chat page with all components', async ({ page }) => {
    await loginAndGoToChat(page)
    
    // Page title should be visible - use specific selector for the chat page h1
    const heading = page.locator('h1').filter({ hasText: 'Chat' })
    await expect(heading).toBeVisible({ timeout: 10000 })
    await expect(heading).toContainText('Chat')
    
    // Subtitle about AI agent should be visible
    await expect(page.getByText(/Talk directly|AI agent|Gateway/i)).toBeVisible()
    
    // Control buttons should be visible
    const connectOrDisconnect = page.locator('button').filter({ hasText: /Connect|Disconnect/i })
    await expect(connectOrDisconnect.first()).toBeVisible()
    
    // Clear History button should be visible
    await expect(page.getByRole('button', { name: /Clear/i })).toBeVisible()
  })

  test('should display connection info card', async ({ page }) => {
    await loginAndGoToChat(page)
    
    // Connection info section should show debug details
    await expect(page.getByText(/Connection Info/i)).toBeVisible({ timeout: 10000 })
    await expect(page.getByText(/Status:/i)).toBeVisible()
    await expect(page.getByText(/Connected:/i)).toBeVisible()
    await expect(page.getByText(/Messages:/i)).toBeVisible()
    await expect(page.getByText(/Session:/i)).toBeVisible()
  })

  test('should display chat input field', async ({ page }) => {
    await loginAndGoToChat(page)
    
    // Input field should be present
    const input = page.locator('input[type="text"]')
    await expect(input).toBeVisible({ timeout: 10000 })
    
    // Placeholder text should be present
    const placeholder = await input.getAttribute('placeholder')
    expect(placeholder).toBeTruthy()
  })

  test('should display send button', async ({ page }) => {
    await loginAndGoToChat(page)
    
    const sendButton = page.getByRole('button', { name: /Send/i })
    await expect(sendButton).toBeVisible({ timeout: 10000 })
  })

  test('should allow typing in the message input', async ({ page }) => {
    await loginAndGoToChat(page)
    
    const input = page.locator('input[type="text"]')
    await expect(input).toBeVisible({ timeout: 10000 })
    
    // Type a message
    await input.fill('Hello, this is a test message!')
    
    // Verify the value was entered
    await expect(input).toHaveValue('Hello, this is a test message!')
  })

  test('send button should be clickable', async ({ page }) => {
    await loginAndGoToChat(page)
    
    const sendButton = page.getByRole('button', { name: /Send/i })
    await expect(sendButton).toBeVisible({ timeout: 10000 })
    
    // Button should be enabled (clickable)
    await expect(sendButton).toBeEnabled()
    
    // Should be able to click it
    await sendButton.click()
    
    // Page should not crash
    await expect(page).toHaveURL('/chat')
  })

  test('should show empty state message when no messages', async ({ page }) => {
    await loginAndGoToChat(page)
    
    // Look for empty state text or messages area
    const emptyState = page.getByText(/No messages yet|Start a conversation/i)
    const messagesArea = page.locator('.overflow-y-auto')
    
    // Either empty state text or messages area should be visible
    await expect(emptyState.or(messagesArea)).toBeVisible({ timeout: 10000 })
  })

  test('should show connection status indicator', async ({ page }) => {
    await loginAndGoToChat(page)
    
    // Connection status should show one of the states
    const statusText = page.getByText(/Connected|Disconnected|Connecting|Error/i)
    await expect(statusText.first()).toBeVisible({ timeout: 10000 })
  })

  test('should be able to click connect button when disconnected', async ({ page }) => {
    await loginAndGoToChat(page)
    
    // Look for connect or disconnect button based on state
    const connectButton = page.getByRole('button', { name: /^Connect$/i })
    const disconnectButton = page.getByRole('button', { name: /Disconnect/i })
    
    // Wait for buttons to be available
    await page.waitForTimeout(1000)
    
    if (await connectButton.isVisible()) {
      await expect(connectButton).toBeEnabled()
      await connectButton.click()
      
      // Status should change
      await page.waitForTimeout(1000)
    } else if (await disconnectButton.isVisible()) {
      // Already connected
      await expect(disconnectButton).toBeEnabled()
    }
  })
})

test.describe('Chat Page - Mobile Safari', () => {
  test.use(mobileSafariConfig)

  test('should display chat page correctly on mobile Safari', async ({ page }) => {
    await loginAndGoToChat(page)
    
    // Page should load without errors - use specific selector for the chat page h1
    const heading = page.locator('h1').filter({ hasText: 'Chat' })
    await expect(heading).toBeVisible({ timeout: 10000 })
    await expect(heading).toContainText('Chat')
    
    // Chat interface should be visible
    await expect(page.locator('input[type="text"]')).toBeVisible()
    await expect(page.getByRole('button', { name: /Send/i })).toBeVisible()
  })

  test('chat input should be usable on mobile Safari', async ({ page }) => {
    await loginAndGoToChat(page)
    
    const input = page.locator('input[type="text"]')
    await expect(input).toBeVisible({ timeout: 10000 })
    
    // Tap to focus the input
    await input.tap()
    
    // Type a message
    await input.fill('Mobile Safari test message')
    
    // Verify the value
    await expect(input).toHaveValue('Mobile Safari test message')
  })

  test('send button should work on mobile Safari touch', async ({ page }) => {
    await loginAndGoToChat(page)
    
    const input = page.locator('input[type="text"]')
    const sendButton = page.getByRole('button', { name: /Send/i })
    
    await expect(input).toBeVisible({ timeout: 10000 })
    
    // Enter a message
    await input.fill('Touch test message')
    
    // Tap the send button
    await sendButton.tap()
    
    // Wait for potential action
    await page.waitForTimeout(500)
  })

  test('mobile Safari should handle viewport correctly', async ({ page }) => {
    await loginAndGoToChat(page)
    
    // Check that elements fit within mobile viewport
    const input = page.locator('input[type="text"]')
    await expect(input).toBeVisible({ timeout: 10000 })
    
    const inputBox = await input.boundingBox()
    
    expect(inputBox).toBeTruthy()
    if (inputBox) {
      // Input should be within viewport width (390px)
      expect(inputBox.x).toBeGreaterThanOrEqual(0)
      expect(inputBox.x + inputBox.width).toBeLessThanOrEqual(400) // Allow some margin
    }
  })

  test('mobile Safari should display connection status', async ({ page }) => {
    await loginAndGoToChat(page)
    
    // Status should be visible
    const statusText = page.getByText(/Connected|Disconnected|Connecting|Error/i)
    await expect(statusText.first()).toBeVisible({ timeout: 10000 })
  })

  test('chat messages area should be scrollable on mobile', async ({ page }) => {
    await loginAndGoToChat(page)
    
    // The messages container should exist
    const messagesArea = page.locator('.overflow-y-auto')
    await expect(messagesArea.first()).toBeVisible({ timeout: 10000 })
  })
})

test.describe('Chat Functionality - User Messages', () => {
  test('should add user message to chat when submitted', async ({ page }) => {
    // Handle alerts
    page.on('dialog', async dialog => {
      await dialog.accept()
    })
    
    await loginAndGoToChat(page)
    
    const input = page.locator('input[type="text"]')
    const sendButton = page.getByRole('button', { name: /Send/i })
    
    await expect(input).toBeVisible({ timeout: 10000 })
    
    // Type and send a message
    await input.fill('Test user message')
    await sendButton.click()
    
    // Wait for message to appear or input to clear
    await page.waitForTimeout(1000)
    
    // Check for message count change in debug info
    const messagesInfo = page.getByText(/Messages: \d+/)
    await expect(messagesInfo).toBeVisible()
  })

  test('should clear input after sending message', async ({ page }) => {
    // Handle alerts
    page.on('dialog', async dialog => {
      await dialog.accept()
    })
    
    await loginAndGoToChat(page)
    
    const input = page.locator('input[type="text"]')
    const sendButton = page.getByRole('button', { name: /Send/i })
    
    await expect(input).toBeVisible({ timeout: 10000 })
    
    // Type a message
    await input.fill('Message to send')
    await expect(input).toHaveValue('Message to send')
    
    // Send it
    await sendButton.click()
    
    // Input should be cleared
    await expect(input).toHaveValue('')
  })

  test('should not send empty messages', async ({ page }) => {
    let alertShown = false
    
    // Handle the alert dialog that pops up for empty messages
    page.on('dialog', async dialog => {
      alertShown = true
      expect(dialog.message().toLowerCase()).toContain('enter a message')
      await dialog.accept()
    })
    
    await loginAndGoToChat(page)
    
    const sendButton = page.getByRole('button', { name: /Send/i })
    await expect(sendButton).toBeVisible({ timeout: 10000 })
    
    // Try to send without typing anything
    await sendButton.click()
    
    // Wait for potential alert
    await page.waitForTimeout(500)
    
    // Alert should have been shown
    expect(alertShown).toBe(true)
  })

  test('should submit message on Enter key', async ({ page }) => {
    // Handle alerts
    page.on('dialog', async dialog => {
      await dialog.accept()
    })
    
    await loginAndGoToChat(page)
    
    const input = page.locator('input[type="text"]')
    await expect(input).toBeVisible({ timeout: 10000 })
    
    // Type a message and press Enter
    await input.fill('Enter key test')
    await input.press('Enter')
    
    // Input should be cleared (message submitted)
    await expect(input).toHaveValue('')
  })
})

test.describe('Chat WebSocket Connection', () => {
  test('should attempt to auto-connect on page load', async ({ page }) => {
    await loginAndGoToChat(page)
    
    // Wait for connection attempt
    await page.waitForTimeout(3000)
    
    // Status should be visible (either connecting, connected, or error)
    const statusInfo = page.getByText(/Status:/i)
    await expect(statusInfo).toBeVisible({ timeout: 10000 })
  })

  test('should show connection status in debug info', async ({ page }) => {
    await loginAndGoToChat(page)
    
    // Connection info should show current status
    await expect(page.getByText(/Status:/i)).toBeVisible({ timeout: 10000 })
    await expect(page.getByText(/Connected:/i)).toBeVisible()
  })

  test('should display system message on connection change', async ({ page }) => {
    await loginAndGoToChat(page)
    
    // Wait for connection
    await page.waitForTimeout(3000)
    
    // If connected, should show system message or empty state
    const emptyState = page.getByText(/No messages yet/i)
    const systemMessage = page.getByText(/Connected|Disconnected/i)
    
    // Either we have messages or empty state
    await expect(emptyState.or(systemMessage.first())).toBeVisible({ timeout: 5000 })
  })

  test('should be able to manually connect/disconnect', async ({ page }) => {
    await loginAndGoToChat(page)
    
    // Find connect/disconnect button
    const connectButton = page.getByRole('button', { name: /^Connect$/i })
    const disconnectButton = page.getByRole('button', { name: /Disconnect/i })
    
    // Wait for initial state
    await page.waitForTimeout(2000)
    
    if (await disconnectButton.isVisible()) {
      // Currently connected - try disconnect
      await disconnectButton.click()
      await page.waitForTimeout(1000)
      
      // Should now show connect button
      await expect(connectButton).toBeVisible({ timeout: 5000 })
    } else if (await connectButton.isVisible()) {
      // Currently disconnected - try connect
      await expect(connectButton).toBeEnabled()
    }
  })
})

test.describe('Chat Page - Error Handling', () => {
  test('should handle page reload gracefully', async ({ page }) => {
    await loginAndGoToChat(page)
    await page.waitForTimeout(1000)
    
    // Reload the page
    await page.reload()
    await page.waitForLoadState('domcontentloaded')
    
    // Page should still work - wait for chat page content
    await page.waitForSelector('h1:has-text("Chat")', { timeout: 10000 })
    const heading = page.locator('h1').filter({ hasText: 'Chat' })
    await expect(heading).toBeVisible({ timeout: 10000 })
    await expect(heading).toContainText('Chat')
    await expect(page.locator('input[type="text"]')).toBeVisible()
  })

  test('should maintain auth state on chat page', async ({ page }) => {
    await loginAndGoToChat(page)
    
    // Should not redirect to login
    await expect(page).toHaveURL('/chat')
    
    // User info should be shown in debug section
    await expect(page.getByText(/User:/i)).toBeVisible({ timeout: 10000 })
    await expect(page.getByText(/admin@local/i)).toBeVisible()
  })

  test('should handle clear history button', async ({ page }) => {
    await loginAndGoToChat(page)
    
    const clearButton = page.getByRole('button', { name: /Clear/i })
    await expect(clearButton).toBeVisible({ timeout: 10000 })
    
    // Click clear
    await clearButton.click()
    
    // Wait for action
    await page.waitForTimeout(500)
    
    // Page should still be functional
    await expect(page.locator('input[type="text"]')).toBeVisible()
  })
})

test.describe('Chat Page - Mobile Safari Edge Cases', () => {
  test.use(mobileSafariConfig)

  test('should handle soft keyboard appearance', async ({ page }) => {
    await loginAndGoToChat(page)
    
    const input = page.locator('input[type="text"]')
    await expect(input).toBeVisible({ timeout: 10000 })
    
    // Focus input (would trigger soft keyboard on real device)
    await input.tap()
    await input.focus()
    
    // Input should remain visible and usable
    await expect(input).toBeVisible()
    await input.fill('Keyboard test')
    await expect(input).toHaveValue('Keyboard test')
  })

  test('should handle form submission on mobile', async ({ page }) => {
    // Handle alerts
    page.on('dialog', async dialog => {
      await dialog.accept()
    })
    
    await loginAndGoToChat(page)
    
    const input = page.locator('input[type="text"]')
    const form = page.locator('form')
    
    await expect(input).toBeVisible({ timeout: 10000 })
    await input.fill('Form submit test')
    
    // Submit the form
    await form.evaluate(f => (f as HTMLFormElement).requestSubmit())
    
    // Input should be cleared
    await expect(input).toHaveValue('')
  })

  test('should handle rapid taps on send button', async ({ page }) => {
    // Handle potential alerts
    page.on('dialog', async dialog => {
      await dialog.accept()
    })
    
    await loginAndGoToChat(page)
    
    const input = page.locator('input[type="text"]')
    const sendButton = page.getByRole('button', { name: /Send/i })
    
    await expect(input).toBeVisible({ timeout: 10000 })
    
    // Rapid taps
    await input.fill('Test 1')
    await sendButton.tap()
    await sendButton.tap()
    await sendButton.tap()
    
    // Page should not crash
    await page.waitForTimeout(500)
    await expect(page).toHaveURL('/chat')
  })

  test('should display properly in portrait orientation', async ({ page }) => {
    // Already in portrait (390x844)
    await loginAndGoToChat(page)
    
    // All main elements should be visible
    const heading = page.locator('h1').filter({ hasText: 'Chat' })
    await expect(heading).toBeVisible({ timeout: 10000 })
    await expect(page.locator('input[type="text"]')).toBeVisible()
    await expect(page.getByRole('button', { name: /Send/i })).toBeVisible()
  })

  test('should handle touch scrolling in messages area', async ({ page }) => {
    await loginAndGoToChat(page)
    
    const messagesArea = page.locator('.overflow-y-auto')
    await expect(messagesArea.first()).toBeVisible({ timeout: 10000 })
    
    // Area should have overflow class
    const scrollClass = await messagesArea.first().getAttribute('class')
    expect(scrollClass).toContain('overflow-y-auto')
  })
})

test.describe('Chat Page - Accessibility', () => {
  test('input should have proper attributes', async ({ page }) => {
    await loginAndGoToChat(page)
    
    const input = page.locator('input[type="text"]')
    await expect(input).toBeVisible({ timeout: 10000 })
    
    // Should have autocomplete off for chat
    await expect(input).toHaveAttribute('autocomplete', 'off')
    
    // Should have placeholder
    const placeholder = await input.getAttribute('placeholder')
    expect(placeholder).toBeTruthy()
  })

  test('send button should be properly labeled', async ({ page }) => {
    await loginAndGoToChat(page)
    
    const sendButton = page.getByRole('button', { name: /Send/i })
    await expect(sendButton).toBeVisible({ timeout: 10000 })
    
    // Button should have text content
    const buttonText = await sendButton.textContent()
    expect(buttonText?.toLowerCase()).toContain('send')
  })

  test('form should have proper structure', async ({ page }) => {
    await loginAndGoToChat(page)
    
    // Form should exist
    const form = page.locator('form')
    await expect(form).toBeVisible({ timeout: 10000 })
    
    // Should contain input and button
    await expect(form.locator('input')).toBeVisible()
    await expect(form.locator('button[type="submit"]')).toBeVisible()
  })
})

test.describe('Chat Page - Performance', () => {
  test('should load chat page within acceptable time', async ({ page }) => {
    // Login first
    await page.goto('/login')
    await page.fill('input[type="email"]', 'admin@local')
    await page.fill('input[type="password"]', 'admin')
    await page.click('button[type="submit"]')
    await expect(page).toHaveURL('/', { timeout: 15000 })
    
    const startTime = Date.now()
    
    await page.goto('/chat')
    await page.waitForLoadState('domcontentloaded')
    
    // Wait for main content to be visible
    await page.waitForSelector('h1', { timeout: 10000 })
    
    const loadTime = Date.now() - startTime
    
    // Page should load within 5 seconds
    expect(loadTime).toBeLessThan(5000)
    
    // Main elements should be visible
    await expect(page.locator('input[type="text"]')).toBeVisible()
  })

  test('should handle multiple message sends without lag', async ({ page }) => {
    // Handle alerts
    page.on('dialog', async dialog => {
      await dialog.accept()
    })
    
    await loginAndGoToChat(page)
    
    const input = page.locator('input[type="text"]')
    const sendButton = page.getByRole('button', { name: /Send/i })
    
    await expect(input).toBeVisible({ timeout: 10000 })
    
    // Send multiple messages
    for (let i = 0; i < 5; i++) {
      await input.fill(`Performance test message ${i + 1}`)
      await sendButton.click()
      await page.waitForTimeout(100)
    }
    
    // Page should still be responsive
    await expect(input).toBeVisible()
    await expect(sendButton).toBeEnabled()
  })
})
