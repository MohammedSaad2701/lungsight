import { defineConfig } from 'vite'

const proxy = { '/predict/': 'http://127.0.0.1:8000' }

export default defineConfig({
  base: '/ui/',
  server: { proxy },
  preview: { proxy },
  esbuild: { jsx: 'automatic' },
})
