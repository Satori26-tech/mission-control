import { useQuery } from '@tanstack/react-query'
import { 
  Activity as ActivityIcon, 
  Plus, 
  Edit, 
  Trash2, 
  ArrowRight,
  CheckCircle,
  FolderOpen,
  User
} from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { activity as activityApi } from '@/lib/api'
import { formatRelativeTime } from '@/lib/utils'

const actionIcons = {
  created: Plus,
  updated: Edit,
  deleted: Trash2,
  status_changed: ArrowRight,
}

const actionColors = {
  created: 'text-emerald-400 bg-emerald-500/10',
  updated: 'text-blue-400 bg-blue-500/10',
  deleted: 'text-red-400 bg-red-500/10',
  status_changed: 'text-amber-400 bg-amber-500/10',
}

export function Activity() {
  const { data: activities, isLoading } = useQuery({
    queryKey: ['activity'],
    queryFn: () => activityApi.list(100),
    refetchInterval: 5000, // Auto-refresh every 5 seconds
  })
  
  // Group activities by date
  const groupedActivities = activities?.reduce((groups, activity) => {
    const date = new Date(activity.createdAt).toDateString()
    if (!groups[date]) {
      groups[date] = []
    }
    groups[date].push(activity)
    return groups
  }, {} as Record<string, typeof activities>) || {}
  
  const formatAction = (action: string, entityType: string, details?: Record<string, unknown>) => {
    switch (action) {
      case 'created':
        return `Created ${entityType}`
      case 'deleted':
        return `Deleted ${entityType}`
      case 'status_changed':
        return `Changed status from ${details?.oldStatus || '?'} to ${details?.newStatus || '?'}`
      case 'updated':
        return `Updated ${entityType}`
      default:
        return action
    }
  }
  
  return (
    <div className="p-4 md:p-6 space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold">Activity Log</h1>
        <p className="text-muted-foreground">Track all changes and updates</p>
      </div>
      
      {/* Activity Timeline */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <ActivityIcon className="h-5 w-5" />
            Recent Activity
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-4">
              {[1, 2, 3, 4, 5].map(i => (
                <div key={i} className="flex gap-4 animate-pulse">
                  <div className="h-10 w-10 rounded-full bg-muted" />
                  <div className="flex-1 space-y-2">
                    <div className="h-4 bg-muted rounded w-3/4" />
                    <div className="h-3 bg-muted rounded w-1/2" />
                  </div>
                </div>
              ))}
            </div>
          ) : Object.keys(groupedActivities).length > 0 ? (
            <div className="space-y-8">
              {Object.entries(groupedActivities).map(([date, dateActivities]) => (
                <div key={date}>
                  <h3 className="text-sm font-medium text-muted-foreground mb-4">
                    {new Date(date).toLocaleDateString('en-US', {
                      weekday: 'long',
                      month: 'long',
                      day: 'numeric',
                    })}
                  </h3>
                  
                  <div className="space-y-4">
                    {dateActivities?.map(activity => {
                      const ActionIcon = actionIcons[activity.action as keyof typeof actionIcons] || Edit
                      const colorClass = actionColors[activity.action as keyof typeof actionColors] || actionColors.updated
                      
                      return (
                        <div key={activity.id} className="flex gap-4">
                          <div className={`h-10 w-10 rounded-full flex items-center justify-center shrink-0 ${colorClass}`}>
                            <ActionIcon className="h-5 w-5" />
                          </div>
                          
                          <div className="flex-1 min-w-0">
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <p className="font-medium">
                                  {formatAction(activity.action, activity.entityType, activity.details as Record<string, unknown>)}
                                </p>
                                {activity.details && typeof activity.details === 'object' && 'title' in activity.details && (
                                  <p className="text-sm text-muted-foreground truncate">
                                    "{String(activity.details.title)}"
                                  </p>
                                )}
                              </div>
                              <span className="text-xs text-muted-foreground shrink-0">
                                {formatRelativeTime(activity.createdAt)}
                              </span>
                            </div>
                            
                            <div className="flex items-center gap-2 mt-2">
                              <Badge variant="outline" className="text-xs">
                                {activity.entityType === 'task' ? (
                                  <CheckCircle className="h-3 w-3 mr-1" />
                                ) : (
                                  <FolderOpen className="h-3 w-3 mr-1" />
                                )}
                                {activity.entityType}
                              </Badge>
                              
                              <Badge variant="secondary" className="text-xs">
                                <User className="h-3 w-3 mr-1" />
                                {activity.actor}
                              </Badge>
                            </div>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-12">
              <ActivityIcon className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <p className="text-muted-foreground">No activity yet</p>
              <p className="text-sm text-muted-foreground">
                Activities will appear here as you create and update tasks
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
