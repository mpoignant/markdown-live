<template>
  <div
    class="preview-wrapper"
    ref="wrapperRef"
    :style="{ fontFamily: settingsStore.previewFontStack }"
    @scroll="$emit('scroll', $event)"
  >
    <div v-if="showBanner" class="image-banner" role="status">
      <span class="image-banner-text">
        Some local images could not be loaded.
      </span>
      <button class="image-banner-action" @click="grantFolderAccess">
        Allow folder access
      </button>
      <button
        class="image-banner-close"
        title="Dismiss"
        aria-label="Dismiss"
        @click="dismissed = true"
      >&times;</button>
    </div>
    <!-- `error` does not bubble: listen during the capture phase. -->
    <div class="preview-content" v-html="html" @error.capture="onImageError"></div>
  </div>
</template>

<script setup>
import { ref, computed, watch, nextTick } from 'vue'
import { open } from '@tauri-apps/plugin-dialog'
import { useSettingsStore } from '../stores/settings'
import { useAccess } from '../composables/useAccess'
import { reloadLocalImages } from '../composables/useMarkdownParser'

const props = defineProps({
  html: {
    type: String,
    default: '',
  },
  filePath: {
    type: String,
    default: null,
  },
})

defineEmits(['scroll'])
const settingsStore = useSettingsStore()
const access = useAccess()
const wrapperRef = ref(null)

// Local images are served through Tauri's asset protocol
// (asset://localhost/... on macOS/Linux, http(s)://asset.localhost/... on Windows).
const ASSET_URL = /^(asset:\/\/|https?:\/\/asset\.localhost\/)/

// Sources of local images that failed to load (blocked by the App Sandbox, or
// missing). Drives the "grant folder access" banner.
const failedImages = ref([])
const dismissed = ref(false)

const showBanner = computed(() => !dismissed.value && failedImages.value.length > 0)

function onImageError(event) {
  const img = event.target
  if (!(img instanceof HTMLImageElement) || !ASSET_URL.test(img.src)) return
  if (!failedImages.value.includes(img.src)) {
    failedImages.value = [...failedImages.value, img.src]
  }
}

// After each re-render, forget images that are no longer in the document or
// whose URL changed (e.g. reloaded after access was granted). Images that still
// fail fire `error` again and are re-added.
watch(
  () => props.html,
  async () => {
    await nextTick()
    const present = new Set(
      [...(wrapperRef.value?.querySelectorAll('img') ?? [])].map((img) => img.src)
    )
    failedImages.value = failedImages.value.filter((src) => present.has(src))
  }
)

// A different document starts with a clean slate.
watch(
  () => props.filePath,
  () => {
    failedImages.value = []
    dismissed.value = false
  }
)

async function grantFolderAccess() {
  const dir = props.filePath ? props.filePath.replace(/[/\\][^/\\]*$/, '') : undefined
  try {
    // Picking a folder in the system panel is what grants the sandboxed app access to it.
    const picked = await open({
      directory: true,
      multiple: false,
      defaultPath: dir,
      title: 'Choose the folder that contains your images',
    })
    if (picked) {
      // Keep the grant for the next launches.
      await access.rememberFolder(picked)
      reloadLocalImages()
    }
  } catch (e) {
    console.error('Folder selection failed', e)
  }
}

defineExpose({ wrapperRef })
</script>
