import { Router, Response } from 'express'
import { exec } from 'child_process'
import { promisify } from 'util'
import { AuthRequest, optionalAuth } from '../middleware/auth.js'

const execAsync = promisify(exec)
const router = Router()

interface UsageWindow {
  label: string
  usedPercent: number
  resetAt?: number
}

interface ClaudeUsageData {
  daily: {
    inputTokens: number
    outputTokens: number
    inputLimit: number
    outputLimit: number
    resetAt: string
  }
  session: {
    inputTokens: number
    outputTokens: number
    cost: number | null
  }
  model: string
  status: 'ok' | 'warning' | 'limit_reached'
  lastUpdated: string
  // New fields for percentage-based display
  usageWindows?: UsageWindow[]
  usedPercent?: number
}

// Get Claude usage by running clawdbot status
router.get('/usage', optionalAuth, async (req: AuthRequest, res: Response) => {
  try {
    // Get status with usage info in JSON format
    const { stdout } = await execAsync('clawdbot status --usage --json 2>/dev/null', {
      timeout: 15000,
      env: { ...process.env, PATH: `${process.env.PATH}:/usr/local/bin:/home/jared/.nvm/versions/node/v22.22.0/bin` }
    }).catch(() => ({ stdout: '' }))

    let usageData: ClaudeUsageData

    try {
      const jsonData = JSON.parse(stdout)
      
      // Get the primary session info
      const session = jsonData.sessions?.recent?.[0] || {}
      const model = session.model || jsonData.sessions?.defaults?.model || 'claude-opus-4-5-20251101'
      
      // Get usage windows from provider data
      const anthropicUsage = jsonData.usage?.providers?.find((p: { provider: string }) => p.provider === 'anthropic')
      const usageWindows: UsageWindow[] = anthropicUsage?.windows || []
      
      // Find the primary time window (usually "5h" for hourly limit)
      const primaryWindow = usageWindows.find(w => w.label === '5h') || usageWindows[0]
      const usedPercent = primaryWindow?.usedPercent || 0
      
      // Calculate reset time
      let resetAt = ''
      if (primaryWindow?.resetAt) {
        resetAt = new Date(primaryWindow.resetAt).toISOString()
      } else {
        resetAt = new Date(Date.now() + 5 * 60 * 60 * 1000).toISOString()
      }

      // Convert percentage to token estimates (assuming 5M input / 1M output limits for Claude)
      const inputLimit = 5000000
      const outputLimit = 1000000
      const inputTokens = Math.round((usedPercent / 100) * inputLimit)
      const outputTokens = Math.round((usedPercent / 100) * outputLimit)

      usageData = {
        daily: {
          inputTokens,
          outputTokens,
          inputLimit,
          outputLimit,
          resetAt,
        },
        session: {
          inputTokens: session.inputTokens || 0,
          outputTokens: session.outputTokens || 0,
          cost: null,
        },
        model,
        status: usedPercent >= 100 ? 'limit_reached' : usedPercent >= 80 ? 'warning' : 'ok',
        lastUpdated: new Date().toISOString(),
        usageWindows,
        usedPercent,
      }

    } catch {
      // If JSON parsing fails, return default data
      usageData = {
        daily: {
          inputTokens: 0,
          outputTokens: 0,
          inputLimit: 5000000,
          outputLimit: 1000000,
          resetAt: new Date(Date.now() + 5 * 60 * 60 * 1000).toISOString(),
        },
        session: {
          inputTokens: 0,
          outputTokens: 0,
          cost: null,
        },
        model: 'claude-opus-4-5-20251101',
        status: 'ok',
        lastUpdated: new Date().toISOString(),
      }
    }

    res.json(usageData)
  } catch (error) {
    console.error('Get Claude usage error:', error)
    // Return default data if clawdbot isn't available
    res.json({
      daily: {
        inputTokens: 0,
        outputTokens: 0,
        inputLimit: 5000000,
        outputLimit: 1000000,
        resetAt: new Date(Date.now() + 5 * 60 * 60 * 1000).toISOString(),
      },
      session: {
        inputTokens: 0,
        outputTokens: 0,
        cost: null,
      },
      model: 'claude-opus-4-5-20251101',
      status: 'ok',
      lastUpdated: new Date().toISOString(),
    })
  }
})

export default router
