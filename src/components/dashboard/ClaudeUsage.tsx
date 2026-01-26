import { useQuery } from '@tanstack/react-query'
import { Cpu, AlertTriangle, CheckCircle, Clock, Zap } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import { Badge } from '@/components/ui/badge'
import { formatRelativeTime } from '@/lib/utils'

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

async function fetchClaudeUsage(): Promise<ClaudeUsageData> {
  const response = await fetch('/api/claude/usage')
  if (!response.ok) throw new Error('Failed to fetch Claude usage')
  return response.json()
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

  const inputPercent = (data.daily.inputTokens / data.daily.inputLimit) * 100
  const outputPercent = (data.daily.outputTokens / data.daily.outputLimit) * 100
  const maxPercent = Math.max(inputPercent, outputPercent)

  const getStatusColor = () => {
    if (data.status === 'limit_reached') return 'text-red-500'
    if (data.status === 'warning' || maxPercent > 80) return 'text-yellow-500'
    return 'text-green-500'
  }

  const getStatusIcon = () => {
    if (data.status === 'limit_reached') return <AlertTriangle className="h-4 w-4" />
    if (data.status === 'warning' || maxPercent > 80) return <Clock className="h-4 w-4" />
    return <CheckCircle className="h-4 w-4" />
  }

  const formatTokens = (tokens: number) => {
    if (tokens >= 1_000_000) return `${(tokens / 1_000_000).toFixed(1)}M`
    if (tokens >= 1_000) return `${(tokens / 1_000).toFixed(1)}K`
    return tokens.toString()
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

        {/* Daily Input Tokens */}
        <div className="space-y-1">
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Input Tokens</span>
            <span className="font-mono">
              {formatTokens(data.daily.inputTokens)} / {formatTokens(data.daily.inputLimit)}
            </span>
          </div>
          <Progress 
            value={inputPercent} 
            className="h-2"
            indicatorClassName={inputPercent > 80 ? 'bg-yellow-500' : inputPercent > 95 ? 'bg-red-500' : undefined}
          />
        </div>

        {/* Daily Output Tokens */}
        <div className="space-y-1">
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Output Tokens</span>
            <span className="font-mono">
              {formatTokens(data.daily.outputTokens)} / {formatTokens(data.daily.outputLimit)}
            </span>
          </div>
          <Progress 
            value={outputPercent} 
            className="h-2"
            indicatorClassName={outputPercent > 80 ? 'bg-yellow-500' : outputPercent > 95 ? 'bg-red-500' : undefined}
          />
        </div>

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
          {data.session.cost !== null && (
            <div className="flex justify-between">
              <span>Est. Cost:</span>
              <span className="font-mono">${data.session.cost.toFixed(4)}</span>
            </div>
          )}
        </div>

        {/* Reset Time */}
        <div className="text-xs text-muted-foreground flex items-center gap-1">
          <Clock className="h-3 w-3" />
          Resets {formatRelativeTime(data.daily.resetAt)}
        </div>

        {/* Warning Message */}
        {data.status === 'limit_reached' && (
          <div className="text-sm text-red-500 font-medium flex items-center gap-2 pt-2 border-t">
            <AlertTriangle className="h-4 w-4" />
            Daily limit reached!
          </div>
        )}
        {data.status === 'warning' && (
          <div className="text-sm text-yellow-500 font-medium flex items-center gap-2 pt-2 border-t">
            <AlertTriangle className="h-4 w-4" />
            Approaching daily limit
          </div>
        )}
      </CardContent>
    </Card>
  )
}
