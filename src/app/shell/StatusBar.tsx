import { useTranslation } from 'react-i18next'
import { PluginSlot } from '@/core/plugin-runtime'
import { usePlatform } from '@/shared/hooks/use-platform'
import { formatShortcut } from '@/shared/lib/platform-strings'

export function StatusBar() {
  const { t, i18n } = useTranslation()
  const platform = usePlatform()

  const handleToggleLanguage = () => {
    const nextLng = i18n.language.startsWith('zh') ? 'en' : 'zh'
    void i18n.changeLanguage(nextLng)
  }

  return (
    <footer className="flex h-[26px] shrink-0 items-center justify-between border-t border-border/60 bg-shell px-3 text-[11px] text-muted-foreground select-none">
      <div className="flex items-center gap-2.5">
        <PluginSlot name="statusbar-left" />
      </div>
      <div className="flex items-center gap-2.5">
        <PluginSlot name="statusbar-right" />
        <button
          type="button"
          onClick={handleToggleLanguage}
          title={t('statusbar.switchLanguage')}
          aria-label={t('statusbar.switchLanguage')}
          className="rounded px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground transition-colors hover:bg-foreground/6 hover:text-foreground"
        >
          {i18n.language.startsWith('zh') ? '中文' : 'EN'}
        </button>
        <span className="hidden text-muted-foreground/80 sm:inline">
          {formatShortcut(platform, 'K')} {t('statusbar.commandsHint')} ·{' '}
          {formatShortcut(platform, 'J')} {t('statusbar.bottomPanelHint')}
        </span>
      </div>
    </footer>
  )
}
