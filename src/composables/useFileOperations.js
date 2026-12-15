import { open, save, message } from '@tauri-apps/plugin-dialog'
import { writeTextFile } from '@tauri-apps/plugin-fs'
import { getCurrentWindow } from '@tauri-apps/api/window'
import { invoke } from '@tauri-apps/api/core'
import { useEditorStore } from '../stores/editor'
import { useAccessStore } from '../stores/access'
import { useAccess } from './useAccess'

export function useFileOperations() {
  const editorStore = useEditorStore()
  const accessStore = useAccessStore()
  const access = useAccess()

  async function updateWindowTitle() {
    try {
      const window = getCurrentWindow()
      await window.setTitle(editorStore.windowTitle)
    } catch (e) {
      // Window API not available in browser dev mode
    }
  }

  async function newFile() {
    editorStore.newFile()
    await updateWindowTitle()
  }

  async function openFile() {
    const path = await open({
      filters: [{ name: 'Markdown', extensions: ['md', 'markdown', 'txt'] }],
    })

    if (!path) return

    await openPath(path)
  }

  // Opens a file in a tab. `restore` is for paths remembered from an earlier
  // launch (recent files, previous session): access is regained from the stored
  // bookmark first, and the recent-files order is left alone.
  async function openPath(path, { restore = false } = {}) {
    const target = restore ? await access.restoreAccess(path) : path

    const existing = editorStore.tabs.find((t) => t.filePath === target)
    if (existing) {
      editorStore.switchTab(existing.id)
    } else {
      const content = await invoke('read_file_content', { path: target })
      editorStore.openFile(target, content)
    }

    if (!restore) await access.rememberFile(target)
    await updateWindowTitle()
    return target
  }

  async function openRecent(path) {
    try {
      // Moves it to the top of the list, at its current location.
      accessStore.addRecent(await openPath(path, { restore: true }))
    } catch (e) {
      accessStore.forget(path)
      await message(`“${path.split(/[/\\]/).pop()}” could not be opened. It may have been moved or deleted.\n\n${e}`, {
        title: 'Cannot open file',
        kind: 'error',
      })
    }
  }

  // Reopens the tabs that were open when the app last quit.
  async function restoreSession() {
    const { paths, active } = accessStore.session
    let activePath = null
    for (const path of paths) {
      try {
        await openPath(path, { restore: true })
        if (path === active) activePath = editorStore.filePath
      } catch (e) {
        // Moved, deleted or no longer accessible: leave it out.
      }
    }
    const tab = editorStore.tabs.find((t) => t.filePath === activePath)
    if (tab) editorStore.switchTab(tab.id)
    await updateWindowTitle()
  }

  // Both save functions resolve to `true` once the content is on disk and
  // `false` if the user dismissed the save dialog, so callers (e.g. the close
  // guard) can tell whether it is safe to proceed.
  async function saveFile() {
    if (!editorStore.filePath) {
      return saveFileAs()
    }

    await writeTextFile(editorStore.filePath, editorStore.content)
    editorStore.markSaved()
    await updateWindowTitle()
    return true
  }

  async function saveFileAs() {
    const path = await save({
      filters: [{ name: 'Markdown', extensions: ['md'] }],
      defaultPath: editorStore.filePath || 'untitled.md',
    })

    if (!path) return false

    await writeTextFile(path, editorStore.content)
    const tab = editorStore.activeTab
    if (tab) {
      tab.filePath = path
      tab.savedContent = tab.content
    }
    await access.rememberFile(path)
    await updateWindowTitle()
    return true
  }

  return { newFile, openFile, openPath, openRecent, restoreSession, saveFile, saveFileAs, updateWindowTitle }
}
