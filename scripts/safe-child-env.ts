/**
 * Entorno mínimo para subprocesos: solo lo necesario para ejecutar Node/
 * Prettier. No heredar `process.env` porque `.env.local` cargó tokens de
 * Contentful que no deben llegar al hijo.
 */
export function safeChildEnv(): NodeJS.ProcessEnv {
    const keys =
        process.platform === 'win32'
            ? [
                  'PATH',
                  'PATHEXT',
                  'SYSTEMROOT',
                  'COMSPEC',
                  'HOME',
                  'USERPROFILE',
                  'TMPDIR',
                  'TEMP',
                  'TMP',
              ]
            : ['PATH', 'HOME', 'TMPDIR']
    const env: NodeJS.ProcessEnv = {}
    for (const key of keys) {
        const value = process.env[key]
        if (value !== undefined) env[key] = value
    }
    return env
}
