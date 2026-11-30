import { useState, type ChangeEvent } from 'react'
import {
  FolderOpen,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react'
import { usePluginTranslation, type PluginApp } from '@app/plugin'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { serializeSkillMarkdown } from '../../services/skills-manager'
import { useAiStore } from '../../store'
import type { ParsedSkill } from '../../types'

export function SkillsSettingsTab({
  app,
  skills,
}: {
  app: PluginApp
  skills: readonly ParsedSkill[]
}) {
  const { t } = usePluginTranslation('ai-assistant')
  const [showNewSkill, setShowNewSkill] = useState(false)
  const [skillName, setSkillName] = useState('')
  const [skillDesc, setSkillDesc] = useState('')
  const [skillBody, setSkillBody] = useState('')

  const handleSaveSkill = async () => {
    const cleanDir = skillName
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '')
    if (!cleanDir || !skillBody.trim()) {
      app.toast(t('settings.skills.validationError'), 'error')
      return
    }
    const md = serializeSkillMarkdown(cleanDir, skillDesc, skillBody)
    await app.skills.save(cleanDir, md)
    await useAiStore.getState().refreshSkills()
    setSkillName('')
    setSkillDesc('')
    setSkillBody('')
    setShowNewSkill(false)
    app.toast(t('settings.skills.savedToast', { name: cleanDir }), 'success')
  }

  const handleImportSkillFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const raw = await file.text()
    const baseName = file.name
      .replace(/\.md$/i, '')
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '')
    const dirName =
      baseName && baseName !== 'skill' ? baseName : `skill-${Date.now()}`
    await app.skills.save(dirName, raw)
    await useAiStore.getState().refreshSkills()
    e.target.value = ''
    app.toast(t('settings.skills.importedToast', { name: dirName }), 'success')
  }

  const handleDeleteSkill = async (dirName: string) => {
    await app.skills.remove(dirName)
    await useAiStore.getState().refreshSkills()
    app.toast(t('settings.skills.deletedToast', { name: dirName }), 'info')
  }

  const handleToggleSkill = (dirName: string, nextEnabled: boolean) => {
    void useAiStore.getState().updateConfig(prev => {
      const set = new Set(prev.disabledSkills)
      if (nextEnabled) set.delete(dirName)
      else set.add(dirName)
      return { ...prev, disabledSkills: Array.from(set) }
    })
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] text-muted-foreground">
          {t('settings.skills.dirPrefix')}
          <code className="font-mono">skills/&lt;name&gt;/SKILL.md</code>
        </span>
        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            size="sm"
            className="h-7 gap-1 text-xs"
            onClick={() => setShowNewSkill(prev => !prev)}
          >
            <Plus className="h-3.5 w-3.5" />
            {t('settings.skills.newSkill')}
          </Button>
          <label className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-md border border-input bg-background px-2.5 text-xs font-medium hover:bg-accent">
            <Upload className="h-3.5 w-3.5" />
            <span>{t('settings.skills.importMd')}</span>
            <input
              type="file"
              accept=".md,.markdown"
              className="hidden"
              onChange={e => void handleImportSkillFile(e)}
            />
          </label>
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="h-7 gap-1 text-xs"
            onClick={() => void app.skills.openDir()}
          >
            <FolderOpen className="h-3.5 w-3.5" />
            {t('settings.skills.openDir')}
          </Button>
          <Button
            type="button"
            size="icon"
            variant="ghost"
            className="h-7 w-7"
            title={t('settings.skills.refresh')}
            onClick={() => void useAiStore.getState().refreshSkills()}
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      {showNewSkill && (
        <div className="space-y-2.5 rounded-xl border border-brand/30 bg-brand-soft/15 p-3.5">
          <div className="flex items-center justify-between">
            <span className="font-medium text-foreground">
              {t('settings.skills.createTitle')}
            </span>
            <button
              type="button"
              onClick={() => setShowNewSkill(false)}
              className="text-[11px] text-muted-foreground hover:text-foreground"
            >
              {t('settings.skills.collapse')}
            </button>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <Input
              value={skillName}
              onChange={e => setSkillName(e.target.value)}
              placeholder={t('settings.skills.idPlaceholder')}
              className="h-8 font-mono text-xs"
            />
            <Input
              value={skillDesc}
              onChange={e => setSkillDesc(e.target.value)}
              placeholder={t('settings.skills.descPlaceholder')}
              className="h-8 text-xs"
            />
          </div>
          <Textarea
            rows={4}
            value={skillBody}
            onChange={e => setSkillBody(e.target.value)}
            placeholder={t('settings.skills.bodyPlaceholder')}
            className="font-mono text-xs"
          />
          <div className="flex justify-end">
            <Button
              type="button"
              size="sm"
              className="h-7 text-xs"
              onClick={() => void handleSaveSkill()}
            >
              {t('settings.skills.save')}
            </Button>
          </div>
        </div>
      )}

      <div className="divide-y divide-border/50 rounded-xl border border-border/70 bg-background/50">
        {skills.map(skill => (
          <div
            key={`${skill.source}:${skill.dirName}`}
            className="flex items-start justify-between gap-3 p-3.5"
          >
            <div className="min-w-0 flex-1 space-y-0.5">
              <div className="flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5 text-brand" />
                <span className="font-medium text-foreground">
                  {skill.name}
                </span>
                <Badge variant="secondary" className="h-4 text-[10px]">
                  {skill.source}
                </Badge>
              </div>
              <p className="text-[11px] leading-relaxed text-muted-foreground">
                {skill.description || t('settings.skills.noDesc')}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {skill.source === 'user' && (
                <button
                  type="button"
                  onClick={() => void handleDeleteSkill(skill.dirName)}
                  aria-label={t('settings.skills.deleteAria', {
                    name: skill.name,
                  })}
                  className="text-muted-foreground hover:text-destructive"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
              <Switch
                checked={skill.enabled}
                onCheckedChange={checked =>
                  handleToggleSkill(skill.dirName, checked)
                }
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
