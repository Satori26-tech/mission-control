import { Bot } from 'lucide-react'

interface HeaderProps {
  title?: string
}

export function Header({ title }: HeaderProps) {
  return (
    <header className="md:hidden sticky top-0 z-40 bg-background border-b">
      <div className="flex items-center h-14 px-4">
        <div className="flex items-center gap-2">
          <Bot className="h-6 w-6 text-primary" />
          <span className="font-semibold">{title || 'Mission Control'}</span>
        </div>
      </div>
    </header>
  )
}
