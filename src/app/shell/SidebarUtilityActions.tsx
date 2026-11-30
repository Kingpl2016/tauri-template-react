import { Moon, Settings, Sun } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { executeCommand, useCommandContext } from '@/core/commands'
import { useTheme } from '@/core/hooks/use-theme'
import { cn } from '@/shared/lib/utils'

interface SidebarUtilityActionsProps {
  orientation?: 'vertical' | 'horizontal'
  className?: string
}

/**
 * Shared Theme Toggle + Settings actions for ActivityRail, CompactNavRail, and Tree Sidebar footer.
 */
export function SidebarUtilityActions({
  orientation = 'vertical',
  className,
}: SidebarUtilityActionsProps) {
  const { t } = useTranslation()
  const { theme, setTheme } = useTheme()
  const commandContext = useCommandContext()

  const handleToggleTheme = () => {
    const isDark =
      theme === 'dark' ||
      (theme === 'system' &&
        document.documentElement.classList.contains('dark'))
    setTheme(isDark ? 'light' : 'dark')
  }

  const handleOpenPreferences = async () => {
    const result = await executeCommand('open-preferences', commandContext)
    if (!result.success && result.error) {
      commandContext.showToast(result.error, 'error')
    }
  }

  return (
    <div
      className={cn(
        'flex items-center gap-1.5',
        orientation === 'horizontal' ? 'flex-row' : 'flex-col',
        className
      )}
    >
      <button
        type="button"
        onClick={handleToggleTheme}
        title={t('rail.toggleTheme')}
        aria-label={t('rail.toggleTheme')}
        className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-foreground/6 hover:text-foreground"
      >
        <Sun className="hidden h-4 w-4 dark:block" />
        <Moon className="block h-4 w-4 dark:hidden" />
      </button>

      <button
        type="button"
        onClick={handleOpenPreferences}
        title={t('titlebar.settings')}
        aria-label={t('titlebar.settings')}
        className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-foreground/6 hover:text-foreground"
      >
        <Settings className="h-4 w-4" />
      </button>
    </div>
  )
}
