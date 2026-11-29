import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vitest/config'

// GitHub Pages cannot set headers, so the build adds the policy as a meta tag. The dev server needs inline scripts, so it has none.
// MediaPipe and the face model load from this site. WebLLM (Tier 1) loads its model from Hugging Face and its library from GitHub.
// A paired phone gets the help alert through ntfy.sh.
const CSP = [
  "default-src 'self'",
  "script-src 'self' 'wasm-unsafe-eval'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  // Vite inlines small font files as data URLs.
  "font-src 'self' data:",
  "worker-src 'self' blob:",
  "connect-src 'self' https://huggingface.co https://*.huggingface.co https://*.hf.co https://raw.githubusercontent.com https://ntfy.sh",
  "object-src 'none'",
  "base-uri 'self'",
].join('; ')

const csp: Plugin = {
  name: 'csp',
  apply: 'build',
  transformIndexHtml: () => [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: CSP }, injectTo: 'head' }],
}

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), csp],
  // WebLLM is one lazy chunk of about 6 MB. It loads only in Tier 1 mode.
  build: { chunkSizeWarningLimit: 7000 },
  test: { environment: 'node' },
})
