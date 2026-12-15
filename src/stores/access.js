import { defineStore } from 'pinia'
import { ref, watch } from 'vue'

// What the app remembers about files and folders between launches: recent
// files, the tabs open at quit, folders granted for images, and the
// security-scoped bookmarks (macOS App Sandbox) that make those paths
// reachable again. Kept in the webview's localStorage.

const STORAGE_KEY = 'markdown-live:access'
const MAX_RECENTS = 10
const MAX_FOLDERS = 20

function load() {
  try {
    const data = JSON.parse(localStorage.getItem(STORAGE_KEY))
    return data && typeof data === 'object' ? data : {}
  } catch (e) {
    return {}
  }
}

const asArray = (value) => (Array.isArray(value) ? value : [])

function promote(list, path, max) {
  return [path, ...list.filter((p) => p !== path)].slice(0, max)
}

export const useAccessStore = defineStore('access', () => {
  const saved = load()

  // path -> base64 security-scoped bookmark. Absent on platforms without a sandbox.
  const bookmarks = ref(saved.bookmarks && typeof saved.bookmarks === 'object' ? saved.bookmarks : {})
  const recents = ref(asArray(saved.recents))
  const folders = ref(asArray(saved.folders))
  const session = ref({
    paths: asArray(saved.session?.paths),
    active: saved.session?.active ?? null,
  })

  watch(
    [bookmarks, recents, folders, session],
    () => {
      try {
        localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({
            bookmarks: bookmarks.value,
            recents: recents.value,
            folders: folders.value,
            session: session.value,
          })
        )
      } catch (e) {
        // Storage unavailable: nothing is remembered, the app still works.
      }
    },
    { deep: true, flush: 'sync' }
  )

  // Drops bookmarks no list refers to any more.
  function prune() {
    const used = new Set([...recents.value, ...folders.value, ...session.value.paths])
    for (const path of Object.keys(bookmarks.value)) {
      if (!used.has(path)) delete bookmarks.value[path]
    }
  }

  function setBookmark(path, bookmark) {
    if (bookmark) bookmarks.value[path] = bookmark
  }

  function addRecent(path, bookmark) {
    setBookmark(path, bookmark)
    recents.value = promote(recents.value, path, MAX_RECENTS)
    prune()
  }

  function clearRecents() {
    recents.value = []
    prune()
  }

  function addFolder(path, bookmark) {
    setBookmark(path, bookmark)
    folders.value = promote(folders.value, path, MAX_FOLDERS)
    prune()
  }

  // A bookmark resolved to another location (the item was moved or renamed):
  // follow it everywhere it was listed.
  function relocate(oldPath, newPath, bookmark) {
    if (oldPath !== newPath) {
      const swap = (list) => [...new Set(list.map((p) => (p === oldPath ? newPath : p)))]
      recents.value = swap(recents.value)
      folders.value = swap(folders.value)
      session.value = {
        paths: swap(session.value.paths),
        active: session.value.active === oldPath ? newPath : session.value.active,
      }
      delete bookmarks.value[oldPath]
    }
    setBookmark(newPath, bookmark ?? bookmarks.value[oldPath])
  }

  // Forgets an item that can no longer be opened.
  function forget(path) {
    recents.value = recents.value.filter((p) => p !== path)
    folders.value = folders.value.filter((p) => p !== path)
    prune()
  }

  function setSession(paths, active) {
    session.value = { paths, active }
    prune()
  }

  return {
    bookmarks,
    recents,
    folders,
    session,
    addRecent,
    clearRecents,
    addFolder,
    relocate,
    forget,
    setSession,
  }
})
