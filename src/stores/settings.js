import { defineStore } from 'pinia'
import { ref, computed, watch } from 'vue'

const STORAGE_KEY = 'markdown-live:settings'

const THEMES = ['system', 'light', 'dark']

const fontOptions = {
  editor: ['JetBrains Mono', 'Fira Code', 'Source Code Pro'],
  preview: ['Inter', 'Georgia', 'Merriweather'],
}

function load() {
  try {
    const data = JSON.parse(localStorage.getItem(STORAGE_KEY))
    return data && typeof data === 'object' ? data : {}
  } catch (e) {
    return {}
  }
}

// Only accepts what the app offers, so a stale or edited value cannot break the UI.
const pick = (value, allowed, fallback) => (allowed.includes(value) ? value : fallback)

export const useSettingsStore = defineStore('settings', () => {
  const saved = load()

  const theme = ref(pick(saved.theme, THEMES, 'system'))
  const editorFont = ref(pick(saved.editorFont, fontOptions.editor, 'JetBrains Mono'))
  const previewFont = ref(pick(saved.previewFont, fontOptions.preview, 'Inter'))

  // Falls back to a generic family of the same kind if the font is missing.
  const previewFontStack = computed(() =>
    previewFont.value === 'Inter'
      ? "'Inter', -apple-system, BlinkMacSystemFont, sans-serif"
      : `'${previewFont.value}', serif`
  )

  watch(
    [theme, editorFont, previewFont],
    () => {
      try {
        localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({
            theme: theme.value,
            editorFont: editorFont.value,
            previewFont: previewFont.value,
          })
        )
      } catch (e) {
        // Storage unavailable: settings last for this session only.
      }
    },
    { flush: 'sync' }
  )

  function setTheme(newTheme) {
    theme.value = newTheme
  }

  function setEditorFont(font) {
    editorFont.value = font
  }

  function setPreviewFont(font) {
    previewFont.value = font
  }

  return {
    theme,
    editorFont,
    previewFont,
    previewFontStack,
    fontOptions,
    setTheme,
    setEditorFont,
    setPreviewFont,
  }
})
