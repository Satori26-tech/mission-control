import { useQuery } from '@tanstack/react-query'
import { Bot, Activity, Clock, AlertCircle } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { agent } from '@/lib/api'
import { formatRelativeTime } from '@/lib/utils'

const statusConfig = {
  idle: { label: 'Idle', color: 'bg-zinc-500', icon: Clock },
  working: { label: 'Working', color: 'bg-emerald-500', icon: Activity },
  waiting: { label: 'Waiting', color: 'bg-amber-500', icon: Clock },
  offline: { label: 'Offline', color: 'bg-red-500', icon: AlertCircle },
}

export function AgentStatus() {
  const { data: status, isLoading } = useQuery({
    queryKey: ['agent-status'],
    queryFn: agent.getStatus,
    refetchInterval: 5000, // Refetch every 5 seconds for real-time feel
  })
  
  if (isLoading) {
    return (
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-lg flex items-center gap-2">
            <Bot className="h-5 w-5" />
            Agent Status
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="animate-pulse space-y-2">
            <div className="h-4 bg-muted rounded w-1/2"></div>
            <div className="h-4 bg-muted rounded w-3/4"></div>
          </div>
        </CardContent>
      </Card>
    )
  }
  
  const config = statusConfig[status?.status || 'offline']
  const StatusIcon = config.icon
  
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-lg flex items-center gap-2">
          <Bot className="h-5 w-5" />
          Agent Status
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex items-center gap-2">
          <div className={`h-3 w-3 rounded-full ${config.color} animate-pulse`} />
          <span className="font-medium">{config.label}</span>
          <StatusIcon className="h-4 w-4 text-muted-foreground ml-auto" />
        </div>
        
        {status?.statusMessage && (
          <p className="text-sm text-muted-foreground">
            {status.statusMessage}
          </p>
        )}
        
        {status?.currentTask && (
          <div className="pt-2 border-t">
            <p className="text-xs text-muted-foreground mb-1">Currently working on:</p>
            <Badge variant="secondary" className="font-normal">
              {status.currentTask.title}
            </Badge>
          </div>
        )}
        
        {status?.updatedAt && (
          <p className="text-xs text-muted-foreground">
            Updated {formatRelativeTime(status.updatedAt)}
          </p>
        )}
      </CardContent>
    </Card>
  )
}
