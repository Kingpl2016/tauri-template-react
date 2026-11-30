import { useState } from 'react'
import {
  Brain,
  Check,
  ChevronDown,
  Eye,
  Search,
  Star,
  Wrench,
} from 'lucide-react'
import { usePluginTranslation } from '@app/plugin'
import { Input } from '@/components/ui/input'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { cn } from '@/shared/lib/utils'
import type { AiConfigFile, AiModelRef, ResolvedModelTarget } from '../../types'
import {
  formatContextWindow,
  listEnabledModels,
  resolveModelTarget,
} from '../../services/model-catalog'

type CapFilter = 'all' | 'reasoning' | 'vision' | 'tools'

interface ModelSelectorPopoverProps {
  config: AiConfigFile
  value?: AiModelRef
  onChange: (ref: AiModelRef) => void
  onToggleFavorite?: (ref: AiModelRef) => void
  compact?: boolean
  placeholder?: string
  ariaLabel?: string
  className?: string
}

function ModelSelectorContent({
  config,
  selectedRef,
  onSelect,
  onToggleFavorite,
}: {
  config: AiConfigFile
  selectedRef?: AiModelRef
  onSelect: (ref: AiModelRef) => void
  onToggleFavorite?: (ref: AiModelRef) => void
}) {
  const { t } = usePluginTranslation('ai-assistant')
  const [query, setQuery] = useState('')
  const [capFilter, setCapFilter] = useState<CapFilter>('all')

  const enabledTargets = listEnabledModels(config)
  const normalizedQuery = query.trim().toLowerCase()
  const filteredTargets = enabledTargets.filter(item => {
    if (capFilter !== 'all' && !item.model.capabilities[capFilter]) {
      return false
    }
    if (!normalizedQuery) return true
    return (
      item.model.id.toLowerCase().includes(normalizedQuery) ||
      (item.model.displayName?.toLowerCase().includes(normalizedQuery) ??
        false) ||
      item.provider.name.toLowerCase().includes(normalizedQuery)
    )
  })

  const favoriteSet = new Set(config.favoriteModels)
  const favoriteItems = filteredTargets.filter(item =>
    favoriteSet.has(item.ref)
  )

  const groupedByProvider = new Map<string, ResolvedModelTarget[]>()
  for (const item of filteredTargets) {
    const existing = groupedByProvider.get(item.provider.id)
    if (existing) {
      existing.push(item)
    } else {
      groupedByProvider.set(item.provider.id, [item])
    }
  }

  const renderRow = (item: ResolvedModelTarget) => {
    const isSelected = item.ref === selectedRef
    const isFav = favoriteSet.has(item.ref)
    const ctx = formatContextWindow(item.model.contextWindow)
    return (
      <div
        key={item.ref}
        className={cn(
          'flex items-center justify-between gap-1.5 rounded-md px-2 py-1.5 text-xs transition-colors',
          isSelected
            ? 'bg-brand-soft/70 text-brand font-medium'
            : 'hover:bg-accent text-foreground'
        )}
      >
        <button
          type="button"
          onClick={() => onSelect(item.ref)}
          className="flex min-w-0 flex-1 items-center gap-1.5 text-start"
        >
          <Check
            className={cn(
              'h-3 w-3 shrink-0',
              isSelected ? 'opacity-100 text-brand' : 'opacity-0'
            )}
          />
          <span className="truncate font-mono text-[11px]">
            {item.model.displayName ?? item.model.id}
          </span>
        </button>

        <div className="flex shrink-0 items-center gap-1">
          {ctx && (
            <span className="rounded bg-muted px-1 py-0.5 font-mono text-[9px] text-muted-foreground">
              {ctx}
            </span>
          )}
          {item.model.capabilities.reasoning && (
            <span title={t('models.cap.reasoning')} className="text-brand/80">
              <Brain className="h-3 w-3" />
            </span>
          )}
          {item.model.capabilities.vision && (
            <span
              title={t('models.cap.vision')}
              className="text-emerald-500/80"
            >
              <Eye className="h-3 w-3" />
            </span>
          )}
          {item.model.capabilities.tools && (
            <span
              title={t('models.cap.tools')}
              className="text-muted-foreground"
            >
              <Wrench className="h-2.5 w-2.5" />
            </span>
          )}
          {onToggleFavorite && (
            <button
              type="button"
              onClick={e => {
                e.stopPropagation()
                onToggleFavorite(item.ref)
              }}
              aria-label={t('models.toggleFavorite')}
              className={cn(
                'rounded p-0.5 transition-colors hover:bg-foreground/10',
                isFav
                  ? 'text-amber-500'
                  : 'text-muted-foreground/40 hover:text-muted-foreground'
              )}
            >
              <Star className={cn('h-3 w-3', isFav && 'fill-current')} />
            </button>
          )}
        </div>
      </div>
    )
  }

  return (
    <>
      <div className="relative">
        <Search className="pointer-events-none absolute left-2 top-1/2 h-3 w-3 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={query}
          onChange={e => setQuery(e.target.value)}
          placeholder={t('models.searchPlaceholder')}
          className="h-7 pl-6 text-xs"
        />
      </div>

      <div className="flex items-center gap-1">
        {(['all', 'reasoning', 'vision', 'tools'] as const).map(cap => (
          <button
            key={cap}
            type="button"
            onClick={() => setCapFilter(cap)}
            className={cn(
              'rounded-full border px-2 py-0.5 text-[10px] transition-colors',
              capFilter === cap
                ? 'border-brand/50 bg-brand-soft font-medium text-brand'
                : 'border-border/70 text-muted-foreground hover:text-foreground'
            )}
          >
            {t(`models.cap.${cap}`)}
          </button>
        ))}
      </div>

      <div className="max-h-64 space-y-2 overflow-y-auto pr-0.5">
        {filteredTargets.length === 0 ? (
          <div className="px-2 py-4 text-center text-[11px] text-muted-foreground">
            {t('models.emptyMatch')}
          </div>
        ) : (
          <>
            {favoriteItems.length > 0 && (
              <div className="space-y-0.5">
                <div className="px-2 text-[10px] font-semibold tracking-wider text-amber-500/90 uppercase">
                  {t('models.favorites')}
                </div>
                {favoriteItems.map(renderRow)}
              </div>
            )}

            {Array.from(groupedByProvider.entries()).map(
              ([providerId, items]) => (
                <div key={providerId} className="space-y-0.5">
                  <div className="flex items-center justify-between px-2 text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                    <span className="truncate">{items[0]?.provider.name}</span>
                    <span className="font-mono text-[9px]">{items.length}</span>
                  </div>
                  {items.map(renderRow)}
                </div>
              )
            )}
          </>
        )}
      </div>
    </>
  )
}

export function ModelSelectorPopover({
  config,
  value,
  onChange,
  onToggleFavorite,
  compact = false,
  placeholder,
  ariaLabel,
  className,
}: ModelSelectorPopoverProps) {
  const { t } = usePluginTranslation('ai-assistant')
  const [open, setOpen] = useState(false)

  const selected = resolveModelTarget(config, value ?? 'chat')

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={ariaLabel ?? t('input.selectModel')}
          className={cn(
            'inline-flex items-center justify-between gap-1.5 rounded-lg border border-border/70 bg-background/80 text-foreground transition-colors hover:border-border hover:bg-background',
            compact
              ? 'h-6 max-w-[165px] px-2 text-[10px]'
              : 'h-8 w-full px-2.5 text-xs',
            className
          )}
        >
          <span className="flex min-w-0 items-center gap-1.5 truncate">
            {selected?.model.capabilities.reasoning && (
              <Brain className="h-3 w-3 shrink-0 text-brand" />
            )}
            <span className="truncate font-mono">
              {selected
                ? compact
                  ? selected.model.id
                  : `${selected.provider.name} / ${selected.model.id}`
                : (placeholder ?? t('input.selectModel'))}
            </span>
          </span>
          <ChevronDown className="h-3 w-3 shrink-0 text-muted-foreground" />
        </button>
      </PopoverTrigger>

      <PopoverContent align="start" className="w-72 space-y-2 p-2">
        {open && (
          <ModelSelectorContent
            config={config}
            selectedRef={selected?.ref}
            onSelect={ref => {
              onChange(ref)
              setOpen(false)
            }}
            onToggleFavorite={onToggleFavorite}
          />
        )}
      </PopoverContent>
    </Popover>
  )
}
