/**
 * Atribución del lead: UTMs + contexto de navegación.
 *
 * Los UTMs se capturan UNA vez por sesión (primer aterrizaje) y se guardan en
 * `sessionStorage`, porque el usuario normalmente navega dentro del sitio
 * antes de llegar al formulario y la URL de contacto ya no los tiene. Al
 * enviar se lee el primer set; si el storage está bloqueado, se cae a la URL
 * actual.
 *
 * El referrer se reduce a hostname: nunca path ni query (pueden contener
 * identificadores de sesión o términos de búsqueda).
 */

export interface UtmData {
    utmSource?: string
    utmMedium?: string
    utmCampaign?: string
    utmContent?: string
    pagina: string
    referrer: string
}

interface StoredUtms {
    utmSource?: string
    utmMedium?: string
    utmCampaign?: string
    utmContent?: string
    referrer?: string
}

const STORAGE_KEY = 'bz-utm-v1'
const MAX_PARAM_LENGTH = 200
const MAX_PAGINA_LENGTH = 300
const MAX_REFERRER_LENGTH = 200

function readParam(params: URLSearchParams, key: string): string | undefined {
    const value = params.get(key)?.trim()
    if (!value) return undefined
    return value.slice(0, MAX_PARAM_LENGTH)
}

function hostnameOf(url: string): string {
    if (!url) return ''
    try {
        return new URL(url).hostname.slice(0, MAX_REFERRER_LENGTH).toLowerCase()
    } catch {
        return ''
    }
}

function readStored(): StoredUtms | null {
    if (typeof window === 'undefined') return null
    try {
        const raw = window.sessionStorage.getItem(STORAGE_KEY)
        if (!raw) return null
        const parsed: unknown = JSON.parse(raw)
        if (typeof parsed !== 'object' || parsed === null) return null

        const value = parsed as Record<string, unknown>
        const stored: StoredUtms = {}
        for (const key of ['utmSource', 'utmMedium', 'utmCampaign', 'utmContent', 'referrer']) {
            const field = value[key]
            if (typeof field === 'string' && field) {
                stored[key as keyof StoredUtms] = field.slice(0, MAX_PARAM_LENGTH)
            }
        }
        return Object.keys(stored).length > 0 ? stored : null
    } catch {
        return null
    }
}

/**
 * Guarda el primer set de UTMs de la sesión. Llamar una vez al cargar la app
 * (antes de cualquier sanitización de la URL).
 */
export function captureUtms(): void {
    if (typeof window === 'undefined') return

    try {
        if (window.sessionStorage.getItem(STORAGE_KEY)) return

        const params = new URLSearchParams(window.location.search)
        const stored: StoredUtms = {
            utmSource: readParam(params, 'utm_source'),
            utmMedium: readParam(params, 'utm_medium'),
            utmCampaign: readParam(params, 'utm_campaign'),
            utmContent: readParam(params, 'utm_content'),
            referrer: hostnameOf(document.referrer) || undefined,
        }

        // Si no hay nada que atribuir, no se escribe storage.
        if (!Object.values(stored).some(Boolean)) return
        window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(stored))
    } catch {
        // Storage bloqueado (modo privado, política del navegador): se ignora.
    }
}

export function getUtms(): UtmData {
    if (typeof window === 'undefined') return { pagina: '', referrer: '' }

    const stored = readStored()
    const params = new URLSearchParams(window.location.search)

    return {
        utmSource: stored?.utmSource ?? readParam(params, 'utm_source'),
        utmMedium: stored?.utmMedium ?? readParam(params, 'utm_medium'),
        utmCampaign: stored?.utmCampaign ?? readParam(params, 'utm_campaign'),
        utmContent: stored?.utmContent ?? readParam(params, 'utm_content'),
        pagina: window.location.pathname.slice(0, MAX_PAGINA_LENGTH),
        referrer: stored?.referrer ?? hostnameOf(document.referrer),
    }
}
