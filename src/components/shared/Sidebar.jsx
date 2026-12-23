import React, { useState } from 'react'
import {
  Fingerprint, Dumbbell, ScanFace, Footprints, Brain, BookOpen,
  MessagesSquare, Flame, Sparkles, Upload, Shirt, BookMarked,
  Settings, Dice5, Save, ChevronLeft, ChevronDown, Dna, Loader2, Activity, Milestone, Box
} from 'lucide-react'
import { APP_VERSION } from '../../appVersion'
import { SHEET_TABS } from '../../data/sheetTabs'
import { MATURE_TAB_IDS, withoutMature } from '../../data/mature'
import { randomSeed } from '../../utils/rng'
import SeedControl from './SeedControl'
import { useCharacterStore } from '../../hooks/useCharacter'
import { useToastStore } from '../../hooks/useToast'
import { saveCurrentToLibrary, sheetHasData } from '../../hooks/librarySave'
import { confirmAction } from '../../hooks/useConfirm'

const isNarrow = () => typeof window !== 'undefined' && window.innerWidth < 1024

const ICON_MAP = {
  Fingerprint, Dumbbell, ScanFace, Footprints, Brain, BookOpen,
  MessagesSquare, Flame, Milestone,
}

const SPECIAL_TABS = [
  { id: 'generate', icon: Sparkles, label: 'Generation Studio', color: 'purple' },
  { id: 'studio3d', icon: Box, label: '3D Studio', color: 'cyan' },
  { id: 'chat', icon: MessagesSquare, label: 'Chat', color: 'cyan' },
  { id: 'wardrobe', icon: Shirt, label: 'Wardrobe', color: 'amber' },
  { id: 'motion', icon: Activity, label: 'Motion Studio', color: 'orange' },
  { id: 'analyze', icon: Upload, label: 'Analyze Image', color: 'pink' },
  { id: 'library', icon: BookMarked, label: 'Library', color: 'emerald' },
]


export default function Sidebar({ currentTab, onTabChange, sidebarOpen, onToggleSidebar, onOpenSettings }) {
  const randomizeAll = useCharacterStore(s => s.randomizeAll)
  const enrichWithAi = useCharacterStore(s => s.enrichWithAi)
  const characterSeed = useCharacterStore(s => s.characterSeed)
  const seedLocked = useCharacterStore(s => s.seedLocked)
  const setCharacterSeed = useCharacterStore(s => s.setCharacterSeed)
  const toggleSeedLock = useCharacterStore(s => s.toggleSeedLock)
  const isGenerating = useCharacterStore(s => s.isGenerating)
  const character = useCharacterStore(s => s.character)
  const showMature = useCharacterStore(s => s.showMature)
  const sheetTabs = withoutMature(SHEET_TABS, MATURE_TAB_IDS, showMature)
  const addToast = useToastStore(s => s.addToast)
  const [isSaving, setIsSaving] = useState(false)
  const [showSeed, setShowSeed] = useState(false)

  const go = (tab) => {
    onTabChange(tab)
    if (isNarrow()) onToggleSidebar()
  }

  const handleSave = async () => {
    setIsSaving(true)
    try {
      await saveCurrentToLibrary()
      addToast('Character saved to library!', 'success')
    } catch (e) {
      addToast('Failed to save: ' + e.message, 'error')
    } finally {
      setIsSaving(false)
    }
  }

  const handleRandomize = async () => {
    if (sheetHasData(character)) {
      const ok = await confirmAction({
        title: 'Reroll this character?',
        message: 'Every unlocked field gets a new value. Locked fields stay. Save first if you want to keep this version.',
        confirmLabel: 'Reroll',
      })
      if (ok !== 'confirm') return
    }
    const result = randomizeAll()
    addToast(`Rolled a new character (seed ${result.seed}).`, 'success')
  }

  if (!sidebarOpen) return null

  return (
    <>
    <div className="fixed inset-0 z-30 bg-black/60 lg:hidden" onClick={onToggleSidebar} aria-hidden="true" />
    <aside className="w-64 bg-slate-900 border-r border-slate-800 flex flex-col shadow-xl shrink-0 fixed inset-y-0 left-0 z-40 lg:static lg:z-20" aria-label="Main navigation">
      {/* Logo */}
      <div className="px-4 py-3 border-b border-slate-800">
        <div className="flex items-center justify-between gap-2">
          <div className="text-lg font-bold text-white tracking-tight flex items-center gap-2">
            <Dna className="text-blue-500" size={20} />
            <span>CharGen<span className="text-blue-500">.AI</span></span>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onOpenSettings}
              className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-slate-800"
              aria-label="Settings"
              title="Settings"
            >
              <Settings size={16} />
            </button>
            <button
              type="button"
              onClick={onToggleSidebar}
              className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-slate-800"
              aria-label="Hide sidebar"
              title="Hide sidebar"
            >
              <ChevronLeft size={16} />
            </button>
          </div>
        </div>
        <p className="text-[11px] text-slate-400">Universal Character Engine · <span className="font-mono tabular-nums">v{APP_VERSION}</span></p>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto py-2">
        {/* Character Form Tabs */}
        <div className="px-4 mb-1 mt-1">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-widest">Character</span>
        </div>
        {sheetTabs.map((tab) => {
          const Icon = ICON_MAP[tab.icon] || Fingerprint
          const isActive = currentTab === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => go(tab.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`nav-item ${isActive ? 'nav-item-active' : 'nav-item-inactive'}`}
            >
              <Icon size={16} className="shrink-0" />
              <span className="truncate">{tab.label}</span>
            </button>
          )
        })}

        {/* Divider */}
        <div className="px-4 pt-3 pb-1">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-widest">Tools</span>
        </div>

        {/* Special Tabs */}
        {SPECIAL_TABS.map(tab => {
          const isActive = currentTab === tab.id
          const colorClasses = {
            purple: isActive ? 'bg-slate-800/80 text-purple-400 border-purple-500' : '',
            pink: isActive ? 'bg-slate-800/80 text-pink-400 border-pink-500' : '',
            amber: isActive ? 'bg-slate-800/80 text-amber-400 border-amber-500' : '',
            emerald: isActive ? 'bg-slate-800/80 text-emerald-400 border-emerald-500' : '',
            cyan: isActive ? 'bg-slate-800/80 text-cyan-400 border-cyan-500' : '',
            orange: isActive ? 'bg-slate-800/80 text-orange-400 border-orange-500' : '',
          }
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => go(tab.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`nav-item ${isActive ? colorClasses[tab.color] : 'nav-item-inactive'}`}
            >
              <tab.icon size={16} className="shrink-0" />
              <span className="truncate">{tab.label}</span>
            </button>
          )
        })}
      </nav>

      {/* Bottom Actions */}
      <div className="p-3 border-t border-slate-800 space-y-2">
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={isGenerating}
            onClick={() => void handleRandomize()}
            className="btn-primary flex items-center justify-center gap-1.5 text-sm px-2"
            title="Roll every unlocked field from the character seed"
          >
            <Dice5 size={14} />
            <span>Randomize</span>
          </button>
          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={isSaving}
            className="btn-secondary flex items-center justify-center gap-1.5 text-sm px-2"
          >
            {isSaving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
            <span>{isSaving ? 'Saving…' : 'Save'}</span>
          </button>
        </div>
        <button
          type="button"
          disabled={isGenerating}
          onClick={() => void enrichWithAi({ scope: 'all' })}
          title="Fill blank name / custom text fields with Gemini"
          className="btn-secondary w-full flex items-center justify-center gap-2 text-sm"
        >
          {isGenerating ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
          <span>{isGenerating ? 'Enriching…' : 'Enrich with AI'}</span>
        </button>
        <button
          type="button"
          onClick={() => setShowSeed((x) => !x)}
          aria-expanded={showSeed}
          className="w-full flex items-center justify-between text-[11px] uppercase tracking-wide text-slate-400 hover:text-slate-200 px-1"
        >
          <span>Character seed{characterSeed != null ? ` · ${characterSeed}` : ''}{seedLocked ? ' (locked)' : ''}</span>
          <ChevronDown size={14} className={`transition-transform ${showSeed ? 'rotate-180' : ''}`} />
        </button>
        {showSeed && (
          <SeedControl
            compact
            label="Character seed"
            seed={characterSeed}
            locked={seedLocked}
            onToggleLock={toggleSeedLock}
            onChange={setCharacterSeed}
            onRandomize={randomSeed}
            emptyLabel="No seed (imported)"
            disabled={isGenerating}
          />
        )}
      </div>
    </aside>
    </>
  )
}
