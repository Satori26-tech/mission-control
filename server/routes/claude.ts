import { Router, Response } from 'express'
import { exec } from 'child_process'
import { promisify } from 'util'
import { AuthRequest, optionalAuth } from '../middleware/auth.js'

const execAsync = promisify(exec)
const router = Router()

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
}

// Parse the clawdbot status output to extract usage info
function parseClawdbotStatus(output: string): Partial<ClaudeUsageData> {
  const result: Partial<ClaudeUsageData> = {
    daily: {
      inputTokens: 0,
      outputTokens: 0,
      inputLimit: 0,
      outputLimit: 0,
      resetAt: '',
    },
    session: {
      inputTokens: 0,
      outputTokens: 0,
      cost: null,
    },
    model: 'unknown',
    status: 'ok',
    lastUpdated: new Date().toISOString(),
  }

  // Parse model
  const modelMatch = output.match(/Model:\s*(\S+)/i)
  if (modelMatch) {
    result.model = modelMatch[1]
  }

  // Parse token usage - look for patterns like "Input: 1.2M/5M" or "Output: 500K/1M"
  const inputMatch = output.match(/Input[^:]*:\s*([\d.]+[KMB]?)\s*\/\s*([\d.]+[KMB]?)/i)
  if (inputMatch) {
    result.daily!.inputTokens = parseTokenCount(inputMatch[1])
    result.daily!.inputLimit = parseTokenCount(inputMatch[2])
  }

  const outputMatch = output.match(/Output[^:]*:\s*([\d.]+[KMB]?)\s*\/\s*([\d.]+[KMB]?)/i)
  if (outputMatch) {
    result.daily!.outputTokens = parseTokenCount(outputMatch[1])
    result.daily!.outputLimit = parseTokenCount(outputMatch[2])
  }

  // Parse session tokens
  const sessionInputMatch = output.match(/Session\s+Input[^:]*:\s*([\d.]+[KMB]?)/i)
  if (sessionInputMatch) {
    result.session!.inputTokens = parseTokenCount(sessionInputMatch[1])
  }

  const sessionOutputMatch = output.match(/Session\s+Output[^:]*:\s*([\d.]+[KMB]?)/i)
  if (sessionOutputMatch) {
    result.session!.outputTokens = parseTokenCount(sessionOutputMatch[1])
  }

  // Parse cost
  const costMatch = output.match(/Cost[^:]*:\s*\$?([\d.]+)/i)
  if (costMatch) {
    result.session!.cost = parseFloat(costMatch[1])
  }

  // Parse reset time
  const resetMatch = output.match(/Reset[^:]*:\s*(.+)/i)
  if (resetMatch) {
    result.daily!.resetAt = resetMatch[1].trim()
  }

  // Determine status based on usage percentage
  const inputPercent = result.daily!.inputLimit > 0 
    ? (result.daily!.inputTokens / result.daily!.inputLimit) * 100 
    : 0
  const outputPercent = result.daily!.outputLimit > 0 
    ? (result.daily!.outputTokens / result.daily!.outputLimit) * 100 
    : 0
  const maxPercent = Math.max(inputPercent, outputPercent)

  if (maxPercent >= 100) {
    result.status = 'limit_reached'
  } else if (maxPercent >= 80) {
    result.status = 'warning'
  } else {
    result.status = 'ok'
  }

  return result
}

// Parse token counts like "1.2M", "500K", "1000"
function parseTokenCount(str: string): number {
  const num = parseFloat(str.replace(/[KMB]/gi, ''))
  if (str.toUpperCase().includes('B')) return num * 1_000_000_000
  if (str.toUpperCase().includes('M')) return num * 1_000_000
  if (str.toUpperCase().includes('K')) return num * 1_000
  return num
}

// Get Claude usage by running clawdbot status
router.get('/usage', optionalAuth, async (req: AuthRequest, res: Response) => {
  try {
    // Try to get status from clawdbot CLI
    const { stdout, stderr } = await execAsync('clawdbot status --json 2>/dev/null || clawdbot status 2>/dev/null', {
      timeout: 10000,
      env: { ...process.env, PATH: process.env.PATH + ':/usr/local/bin:/home/jared/.nvm/versions/node/v22.22.0/bin' }
    }).catch(() => ({ stdout: '', stderr: '' }))

    let usageData: ClaudeUsageData

    // Try to parse as JSON first
    try {
      const jsonData = JSON.parse(stdout)
      usageData = {
        daily: {
          inputTokens: jsonData.usage?.daily?.input || 0,
          outputTokens: jsonData.usage?.daily?.output || 0,
          inputLimit: jsonData.usage?.limits?.input || 5000000,
          outputLimit: jsonData.usage?.limits?.output || 1000000,
          resetAt: jsonData.usage?.resetAt || new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
        },
        session: {
          inputTokens: jsonData.usage?.session?.input || 0,
          outputTokens: jsonData.usage?.session?.output || 0,
          cost: jsonData.usage?.cost || null,
        },
        model: jsonData.model || 'claude-opus-4-5-20251101',
        status: 'ok',
        lastUpdated: new Date().toISOString(),
      }

      // Determine status
      const inputPercent = usageData.daily.inputLimit > 0 
        ? (usageData.daily.inputTokens / usageData.daily.inputLimit) * 100 
        : 0
      const outputPercent = usageData.daily.outputLimit > 0 
        ? (usageData.daily.outputTokens / usageData.daily.outputLimit) * 100 
        : 0
      const maxPercent = Math.max(inputPercent, outputPercent)

      if (maxPercent >= 100) usageData.status = 'limit_reached'
      else if (maxPercent >= 80) usageData.status = 'warning'

    } catch {
      // Fall back to parsing text output
      const parsed = parseClawdbotStatus(stdout)
      usageData = {
        daily: parsed.daily || {
          inputTokens: 0,
          outputTokens: 0,
          inputLimit: 5000000,
          outputLimit: 1000000,
          resetAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
        },
        session: parsed.session || {
          inputTokens: 0,
          outputTokens: 0,
          cost: null,
        },
        model: parsed.model || 'claude-opus-4-5-20251101',
        status: parsed.status || 'ok',
        lastUpdated: new Date().toISOString(),
      }
    }

    res.json(usageData)
  } catch (error) {
    console.error('Get Claude usage error:', error)
    // Return mock data if clawdbot isn't available
    res.json({
      daily: {
        inputTokens: 0,
        outputTokens: 0,
        inputLimit: 5000000,
        outputLimit: 1000000,
        resetAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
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
