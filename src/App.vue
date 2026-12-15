<template>
  <div
    class="app-container"
    :class="`layout-${editorStore.layoutMode}`"
    :data-theme="settingsStore.theme"
    :style="{ '--font-editor': `'${settingsStore.editorFont}', monospace` }"
  >
    <Toolbar @format="onFormat" @open-settings="settingsRef?.show()" />
    <TabBar />
    <div class="main-content">
      <div class="editor-pane">
        <EditorPane ref="editorRef" @cursor-move="onCursorMove" />
      </div>
      <div class="preview-pane">
        <PreviewPane ref="previewRef" :html="renderedHtml" :file-path="editorStore.filePath" />
      </div>
    </div>
    <StatusBar />
    <AboutDialog ref="aboutRef" />
    <SettingsDialog ref="settingsRef" />
  </div>
</template>

<script setup>
import { defineAsyncComponent, ref, computed, watch, onMounted } from 'vue'
import { getCurrentWindow } from '@tauri-apps/api/window'
import { listen } from '@tauri-apps/api/event'
import { invoke } from '@tauri-apps/api/core'
import { useEditorStore } from './stores/editor'
import { useSettingsStore } from './stores/settings'
import { useMarkdownParser } from './composables/useMarkdownParser'
import { useSyncScroll } from './composables/useSyncScroll'
import { useFileOperations } from './composables/useFileOperations'
import { useKeyboardShortcuts } from './composables/useKeyboardShortcuts'
import { useCloseGuard } from './composables/useCloseGuard'
import { useAccess } from './composables/useAccess'
import { useAccessStore } from './stores/access'
import Toolbar from './components/Toolbar.vue'
import TabBar from './components/TabBar.vue'
import EditorPane from './components/EditorPane.vue'
import PreviewPane from './components/PreviewPane.vue'
import StatusBar from './components/StatusBar.vue'
const AboutDialog = defineAsyncComponent(() => import('./components/AboutDialog.vue'))
const SettingsDialog = defineAsyncComponent(() => import('./components/SettingsDialog.vue'))

const editorStore = useEditorStore()
const settingsStore = useSettingsStore()
const accessStore = useAccessStore()

const source = computed(() => editorStore.content)
const filePathRef = computed(() => editorStore.filePath)
const { html: renderedHtml } = useMarkdownParser(source, filePathRef)

const editorRef = ref(null)
const previewRef = ref(null)
const aboutRef = ref(null)
const settingsRef = ref(null)
const { syncCursorToPreview } = useSyncScroll()

const { newFile, openFile, openPath, openRecent, restoreSession, saveFile, saveFileAs } = useFileOperations()
const { restoreFolders } = useAccess()
const { closeTab: closeActiveTab, quit } = useCloseGuard()

useKeyboardShortcuts({
  save: saveFile,
  open: openFile,
  new: newFile,
  newTab: () => editorStore.newFile(),
  closeTab: () => closeActiveTab(),
  quit,
})

onMounted(async () => {
  try {
    const win = getCurrentWindow()
    // Window close button. `quit()` ends with `destroy()`, which does not
    // re-emit this event.
    await win.onCloseRequested((event) => {
      event.preventDefault()
      quit()
    })

    await listen('menu-event', (event) => {
      const payload = event.payload

      if (payload === 'about') {
        aboutRef.value?.show()
        return
      }
      if (payload === 'settings') {
        settingsRef.value?.show()
        return
      }

      if (payload === 'recent-clear') {
        accessStore.clearRecents()
        return
      }
      if (payload.startsWith('recent:')) {
        const path = accessStore.recents[Number(payload.slice('recent:'.length))]
        if (path) openRecent(path)
        return
      }

      const actions = {
        'new': newFile,
        'open': openFile,
        'save': saveFile,
        'save-as': saveFileAs,
        'close-tab': () => closeActiveTab(),
        'quit': quit,
      }
      const action = actions[payload]
      if (action) {
        action()
        return
      }

      const editor = editorRef.value
      if (!editor) return

      const headingMatch = payload.match(/^heading-(\d)$/)
      if (headingMatch) {
        editor.setHeadingLevel(parseInt(headingMatch[1]))
        return
      }

      const formatActions = {
        'bold': () => editor.toggleInlineFormat('**'),
        'italic': () => editor.toggleInlineFormat('_'),
        'strikethrough': () => editor.toggleInlineFormat('~~'),
        'code': () => editor.toggleInlineFormat('`'),
        'link': () => editor.insertText('[', '](url)'),
        'image': () => editor.insertText('![', '](url)'),
        'blockquote': () => editor.insertLinePrefix('> '),
        'ordered-list': () => editor.insertLinePrefix('1. '),
        'list': () => editor.insertLinePrefix('- '),
        'task-list': () => editor.insertLinePrefix('- [ ] '),
      }
      const fmt = formatActions[payload]
      if (fmt) fmt()
    })

    await listen('tauri://drag-drop', async (event) => {
      const paths = event.payload.paths
      if (!paths || paths.length === 0) return

      for (const path of paths) {
        if (!path.match(/\.(md|markdown|txt)$/i)) continue
        await openPath(path)
      }
    })

    await listen('open-file', async (event) => {
      const path = event.payload
      if (path) await openPath(path)
    })

    // Regain access to what was open last time, then open the file the app
    // was launched with (Finder, command line) on top.
    await restoreFolders()
    await restoreSession()
    const initialFile = await invoke('get_open_file_path')
    if (initialFile) {
      await openPath(initialFile)
    }
    sessionRestored.value = true
  } catch (e) {
    // Events not available in browser dev mode
  }
})

// The tabs to bring back at the next launch. Only tracked once the previous
// session is restored, so the initial empty tab does not overwrite it.
const sessionRestored = ref(false)
watch(
  [
    sessionRestored,
    () => editorStore.tabs.map((t) => t.filePath).filter(Boolean),
    () => editorStore.filePath,
  ],
  ([restored, paths, active]) => {
    if (restored) accessStore.setSession(paths, active)
  },
  { deep: true }
)

// "File > Open Recent" is a native submenu: keep it in step with the list.
watch(
  () => [...accessStore.recents],
  async (paths) => {
    const names = paths.map((p) => p.split(/[/\\]/).pop())
    const labels = paths.map((p, i) => {
      if (names.filter((n) => n === names[i]).length < 2) return names[i]
      const parent = p.split(/[/\\]/).slice(-2, -1)[0]
      return parent ? `${names[i]} — ${parent}` : names[i]
    })
    try {
      await invoke('set_recent_files', { labels })
    } catch (e) {
      // Native menu not available in browser dev mode
    }
  },
  { immediate: true }
)

function onCursorMove(cursorLine) {
  const previewEl = previewRef.value?.wrapperRef
  syncCursorToPreview(cursorLine, previewEl, editorStore.content)
}

function onFormat(type) {
  const editor = editorRef.value
  if (!editor) return

  switch (type) {
    case 'bold':
      editor.toggleInlineFormat('**')
      break
    case 'italic':
      editor.toggleInlineFormat('_')
      break
    case 'strikethrough':
      editor.toggleInlineFormat('~~')
      break
    case 'code':
      editor.toggleInlineFormat('`')
      break
    case 'heading':
      editor.insertLinePrefix('## ')
      break
    case 'list':
      editor.insertLinePrefix('- ')
      break
    case 'ordered-list':
      editor.insertLinePrefix('1. ')
      break
    case 'task-list':
      editor.insertLinePrefix('- [ ] ')
      break
    case 'blockquote':
      editor.insertLinePrefix('> ')
      break
    case 'link':
      editor.insertText('[', '](url)')
      break
    case 'image':
      editor.insertText('![', '](url)')
      break
    case 'code-block':
      editor.insertBlock('```\n$1\n```')
      break
    case 'hr':
      editor.insertBlock('---')
      break
  }
}

watch(
  () => editorStore.windowTitle,
  async (title) => {
    try {
      const window = getCurrentWindow()
      await window.setTitle(title)
    } catch (e) {
      // Window API not available in dev browser
    }
  },
  { immediate: true }
)
</script>
