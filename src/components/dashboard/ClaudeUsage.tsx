import { useQuery } from '@tanstack/react-query'
import { Cpu, AlertTriangle, CheckCircle, Clock, Zap } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import { Badge } from '@/components/ui/badge'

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
  usageWindows?: UsageWindow[]
  usedPercent?: number
}

async function fetchClaudeUsage(): Promise<ClaudeUsageData> {
  const response = await fetch('/api/claude/usage')
  if (!response.ok) throw new Error('Failed to fetch Claude usage')
  return response.json()
}

function formatResetTime(timestamp?: number): string {
  if (!timestamp) return 'Unknown'
  
  const date = new Date(timestamp)
  const now = new Date()
  const diffMs = timestamp - now.getTime()
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60))
  const diffDays = Math.floor(diffHours / 24)
  
  // Format like Claude Code does
  const timeStr = date.toLocaleTimeString('en-US', { 
    hour: 'numeric', 
    minute: undefined,
    hour12: true 
  }).toLowerCase()
  
  if (diffDays === 0) {
    // Today - just show time
    return `${timeStr}`
  } else if (diffDays === 1) {
    return `Tomorrow ${timeStr}`
  } else if (diffDays < 7) {
    const dayName = date.toLocaleDateString('en-US', { weekday: 'short' })
    return `${dayName} ${timeStr}`
  } else {
    const monthDay = date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
    return `${monthDay}, ${timeStr}`
  }
}

function getWindowDisplayName(label: string): string {
  switch (label) {
    case '5h': return 'Current session'
    case 'Week': return 'Current week (all models)'
    case 'Sonnet': return 'Current week (Sonnet only)'
    default: return label
  }
}

export function ClaudeUsage() {
  const { data, isLoading, error } = useQuery({
    queryKey: ['claude-usage'],
    queryFn: fetchClaudeUsage,
    refetchInterval: 30000, // Refresh every 30 seconds
    retry: 1,
  })

  if (isLoading) {
    return (
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-lg flex items-center gap-2">
            <Cpu className="h-5 w-5" />
            Claude Usage
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="animate-pulse space-y-3">
            <div className="h-4 bg-muted rounded w-1/2"></div>
            <div className="h-2 bg-muted rounded w-full"></div>
            <div className="h-4 bg-muted rounded w-3/4"></div>
          </div>
        </CardContent>
      </Card>
    )
  }

  if (error || !data) {
    return (
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-lg flex items-center gap-2">
            <Cpu className="h-5 w-5" />
            Claude Usage
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-2 text-muted-foreground">
            <AlertTriangle className="h-4 w-4" />
            <span className="text-sm">Unable to fetch usage data</span>
          </div>
        </CardContent>
      </Card>
    )
  }

  // Find max usage percentage for status
  const maxPercent = data.usageWindows?.reduce((max, w) => Math.max(max, w.usedPercent), 0) || 0

  const getStatusColor = () => {
    if (data.status === 'limit_reached' || maxPercent >= 100) return 'text-red-500'
    if (data.status === 'warning' || maxPercent >= 80) return 'text-yellow-500'
    return 'text-green-500'
  }

  const getStatusIcon = () => {
    if (data.status === 'limit_reached' || maxPercent >= 100) return <AlertTriangle className="h-4 w-4" />
    if (data.status === 'warning' || maxPercent >= 80) return <Clock className="h-4 w-4" />
    return <CheckCircle className="h-4 w-4" />
  }

  const getProgressColor = (percent: number) => {
    if (percent >= 90) return 'bg-red-500'
    if (percent >= 75) return 'bg-yellow-500'
    return undefined // default color
  }

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-lg flex items-center gap-2">
          <Cpu className="h-5 w-5" />
          Claude Usage
          <span className={`ml-auto ${getStatusColor()}`}>
            {getStatusIcon()}
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Model Badge */}
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="text-xs">
            <Zap className="h-3 w-3 mr-1" />
            {data.model}
          </Badge>
        </div>

        {/* Usage Windows - like Claude Code /status */}
        {data.usageWindows && data.usageWindows.length > 0 ? (
          <div className="space-y-4">
            {data.usageWindows.map((window, index) => (
              <div key={index} className="space-y-1">
                <div className="flex justify-between text-sm">
                  <span className="font-medium">{getWindowDisplayName(window.label)}</span>
                  <span className="text-muted-foreground">{window.usedPercent}% used</span>
                </div>
                <Progress 
                  value={window.usedPercent} 
                  className="h-2"
                  indicatorClassName={getProgressColor(window.usedPercent)}
                />
                {window.resetAt && (
                  <div className="text-xs text-muted-foreground flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    Resets {formatResetTime(window.resetAt)}
                  </div>
                )}
              </div>
            ))}
          </div>
        ) : (
          /* Fallback to old token-based display */
          <div className="space-y-3">
            <div className="space-y-1">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Input Tokens</span>
                <span className="font-mono">
                  {formatTokens(data.daily.inputTokens)} / {formatTokens(data.daily.inputLimit)}
                </span>
              </div>
              <Progress 
                value={(data.daily.inputTokens / data.daily.inputLimit) * 100} 
                className="h-2"
              />
            </div>
            <div className="space-y-1">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Output Tokens</span>
                <span className="font-mono">
                  {formatTokens(data.daily.outputTokens)} / {formatTokens(data.daily.outputLimit)}
                </span>
              </div>
              <Progress 
                value={(data.daily.outputTokens / data.daily.outputLimit) * 100} 
                className="h-2"
              />
            </div>
          </div>
        )}

        {/* Session Stats */}
        <div className="pt-2 border-t text-xs text-muted-foreground space-y-1">
          <div className="flex justify-between">
            <span>Session Input:</span>
            <span className="font-mono">{formatTokens(data.session.inputTokens)}</span>
          </div>
          <div className="flex justify-between">
            <span>Session Output:</span>
            <span className="font-mono">{formatTokens(data.session.outputTokens)}</span>
          </div>
        </div>

        {/* Warning Message */}
        {(data.status === 'limit_reached' || maxPercent >= 100) && (
          <div className="text-sm text-red-500 font-medium flex items-center gap-2 pt-2 border-t">
            <AlertTriangle className="h-4 w-4" />
            Limit reached!
          </div>
        )}
        {data.status === 'warning' && maxPercent < 100 && (
          <div className="text-sm text-yellow-500 font-medium flex items-center gap-2 pt-2 border-t">
            <AlertTriangle className="h-4 w-4" />
            Approaching limit
          </div>
        )}
      </CardContent>
    </Card>
  )
}

function formatTokens(tokens: number): string {
  if (tokens >= 1_000_000) return `${(tokens / 1_000_000).toFixed(1)}M`
  if (tokens >= 1_000) return `${(tokens / 1_000).toFixed(1)}K`
  return tokens.toString()
}
