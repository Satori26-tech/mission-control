import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { knowledge, projects } from '@/lib/api'
import type { KnowledgeBaseEntry, Project } from '@/types'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { toast } from 'sonner'
import { Plus, Search, Book, Edit, Trash2, FolderOpen } from 'lucide-react'
import ReactMarkdown from 'react-markdown'

export function Knowledge() {
  const [search, setSearch] = useState('')
  const [selectedProject, setSelectedProject] = useState<string>('all')
  const [selectedCategory, setSelectedCategory] = useState<string>('all')
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [editingEntry, setEditingEntry] = useState<KnowledgeBaseEntry | null>(null)
  const [viewingEntry, setViewingEntry] = useState<KnowledgeBaseEntry | null>(null)
  const [formData, setFormData] = useState({
    title: '',
    content: '',
    category: 'general',
    projectId: '',
    tags: '',
  })
  const queryClient = useQueryClient()

  const { data: entries = [], isLoading } = useQuery({
    queryKey: ['knowledge', selectedProject, selectedCategory, search],
    queryFn: () => knowledge.list({
      projectId: selectedProject === 'all' ? undefined : selectedProject === 'global' ? 'global' : selectedProject,
      category: selectedCategory === 'all' ? undefined : selectedCategory,
      search: search || undefined,
    }),
  })

  const { data: projectList = [] } = useQuery({
    queryKey: ['projects'],
    queryFn: projects.list,
  })

  const { data: categoryOptions = [] } = useQuery({
    queryKey: ['knowledge', 'categories'],
    queryFn: knowledge.getCategoryOptions,
  })

  const createMutation = useMutation({
    mutationFn: (data: typeof formData) => knowledge.create({
      title: data.title,
      content: data.content,
      category: data.category,
      projectId: data.projectId || undefined,
      tags: data.tags ? data.tags.split(',').map(t => t.trim()) : undefined,
    }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['knowledge'] })
      setIsDialogOpen(false)
      resetForm()
      toast.success('Knowledge entry created')
    },
    onError: (error: Error) => {
      toast.error(error.message)
    },
  })

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: typeof formData }) => knowledge.update(id, {
      title: data.title,
      content: data.content,
      category: data.category,
      projectId: data.projectId || null,
      tags: data.tags ? data.tags.split(',').map(t => t.trim()) : undefined,
    }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['knowledge'] })
      setIsDialogOpen(false)
      setEditingEntry(null)
      resetForm()
      toast.success('Knowledge entry updated')
    },
    onError: (error: Error) => {
      toast.error(error.message)
    },
  })

  const deleteMutation = useMutation({
    mutationFn: knowledge.delete,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['knowledge'] })
      setViewingEntry(null)
      toast.success('Knowledge entry deleted')
    },
    onError: (error: Error) => {
      toast.error(error.message)
    },
  })

  const resetForm = () => {
    setFormData({
      title: '',
      content: '',
      category: 'general',
      projectId: '',
      tags: '',
    })
  }

  const openCreateDialog = () => {
    resetForm()
    setEditingEntry(null)
    setIsDialogOpen(true)
  }

  const openEditDialog = (entry: KnowledgeBaseEntry) => {
    setFormData({
      title: entry.title,
      content: entry.content,
      category: entry.category || 'general',
      projectId: entry.projectId || '',
      tags: entry.tags ? (typeof entry.tags === 'string' ? JSON.parse(entry.tags) : entry.tags).join(', ') : '',
    })
    setEditingEntry(entry)
    setViewingEntry(null)
    setIsDialogOpen(true)
  }

  const handleSubmit = () => {
    if (!formData.title.trim() || !formData.content.trim()) {
      toast.error('Title and content are required')
      return
    }
    if (editingEntry) {
      updateMutation.mutate({ id: editingEntry.id, data: formData })
    } else {
      createMutation.mutate(formData)
    }
  }

  const getCategoryColor = (category?: string) => {
    const colors: Record<string, string> = {
      architecture: 'bg-blue-500',
      decisions: 'bg-purple-500',
      'how-to': 'bg-green-500',
      reference: 'bg-yellow-500',
      troubleshooting: 'bg-red-500',
      'best-practices': 'bg-cyan-500',
      general: 'bg-gray-500',
    }
    return colors[category || 'general'] || 'bg-gray-500'
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Book className="h-6 w-6" />
            Knowledge Base
          </h1>
          <p className="text-muted-foreground">
            Accumulated project wisdom and documentation
          </p>
        </div>
        <Button onClick={openCreateDialog}>
          <Plus className="h-4 w-4 mr-2" />
          Add Entry
        </Button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-4">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search knowledge base..."
            className="pl-9"
          />
        </div>
        <Select value={selectedProject} onValueChange={setSelectedProject}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="All Projects" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Projects</SelectItem>
            <SelectItem value="global">Global (No Project)</SelectItem>
            {projectList.map((p) => (
              <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={selectedCategory} onValueChange={setSelectedCategory}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="All Categories" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Categories</SelectItem>
            {categoryOptions.map((cat) => (
              <SelectItem key={cat.value} value={cat.value}>{cat.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Entries Grid */}
      {isLoading ? (
        <div className="text-center py-8 text-muted-foreground">Loading...</div>
      ) : entries.length === 0 ? (
        <Card className="text-center py-12">
          <CardContent>
            <Book className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
            <h3 className="font-medium mb-2">No knowledge entries yet</h3>
            <p className="text-muted-foreground mb-4">
              Start documenting your project knowledge, decisions, and how-tos.
            </p>
            <Button onClick={openCreateDialog}>
              <Plus className="h-4 w-4 mr-2" />
              Add First Entry
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {entries.map((entry) => (
            <Card 
              key={entry.id} 
              className="cursor-pointer hover:shadow-md transition-shadow"
              onClick={() => setViewingEntry(entry)}
            >
              <CardHeader className="pb-2">
                <div className="flex items-start justify-between">
                  <Badge variant="secondary" className={`${getCategoryColor(entry.category)} text-white`}>
                    {entry.category || 'general'}
                  </Badge>
                  {entry.project && (
                    <Badge variant="outline" className="flex items-center gap-1">
                      <FolderOpen className="h-3 w-3" />
                      {entry.project.name}
                    </Badge>
                  )}
                </div>
                <CardTitle className="text-lg mt-2">{entry.title}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground line-clamp-3">
                  {entry.content.replace(/[#*`]/g, '').substring(0, 150)}...
                </p>
                <p className="text-xs text-muted-foreground mt-2">
                  Updated {new Date(entry.updatedAt).toLocaleDateString()}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* View Entry Dialog */}
      <Dialog open={!!viewingEntry} onOpenChange={() => setViewingEntry(null)}>
        <DialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto">
          {viewingEntry && (
            <>
              <DialogHeader>
                <div className="flex items-center gap-2 mb-2">
                  <Badge variant="secondary" className={`${getCategoryColor(viewingEntry.category)} text-white`}>
                    {viewingEntry.category || 'general'}
                  </Badge>
                  {viewingEntry.project && (
                    <Badge variant="outline">{viewingEntry.project.name}</Badge>
                  )}
                </div>
                <DialogTitle>{viewingEntry.title}</DialogTitle>
                <DialogDescription>
                  Last updated {new Date(viewingEntry.updatedAt).toLocaleString()}
                </DialogDescription>
              </DialogHeader>
              <div className="prose prose-sm dark:prose-invert max-w-none">
                <ReactMarkdown>{viewingEntry.content}</ReactMarkdown>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => openEditDialog(viewingEntry)}>
                  <Edit className="h-4 w-4 mr-2" />
                  Edit
                </Button>
                <Button 
                  variant="destructive" 
                  onClick={() => {
                    if (confirm('Delete this knowledge entry?')) {
                      deleteMutation.mutate(viewingEntry.id)
                    }
                  }}
                >
                  <Trash2 className="h-4 w-4 mr-2" />
                  Delete
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Create/Edit Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editingEntry ? 'Edit Entry' : 'New Knowledge Entry'}</DialogTitle>
            <DialogDescription>
              Document important information, decisions, or how-tos.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium">Title</label>
              <Input
                value={formData.title}
                onChange={(e) => setFormData(f => ({ ...f, title: e.target.value }))}
                placeholder="Entry title..."
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium">Category</label>
                <Select 
                  value={formData.category} 
                  onValueChange={(v) => setFormData(f => ({ ...f, category: v }))}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {categoryOptions.map((cat) => (
                      <SelectItem key={cat.value} value={cat.value}>
                        {cat.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-sm font-medium">Project (optional)</label>
                <Select 
                  value={formData.projectId || 'none'} 
                  onValueChange={(v) => setFormData(f => ({ ...f, projectId: v === 'none' ? '' : v }))}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="No project" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No project (Global)</SelectItem>
                    {projectList.map((p) => (
                      <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <label className="text-sm font-medium">Content (Markdown)</label>
              <Textarea
                value={formData.content}
                onChange={(e) => setFormData(f => ({ ...f, content: e.target.value }))}
                placeholder="Write your knowledge entry in Markdown..."
                className="min-h-[200px] font-mono text-sm"
              />
            </div>
            <div>
              <label className="text-sm font-medium">Tags (comma-separated)</label>
              <Input
                value={formData.tags}
                onChange={(e) => setFormData(f => ({ ...f, tags: e.target.value }))}
                placeholder="react, hooks, state-management"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSubmit}>
              {editingEntry ? 'Save Changes' : 'Create Entry'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
