import React, { useMemo } from 'react'
import { Box, Maximize2 } from 'lucide-react'
import { useCharacterStore } from '../../hooks/useCharacter'
import { useUiStore } from '../../hooks/useUi'
import { useTripoJobs } from '../../hooks/useTripoJobs'
import { base64ToDataUrl } from '../../utils/imageUtils'
import { lockViewsReady } from '../../utils/tripoModels'
import { formatCredits } from '../../utils/tripoCredits'
import Model3DCard from './Model3DCard'

export default function Model3DPanel() {
  const generatedImages = useCharacterStore((s) => s.generatedImages)
  const generatedModels = useCharacterStore((s) => s.generatedModels)
  const focusStudio = useUiStore((s) => s.focusStudio)
  const { tripoBalance, tripoApiKey, openJob, overlays } = useTripoJobs()

  const views = useMemo(() => lockViewsReady(generatedImages), [generatedImages])
  const lockReady = views.ready
  const mannequinReady = !!generatedImages.mannequin

  return (
    <div className="glass-panel p-6 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold text-white flex items-center gap-2">
            <Box size={18} className="text-cyan-400" />
            3D models
          </h3>
          <p className="text-xs text-slate-400 mt-1 max-w-2xl">
            Pick a game mesh (textured, rig-ready) or a print mesh (untextured, detailed). For a tabletop
            miniature: print mesh, then Make print files (32 mm heroic by default, sized by the character's size
            category, with a base). Nothing is charged until you confirm the dialog.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-xs text-slate-400 font-mono">
            {tripoApiKey ? (tripoBalance ? `${formatCredits(tripoBalance.balance)} credits` : 'Tripo key saved') : 'No Tripo key'}
          </span>
          <button type="button" onClick={() => focusStudio(null)} className="btn-secondary text-xs flex items-center gap-1">
            <Maximize2 size={12} /> 3D Studio
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Model3DCard
          title="Turnaround lock"
          description="Front + left + back reference views → multiview. Best geometry and the best source for rigging and printing."
          slot="lock"
          generatedModels={generatedModels}
          canGenerate={lockReady}
          generateHint={lockReady ? '' : 'Generate the front view plus side or back first.'}
          sourceThumbs={[views.front, views.left, views.back].filter(Boolean).map((b) => base64ToDataUrl(b))}
          onGenerate={(profile) => openJob('mesh', { slot: 'lock' }, { profile })}
          onMakePrint={() => openJob('print', { slot: 'lock' })}
        />
        <Model3DCard
          title="Base pose"
          description="Single relaxed pose. Fine for a dress-up mesh; auto-rig is less reliable than the turnaround."
          slot="mannequin"
          generatedModels={generatedModels}
          canGenerate={mannequinReady}
          generateHint={mannequinReady ? '' : 'Generate the base pose image first.'}
          sourceThumbs={generatedImages.mannequin ? [base64ToDataUrl(generatedImages.mannequin)] : []}
          onGenerate={(profile) => openJob('mesh', { slot: 'mannequin' }, { profile })}
          onMakePrint={() => openJob('print', { slot: 'mannequin' })}
        />
      </div>

      {overlays}
    </div>
  )
}
