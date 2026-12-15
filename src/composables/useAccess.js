import { invoke } from '@tauri-apps/api/core'
import { useAccessStore } from '../stores/access'

// Remembering and regaining access to files and folders across launches.
//
// Under the macOS App Sandbox, access granted by a dialog, a drop or Finder
// ends when the app quits. A security-scoped bookmark, created while access is
// still open and resolved at the next launch, hands it back. Elsewhere the
// bookmark commands fail and plain paths are used, which is all that is needed.

export function useAccess() {
  const store = useAccessStore()

  async function createBookmark(path) {
    try {
      return await invoke('bookmark_create', { path })
    } catch (e) {
      return ''
    }
  }

  // Call right after the user granted access to `path` (open, save, drop).
  async function rememberFile(path) {
    store.addRecent(path, await createBookmark(path))
  }

  async function rememberFolder(path) {
    store.addFolder(path, await createBookmark(path))
  }

  // Reopens access to a remembered path and returns where it is now (it may
  // have been moved). Without a bookmark, or when resolving fails, the path is
  // returned as is: outside the sandbox that is still readable.
  async function restoreAccess(path) {
    const bookmark = store.bookmarks[path]
    if (!bookmark) return path
    try {
      const resolved = await invoke('bookmark_resolve', { bookmark })
      store.relocate(path, resolved.path, resolved.bookmark)
      return resolved.path
    } catch (e) {
      return path
    }
  }

  // Reopens the folders granted for images, so they show without asking again.
  async function restoreFolders() {
    for (const folder of [...store.folders]) {
      await restoreAccess(folder)
    }
  }

  return { rememberFile, rememberFolder, restoreAccess, restoreFolders }
}
