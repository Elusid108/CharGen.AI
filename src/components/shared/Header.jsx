import React from 'react'
import { Menu, FilePlus, KeyRound, X } from 'lucide-react'
import { SHEET_TABS } from '../../data/sheetTabs'
import { useCharacterStore } from '../../hooks/useCharacter'
import { useToastStore } from '../../hooks/useToast'
import { confirmAction } from '../../hooks/useConfirm'
import { saveCurrentToLibrary, sheetHasData } from '../../hooks/librarySave'

const SPECIAL_TITLES = {
  generate: 'Generation Studio',
  analyze: 'Image Analysis',
  wardrobe: 'Wardrobe & Outfits',
  library: 'Character Library',
  chat: 'Chat',
  motion: 'Motion Studio',
  studio3d: '3D Studio',
}

export default function Header({ currentTab, onToggleSidebar, sidebarOpen, onOpenSettings }) {
  const resetCharacter = useCharacterStore(s => s.resetCharacter)
  const characterName = useCharacterStore(s => s.character.name)
  const apiKey = useCharacterStore(s => s.apiKey)
  const settingsReady = useCharacterStore(s => s.settingsReady)
  const addToast = useToastStore(s => s.addToast)
  const [hideKeyBanner, setHideKeyBanner] = React.useState(false)

  const title = SHEET_TABS.find((t) => t.id === currentTab)?.label || SPECIAL_TITLES[currentTab] || 'CharGen.AI'

  const handleReset = async () => {
    const state = useCharacterStore.getState()
    const hasWork = sheetHasData(state.character) || Object.values(state.generatedImages || {}).some(Boolean)
    if (hasWork) {
      const choice = await confirmAction({
        title: 'Start a new character?',
        message: 'The current sheet, images and 3D models are cleared from the editor. Anything not saved to the Library is lost.',
        confirmLabel: 'Discard and start new',
        danger: true,
        extraActions: [{ id: 'save', label: 'Save first' }],
      })
      if (!choice) return
      if (choice === 'save') {
        try {
          await saveCurrentToLibrary()
          addToast('Saved to library.', 'success')
        } catch (e) {
          addToast('Save failed, nothing was cleared: ' + e.message, 'error', 6000)
          return
        }
      }
    }
    resetCharacter()
    addToast('Started a new character.', 'info')
  }

  return (
    <>
      <header className="h-14 bg-slate-900/90 backdrop-blur border-b border-slate-800 flex items-center justify-between px-4 md:px-6 z-10 shrink-0 gap-3">
        <div className="flex items-center gap-3 min-w-0">
          {!sidebarOpen && (
            <button
              type="button"
              onClick={onToggleSidebar}
              className="text-slate-400 hover:text-white p-2 rounded-lg hover:bg-slate-800 transition-colors"
              aria-label="Show sidebar"
            >
              <Menu size={20} />
            </button>
          )}
          <div className="min-w-0">
            <h1 className="text-lg font-semibold text-white truncate">{title}</h1>
            {characterName && (
              <p className="text-xs text-slate-400 -mt-0.5 truncate">
                Editing: <span className="text-blue-400">{characterName}</span>
              </p>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={() => void handleReset()}
          className="text-slate-400 hover:text-white text-sm transition-colors flex items-center gap-1.5 p-2 rounded-lg hover:bg-slate-800 shrink-0"
          aria-label="New character"
          title="New character"
        >
          <FilePlus size={16} />
          <span className="hidden sm:inline">New Character</span>
        </button>
      </header>
      {settingsReady && !apiKey?.trim() && !hideKeyBanner && (
        <div className="bg-amber-950/60 border-b border-amber-900/50 px-4 md:px-6 py-2 flex items-center gap-3 text-xs text-amber-200 shrink-0" role="status">
          <KeyRound size={14} className="shrink-0" />
          <span className="flex-1">No Google AI key yet. You can build and roll sheets now; images, backstories and chat need a key.</span>
          <button type="button" onClick={onOpenSettings} className="underline hover:text-white shrink-0">Add key</button>
          <button type="button" onClick={() => setHideKeyBanner(true)} className="p-1 hover:text-white shrink-0" aria-label="Dismiss">
            <X size={14} />
          </button>
        </div>
      )}
    </>
  )
}
