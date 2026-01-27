import { NavLink } from 'react-router-dom'
import { 
  LayoutDashboard, 
  FolderKanban,
  CheckSquare, 
  MessageCircle,
  Settings,
  Bot
} from 'lucide-react'
import { cn } from '@/lib/utils'

const navItems = [
  { to: '/', icon: LayoutDashboard, label: 'Home' },
  { to: '/projects', icon: FolderKanban, label: 'Projects' },
  { to: '/tasks', icon: CheckSquare, label: 'Tasks' },
  { to: '/chat', icon: MessageCircle, label: 'Chat' },
  { to: '/settings', icon: Settings, label: 'Settings' },
]

const MOLTY_URL = 'https://jared-gaming-old.tailbc8769.ts.net:8443/?token=f8f74fe74970a8e5c1750b371af5cc8beaa0cb7c67780b74e883e1a35063193f'

export function MobileNav() {
  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-card border-t z-50">
      <div className="flex justify-around items-center h-16 px-2">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) =>
              cn(
                'flex flex-col items-center justify-center gap-0.5 px-2 py-2 rounded-lg text-[10px] font-medium transition-colors min-w-[50px]',
                isActive
                  ? 'text-primary'
                  : 'text-muted-foreground'
              )
            }
          >
            <item.icon className="h-5 w-5" />
            <span>{item.label}</span>
          </NavLink>
        ))}
        {/* External link to Molty */}
        <a
          href={MOLTY_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="flex flex-col items-center justify-center gap-0.5 px-2 py-2 rounded-lg text-[10px] font-medium transition-colors min-w-[50px] text-muted-foreground"
        >
          <Bot className="h-5 w-5" />
          <span>Molty</span>
        </a>
      </div>
    </nav>
  )
}
