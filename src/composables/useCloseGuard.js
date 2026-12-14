import { message } from '@tauri-apps/plugin-dialog'
import { getCurrentWindow } from '@tauri-apps/api/window'
import { useEditorStore } from '../stores/editor'
import { useFileOperations } from './useFileOperations'

const SAVE_LABEL = 'OK'
const DISCARD_LABEL = 'Ne pas sauvegarder'

// Shared across every caller: one close/quit flow at a time.
let busy = false
let lastRequestAt = 0

// The same shortcut can reach us twice (webview keydown + native menu
// accelerator on some platforms). Drop a request that follows another one
// within this window.
const DEDUPE_MS = 250

export function useCloseGuard() {
  const editorStore = useEditorStore()
  const { saveFile } = useFileOperations()

  // Asks what to do with a dirty tab. Resolves to `true` when the tab can be
  // closed (saved or explicitly discarded), `false` to abort.
  async function confirmTab(id) {
    if (!editorStore.isTabDirty(id)) return true

    // Show the document the question is about.
    editorStore.switchTab(id)
    const name = editorStore.getTabFileName(id)

    const result = await message(
      'Si vous ne les enregistrez pas, vos modifications seront perdues.',
      {
        title: `Voulez-vous enregistrer les modifications apportées à « ${name} » ?`,
        kind: 'warning',
        buttons: { ok: SAVE_LABEL, cancel: DISCARD_LABEL },
      }
    )

    if (result === DISCARD_LABEL) return true
    // Anything other than an explicit choice (dialog dismissed) aborts, so
    // changes are never thrown away by accident.
    if (result !== SAVE_LABEL && result !== 'Ok') return false

    try {
      // Opens the save dialog for an untitled tab; `false` if dismissed.
      return await saveFile()
    } catch (e) {
      await message(`Impossible d'enregistrer « ${name} » : ${e}`, {
        title: 'Erreur d’enregistrement',
        kind: 'error',
      })
      return false
    }
  }

  async function guarded(fn) {
    const now = Date.now()
    if (busy || now - lastRequestAt < DEDUPE_MS) return
    lastRequestAt = now
    busy = true
    try {
      await fn()
    } finally {
      busy = false
    }
  }

  function closeTab(id = editorStore.activeTabId) {
    return guarded(async () => {
      if (await confirmTab(id)) editorStore.closeTab(id)
    })
  }

  // Walks every dirty tab; stops at the first one the user does not resolve.
  async function confirmAllTabs() {
    for (const tab of [...editorStore.tabs]) {
      if (!(await confirmTab(tab.id))) return false
    }
    return true
  }

  function quit() {
    return guarded(async () => {
      if (await confirmAllTabs()) await getCurrentWindow().destroy()
    })
  }

  return { closeTab, quit }
}
