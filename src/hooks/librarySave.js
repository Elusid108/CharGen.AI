/**
 * Save the open character to the IndexedDB library. Shared by the sidebar Save button and the
 * New Character "Save first" path so both store exactly the same compressed record.
 */

import { useCharacterStore } from './useCharacter'
import { saveCharacter } from '../utils/db'
import { compressSaveAssets } from '../utils/imageUtils'

let inFlight = null

/** @returns {Promise<string>} the saved character id. Concurrent calls share one save. */
export function saveCurrentToLibrary() {
  if (inFlight) return inFlight
  inFlight = (async () => {
    const data = useCharacterStore.getState().getSaveData()
    const compressed = await compressSaveAssets(data)
    await saveCharacter(compressed)
    useCharacterStore.getState().setCharacterId(compressed.id)
    useCharacterStore.setState({
      generatedImages: compressed.generatedImages,
      generatedModels: compressed.generatedModels,
      wardrobe: compressed.wardrobe,
      ...(compressed.chat ? { chat: compressed.chat } : {}),
    })
    return compressed.id
  })()
  return inFlight.finally(() => {
    inFlight = null
  })
}

/** True when the sheet has any filled field (used to decide whether a reroll needs confirming). */
export function sheetHasData(character) {
  return Object.values(character || {}).some((v) => v !== '' && v !== null && v !== undefined && !(Array.isArray(v) && v.length === 0))
}
