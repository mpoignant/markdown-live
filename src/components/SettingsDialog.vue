<template>
  <div v-if="visible" class="settings-overlay" @click.self="close" @keydown.esc="close">
    <div class="settings-dialog" role="dialog" aria-modal="true" aria-labelledby="settings-title">
      <h1 id="settings-title" class="settings-title">Settings</h1>

      <div class="settings-row">
        <label for="settings-theme">Theme</label>
        <select
          id="settings-theme"
          ref="firstField"
          :value="settingsStore.theme"
          @change="settingsStore.setTheme($event.target.value)"
        >
          <option v-for="t in themes" :key="t.value" :value="t.value">{{ t.label }}</option>
        </select>
      </div>

      <div class="settings-row">
        <label for="settings-editor-font">Editor font</label>
        <select
          id="settings-editor-font"
          :value="settingsStore.editorFont"
          @change="settingsStore.setEditorFont($event.target.value)"
        >
          <option v-for="font in settingsStore.fontOptions.editor" :key="font" :value="font">
            {{ font }}
          </option>
        </select>
        <p class="settings-sample settings-sample-code" :style="{ fontFamily: `'${settingsStore.editorFont}', monospace` }">
          const answer = 42 // 0O 1lI
        </p>
      </div>

      <div class="settings-row">
        <label for="settings-preview-font">Preview font</label>
        <select
          id="settings-preview-font"
          :value="settingsStore.previewFont"
          @change="settingsStore.setPreviewFont($event.target.value)"
        >
          <option v-for="font in settingsStore.fontOptions.preview" :key="font" :value="font">
            {{ font }}
          </option>
        </select>
        <p class="settings-sample" :style="{ fontFamily: settingsStore.previewFontStack }">
          The quick brown fox jumps over the lazy dog.
        </p>
      </div>

      <button class="settings-close" @click="close">Done</button>
    </div>
  </div>
</template>

<script setup>
import { ref, nextTick } from 'vue'
import { useSettingsStore } from '../stores/settings'

const settingsStore = useSettingsStore()

const themes = [
  { value: 'system', label: 'Match system' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
]

const visible = ref(false)
const firstField = ref(null)

async function show() {
  visible.value = true
  await nextTick()
  firstField.value?.focus()
}

function close() {
  visible.value = false
}

defineExpose({ show })
</script>

<style>
.settings-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.4);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
}

.settings-dialog {
  background: var(--color-bg-primary);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  padding: var(--spacing-xl);
  max-width: 420px;
  width: 90%;
  box-shadow: 0 20px 60px rgba(0, 0, 0, 0.3);
  font-family: var(--font-ui);
  font-size: var(--font-size-ui);
  color: var(--color-text-secondary);
}

.settings-title {
  font-size: 18px;
  font-weight: 700;
  color: var(--color-text-primary);
  margin: 0 0 var(--spacing-lg);
}

.settings-row {
  margin-bottom: var(--spacing-lg);
}

.settings-row label {
  display: block;
  margin-bottom: var(--spacing-xs);
  font-weight: 500;
  color: var(--color-text-primary);
}

.settings-row select {
  width: 100%;
  height: 30px;
  padding: 0 var(--spacing-sm);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  background-color: var(--color-bg-primary);
  color: var(--color-text-primary);
  font-family: var(--font-ui);
  font-size: var(--font-size-ui);
  cursor: pointer;
}

.settings-row select:focus {
  outline: none;
  border-color: var(--color-accent);
}

.settings-sample {
  margin: var(--spacing-sm) 0 0;
  padding: var(--spacing-sm);
  border-radius: var(--radius-sm);
  background: var(--color-bg-secondary);
  color: var(--color-text-primary);
  font-size: 14px;
  line-height: 1.5;
}

.settings-close {
  display: block;
  margin-left: auto;
  font-family: var(--font-ui);
  font-size: var(--font-size-ui);
  background: var(--color-accent);
  color: white;
  border: none;
  border-radius: var(--radius-sm);
  padding: var(--spacing-xs) var(--spacing-lg);
  cursor: pointer;
  font-weight: 500;
}

.settings-close:hover {
  background: var(--color-accent-hover);
}
</style>
