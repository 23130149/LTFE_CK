import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const apiProxy = { '/rss.xml': 'http://127.0.0.1:4000', '/api': 'http://127.0.0.1:4000' }

export default defineConfig({
    plugins: [react()],
    server: { proxy: apiProxy },
    preview: { proxy: apiProxy },
})
