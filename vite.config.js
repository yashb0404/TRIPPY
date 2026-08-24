import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

/* PORT lets a second dev server run alongside the first one; without it
   both land on 5173 and the tooling loses track of which is which. */
export default defineConfig({
  plugins: [react()],
  server: { port: Number(process.env.PORT) || 5173 },
})
