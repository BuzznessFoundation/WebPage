import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
    plugins: [react()],
    resolve: {
        tsconfigPaths: true,
    },
    // Las Vercel Functions no corren en `vite dev`. Para probar el formulario
    // en local: `npx vercel dev` (escucha en :3000) y este proxy reenvía
    // `/api/*` allá. En producción el handler se sirve en `/api/lead`.
    server: {
        proxy: {
            '/api': {
                target: 'http://localhost:3000',
                changeOrigin: true,
            },
        },
    },
})
