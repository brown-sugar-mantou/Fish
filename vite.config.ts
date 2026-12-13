import { defineConfig } from 'vitest/config'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  base: '/Fish/',
  plugins: [vue()],
  build: {
    // three.js stays out of the first download (the 3D hall imports it on demand); give it a stable chunk of its own
    chunkSizeWarningLimit: 800,
    rolldownOptions: {
      output: { codeSplitting: { groups: [{ name: 'three', test: /node_modules[\\/]three[\\/]/ }] } },
    },
  },
  test: { environment: 'node' },
})
