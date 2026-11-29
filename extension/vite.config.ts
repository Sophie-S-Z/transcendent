import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { cpSync } from 'node:fs'
import { build, defineConfig, type Plugin } from 'vite'

// Run from the repository root: npm run build:extension. Load extension/dist as an unpacked extension.
const root = 'extension'

const manifest = {
  manifest_version: 3,
  name: 'Transcendent',
  version: '0.1.0',
  description: 'Use web pages with one signal: a held blink or any key. The camera and the page stay on this laptop.',
  // The side panel API needs Chrome 114.
  minimum_chrome_version: '114',
  icons: { 16: 'icons/icon-16.png', 48: 'icons/icon-48.png', 128: 'icons/icon-128.png' },
  action: { default_title: 'Open Transcendent', default_icon: { 16: 'icons/icon-16.png', 48: 'icons/icon-48.png' } },
  background: { service_worker: 'background.js', type: 'module' },
  side_panel: { default_path: 'sidepanel.html' },
  permissions: ['activeTab', 'scripting', 'sidePanel', 'storage'],
  optional_host_permissions: ['http://*/*', 'https://*/*'],
  // MediaPipe runs WebAssembly.
  content_security_policy: { extension_pages: "script-src 'self' 'wasm-unsafe-eval'; object-src 'self'" },
}

// Writes the manifest, copies the icons, the MediaPipe files, and the face model, and builds the content script as one classic script,
// because executeScript cannot load modules.
const extension: Plugin = {
  name: 'extension',
  apply: 'build',
  generateBundle() {
    this.emitFile({ type: 'asset', fileName: 'manifest.json', source: JSON.stringify(manifest, null, 2) })
  },
  async closeBundle() {
    for (const dir of ['mediapipe', 'models']) cpSync(`public/${dir}`, `${root}/dist/${dir}`, { recursive: true })
    cpSync(`${root}/icons`, `${root}/dist/icons`, { recursive: true })
    await build({
      configFile: false,
      root,
      logLevel: 'warn',
      build: {
        outDir: 'dist',
        emptyOutDir: false,
        copyPublicDir: false,
        lib: { entry: 'content.ts', formats: ['iife'], name: 'transcendent', fileName: () => 'content.js' },
      },
    })
  },
}

export default defineConfig({
  root,
  base: '/',
  publicDir: false,
  plugins: [react(), tailwindcss(), extension],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    rollupOptions: {
      input: { sidepanel: `${root}/sidepanel.html`, permission: `${root}/permission.html`, background: `${root}/background.ts` },
      output: { entryFileNames: (c) => (c.name === 'background' ? 'background.js' : 'assets/[name]-[hash].js') },
    },
  },
})
