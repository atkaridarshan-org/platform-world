import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  // Relative paths, so the build also works from a subfolder
  base: './',
  plugins: [
    react(),
    {
      name: 'content-security-policy',
      // Only in the build, because the development server needs inline scripts
      apply: 'build',
      transformIndexHtml: () => [
        {
          tag: 'meta',
          attrs: { 'http-equiv': 'Content-Security-Policy', content: "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; form-action 'none'" },
          injectTo: 'head-prepend',
        },
      ],
    },
  ],
  // The 3D part is one large file on purpose; scripts/check-size.mjs holds the real limit
  build: { chunkSizeWarningLimit: 1200 },
  test: { include: ['src/**/*.test.ts'] },
})
