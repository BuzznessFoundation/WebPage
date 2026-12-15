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

const EMAIL_PATTERN = /\S+@\S+\.\S+/
const EMAIL_MARKERS = /@|%40|\[at\]|\(at\)/i
const FORBIDDEN_CHARS = /[<>"'`;=?&\\{}()[\]]/
const SUSPICIOUS_PERCENT = /%(?:40|25)/i
const INVALID_PERCENT = /%(?![0-9A-Fa-f]{2})/
const SCHEME_PATTERN = /(?:javascript|data|vbscript)\s*:/i
const UTM_ALLOWED_CHARS = /[^A-Za-z0-9._~\-/+ ]/
const CLICK_ID_PATTERN = /^[A-Za-z0-9._~-]+$/
const HOSTNAME_PATTERN =
    /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*$/

function stripControlChars(value: string): string {
    let out = ''
    for (const char of value) {
        const code = char.charCodeAt(0)
        if (code < 0x20 || code === 0x7f) continue
        out += char
    }
    return out
}

function hasPhoneShape(value: string): boolean {
    const digits = value.replace(/\D/g, '')
    if (digits.length >= 9) return true
    return /^\s*\+/.test(value) && digits.length >= 8
}

/**
 * Evalúa un valor (original o decodificado) y devuelve true si debe
 * rechazarse completo. Preferimos descartar antes que "salvar" un resto
 * quitando caracteres.
 */
function isRejectedValue(value: string, isOriginal: boolean): boolean {
    if (!value) return false
    if (EMAIL_MARKERS.test(value) || EMAIL_PATTERN.test(value)) return true
    if (hasPhoneShape(value)) return true
    if (FORBIDDEN_CHARS.test(value)) return true
    if (SCHEME_PATTERN.test(value)) return true
    if (isOriginal) {
        if (SUSPICIOUS_PERCENT.test(value)) return true
        if (INVALID_PERCENT.test(value)) return true
    } else if (value.includes('%')) {
        return true
    }
    return false
}

/**
 * Sanea un valor de campaña/click ID: evalúa el original y hasta 2
 * decodificaciones seguras, rechaza PII/payloads/esquemas, y solo después
 * aplica el allowlist. Si hubo que quitar caracteres devuelve undefined.
 */
export function sanitizeUtmValue(raw: string | null | undefined): string | undefined {
    if (typeof raw !== 'string') return undefined

    const original = stripControlChars(raw).trim()
    if (!original) return undefined

    const variants: string[] = [original]
    let current = original
    for (let i = 0; i < 2; i++) {
        let decoded: string
        try {
            decoded = decodeURIComponent(current)
        } catch {
            break
        }
        if (decoded === current) break
        const cleaned = stripControlChars(decoded)
        variants.push(cleaned)
        current = cleaned
    }

    for (let i = 0; i < variants.length; i++) {
        if (isRejectedValue(variants[i], i === 0)) return undefined
    }

    const candidate = variants[variants.length - 1].trim()
    if (!candidate) return undefined
    if (UTM_ALLOWED_CHARS.test(candidate)) return undefined

    const sanitized = candidate.slice(0, MAX_PARAM_LENGTH).trim()
    if (!sanitized) return undefined
    if (isRejectedValue(sanitized, false)) return undefined
    return sanitized
}

function readParam(params: URLSearchParams, key: string): string | undefined {
    return sanitizeUtmValue(params.get(key))
}

function hostnameOf(url: string): string {
    if (!url) return ''
    try {
        return new URL(url).hostname.slice(0, MAX_REFERRER_LENGTH).toLowerCase()
    } catch {
        return ''
    }
}

function sanitizeHostname(raw: string): string | undefined {
    const cleaned = stripControlChars(raw).trim().toLowerCase()
    if (!cleaned || cleaned.length > MAX_REFERRER_LENGTH) return undefined
    if (EMAIL_MARKERS.test(cleaned) || hasPhoneShape(cleaned)) return undefined

    let host = cleaned
    if (cleaned.includes('://')) {
        host = hostnameOf(cleaned)
        if (!host) return undefined
    }
    if (!host || !/[a-z]/.test(host)) return undefined
    if (!HOSTNAME_PATTERN.test(host)) return undefined
    return host.slice(0, MAX_REFERRER_LENGTH)
}

export function isValidClickId(value: string): boolean {
    return CLICK_ID_PATTERN.test(value) && value === sanitizeUtmValue(value)
}

function readStored(): StoredUtms | null {
    if (typeof window === 'undefined') return null
    let raw: string | null = null
    try {
        raw = window.sessionStorage.getItem(STORAGE_KEY)
        if (!raw) return null
    } catch {
        return null
    }

    const rewrite = (stored: StoredUtms | null) => {
        try {
            if (!stored || Object.keys(stored).length === 0) {
                window.sessionStorage.removeItem(STORAGE_KEY)
            } else {
                const next = JSON.stringify(stored)
                if (next !== raw) window.sessionStorage.setItem(STORAGE_KEY, next)
            }
        } catch {
            // Storage bloqueado: se ignora.
        }
    }

    let parsed: unknown
    try {
        parsed = JSON.parse(raw)
    } catch {
        rewrite(null)
        return null
    }
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
        rewrite(null)
        return null
    }

    const value = parsed as Record<string, unknown>
    const stored: StoredUtms = {}
    for (const key of ['utmSource', 'utmMedium', 'utmCampaign', 'utmContent']) {
        const field = value[key]
        if (typeof field === 'string' && field) {
            const sanitized = sanitizeUtmValue(field)
            if (sanitized) stored[key as keyof StoredUtms] = sanitized
        }
    }
    const referrer = value.referrer
    if (typeof referrer === 'string' && referrer) {
        const sanitizedHost = sanitizeHostname(referrer)
        if (sanitizedHost) stored.referrer = sanitizedHost
    }

    const result = Object.keys(stored).length > 0 ? stored : null
    rewrite(result)
    return result
}

/**
 * Guarda el primer set de UTMs de la sesión. Llamar una vez al cargar la app
 * (antes de cualquier sanitización de la URL).
 */
export function captureUtms(): void {
    if (typeof window === 'undefined') return

    try {
        if (window.sessionStorage.getItem(STORAGE_KEY)) {
            // Limpia/normaliza un storage previo potencialmente envenenado.
            readStored()
            return
        }

        const params = new URLSearchParams(window.location.search)
        const stored: StoredUtms = {
            utmSource: readParam(params, 'utm_source'),
            utmMedium: readParam(params, 'utm_medium'),
            utmCampaign: readParam(params, 'utm_campaign'),
            utmContent: readParam(params, 'utm_content'),
            referrer: sanitizeHostname(hostnameOf(document.referrer)),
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
        referrer: stored?.referrer ?? sanitizeHostname(hostnameOf(document.referrer)) ?? '',
    }
}
