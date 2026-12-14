/**
 * POST /api/lead — persiste un lead en Contentful (content type `lead`).
 *
 * Decisiones de diseño:
 * - La entry se crea SIEMPRE como borrador: no se publica. Un poller externo
 *   lee los drafts (Management API) y los sincroniza; publicar acá expondría
 *   PII en la Delivery API.
 * - Idempotencia atómica: el ID de la entry es determinístico
 *   (`lead-<sha256(idempotencyKey)[:24]>`) y se usa `PUT /entries/{id}`.
 *   Si el ID ya existe, Contentful responde 409 (falta X-Contentful-Version)
 *   y se trata como éxito: no hay lookup previo ni ventana de carrera.
 * - El token de Management API vive SOLO acá (server-side).
 * - Rate limit en memoria por IP: es best-effort. En serverless cada
 *   instancia tiene su propio Map y se resetea en cold start; frena abuso
 *   trivial, no reemplaza un WAF.
 * - Nunca se loguean datos personales: solo prefijo fijo y códigos de estado.
 */

import { createHash } from 'node:crypto'

const CONTENTFUL_API = 'https://api.contentful.com'
const DEFAULT_SPACE_ID = 't6tsl8dyv5xe'
const DEFAULT_ENVIRONMENT = 'master'
const DEFAULT_CONTENT_TYPE = 'lead'
const DEFAULT_LOCALE = 'en-US'

/** Orígenes de producción: siempre permitidos, sin wildcards. */
const PRODUCTION_ORIGINS = new Set(['https://buzzness.cl', 'https://www.buzzness.cl'])
/** Orígenes de desarrollo (vite dev, vite preview y `vercel dev`). */
const DEV_ORIGINS = new Set([
    'http://localhost:3000',
    'http://localhost:5173',
    'http://localhost:4173',
])

/** Un formulario enviado más rápido que esto es un bot. */
const MIN_FORM_AGE_MS = 2_000
/** Tolerancia de reloj entre cliente y servidor para timestamps del cliente. */
const MAX_CLOCK_SKEW_MS = 60_000
/** Tope duro de payload; Content-Length se chequea antes de leer el body. */
const MAX_BODY_BYTES = 32 * 1024
const REQUEST_TIMEOUT_MS = 8_000

/** Best-effort por instancia: 10 envíos cada 10 minutos por IP. */
const RATE_LIMIT_MAX = 10
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1_000

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const CONSENT_VERSION_PATTERN = /^\d{4}-\d{2}-\d{2}$/
const HOSTNAME_PATTERN = /^[a-z0-9.-]{1,200}$/i

const LIMITS = {
    nombre: 120,
    correo: 254,
    whatsapp: 40,
    servicio: 160,
    mensaje: 5_000,
    utm: 200,
    pagina: 300,
    referrer: 200,
    idempotencyKey: 200,
    consentVersion: 20,
} as const

const GENERIC_ERROR = 'No pudimos enviar el mensaje. Intentá de nuevo.'

type HeaderValue = string | string[] | undefined

interface ApiRequest {
    method?: string
    headers: Record<string, HeaderValue>
    body?: unknown
}

interface ApiResponse {
    setHeader(name: string, value: string): void
    status(code: number): ApiResponse
    json(payload: unknown): void
}

interface LeadInput {
    nombre: string
    correo: string
    whatsapp?: string
    servicio?: string
    mensaje: string
    consentVersion: string
    consentAt: string
    utmSource?: string
    utmMedium?: string
    utmCampaign?: string
    utmContent?: string
    pagina?: string
    referrer?: string
    idempotencyKey: string
}

interface ContentfulRequestInit {
    method: string
    headers: Record<string, string>
    body?: string
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function headerValue(headers: Record<string, HeaderValue>, name: string): string | undefined {
    const raw = headers[name] ?? headers[name.toLowerCase()]
    if (Array.isArray(raw)) return raw[0]
    return raw
}

/** Acepta body ya parseado (Vercel) o JSON en string. */
function parseBody(raw: unknown): Record<string, unknown> | null {
    if (typeof raw === 'string') {
        if (!raw.trim() || raw.length > MAX_BODY_BYTES) return null
        try {
            const parsed: unknown = JSON.parse(raw)
            return isRecord(parsed) ? parsed : null
        } catch {
            return null
        }
    }
    return isRecord(raw) ? raw : null
}

/** Campo requerido: string no vacío y dentro del límite. */
function requiredText(value: unknown, max: number): string | null {
    if (typeof value !== 'string') return null
    const trimmed = value.trim()
    if (!trimmed || trimmed.length > max) return null
    return trimmed
}

/** Campo opcional: se descarta si no es string o si excede el límite. */
function optionalText(value: unknown, max: number): string | undefined {
    if (typeof value !== 'string') return undefined
    const trimmed = value.trim()
    if (!trimmed || trimmed.length > max) return undefined
    return trimmed
}

/**
 * `startedAt` en ms desde epoch. Se acepta número o string numérico.
 * Un timestamp futuro dentro del margen de skew se tolera: no hay forma de
 * medir la edad cuando el reloj del cliente va adelantado.
 */
function isValidStartedAt(value: unknown, now: number): boolean {
    let startedAt = Number.NaN
    if (typeof value === 'number') startedAt = value
    else if (typeof value === 'string' && value.trim()) startedAt = Number(value)

    if (!Number.isFinite(startedAt)) return false

    const age = now - startedAt
    if (age >= 0) return age >= MIN_FORM_AGE_MS
    return -age <= MAX_CLOCK_SKEW_MS
}

/** `consentAt` ISO 8601 con desfase de reloj acotado. */
function normalizeConsentAt(value: unknown, now: number): string | null {
    if (typeof value !== 'string') return null
    const timestamp = Date.parse(value)
    if (Number.isNaN(timestamp)) return null
    if (timestamp - now > MAX_CLOCK_SKEW_MS) return null
    return new Date(timestamp).toISOString()
}

function parseIdempotencyKey(value: unknown): string | null {
    const key = optionalText(value, LIMITS.idempotencyKey)
    if (!key || !/^[A-Za-z0-9._-]+$/.test(key)) return null
    return key
}

/**
 * Solo el hostname del referrer: nunca path ni query (pueden contener
 * identificadores de sesión o términos de búsqueda).
 */
function normalizeReferrer(value: unknown): string | undefined {
    const raw = optionalText(value, LIMITS.referrer)
    if (!raw) return undefined

    try {
        const { hostname } = new URL(raw)
        return hostname ? hostname.slice(0, LIMITS.referrer).toLowerCase() : undefined
    } catch {
        // El cliente puede mandar ya un hostname pelado.
        return HOSTNAME_PATTERN.test(raw) ? raw.toLowerCase() : undefined
    }
}

function isAllowedOrigin(origin: string): boolean {
    if (PRODUCTION_ORIGINS.has(origin)) return true
    // En producción no se acepta ningún otro origen (sin wildcards).
    if (process.env.VERCEL_ENV === 'production') return false
    if (DEV_ORIGINS.has(origin)) return true

    try {
        const { hostname } = new URL(origin)
        const vercelUrl = (process.env.VERCEL_URL ?? '').trim().toLowerCase()
        if (vercelUrl && hostname.toLowerCase() === vercelUrl) return true
        // URLs de preview/deploy de Vercel (solo fuera de producción).
        return hostname.endsWith('.vercel.app')
    } catch {
        return false
    }
}

/**
 * IP del cliente para el rate limit. En Vercel el edge setea
 * `x-forwarded-for`; el primer valor es el cliente. Es best-effort: un
 * cliente que controla XFF puede rotarlo, pero eso no evita el honeypot,
 * la validación ni el límite de payload.
 */
function clientIp(req: ApiRequest): string {
    const forwarded = headerValue(req.headers, 'x-forwarded-for')
    if (forwarded) {
        const first = forwarded.split(',')[0]?.trim()
        if (first) return first
    }
    return headerValue(req.headers, 'x-real-ip') ?? 'unknown'
}

const rateBuckets = new Map<string, { count: number; resetAt: number }>()

function consumeRateLimit(ip: string): { allowed: boolean; retryAfter: number } {
    const now = Date.now()
    const bucket = rateBuckets.get(ip)

    if (!bucket || bucket.resetAt <= now) {
        if (rateBuckets.size > 500) {
            for (const [key, value] of rateBuckets) {
                if (value.resetAt <= now) rateBuckets.delete(key)
            }
        }
        rateBuckets.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS })
        return { allowed: true, retryAfter: 0 }
    }

    bucket.count += 1
    if (bucket.count > RATE_LIMIT_MAX) {
        return {
            allowed: false,
            retryAfter: Math.max(1, Math.ceil((bucket.resetAt - now) / 1_000)),
        }
    }
    return { allowed: true, retryAfter: 0 }
}

function entryIdFor(idempotencyKey: string): string {
    const digest = createHash('sha256').update(idempotencyKey).digest('hex')
    return `lead-${digest.slice(0, 24)}`
}

async function contentfulRequest(
    url: string,
    init: ContentfulRequestInit,
): Promise<{ status: number; data: unknown }> {
    const response = await fetch(url, {
        ...init,
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    })
    let data: unknown
    try {
        data = await response.json()
    } catch {
        data = null
    }
    return { status: response.status, data }
}

function entrySysId(data: unknown): string | null {
    if (!isRecord(data) || !isRecord(data.sys)) return null
    const id = data.sys.id
    return typeof id === 'string' && id ? id : null
}

/**
 * Arma los `fields` para la Management API.
 *
 * Verificación real (2026-12-14): aunque el content type `lead` tiene todos
 * los campos `localized: false`, Contentful exige igualmente el mapa por
 * locale (`{ "en-US": valor }`) tanto en POST como en PUT: el body plano
 * responde 422 InvalidEntry ("expected type: Object"). Se usa el locale del
 * entorno (`CONTENTFUL_LOCALE`, default `en-US`).
 */
function buildFields(input: LeadInput, consentimiento: boolean, locale: string, createdAt: string) {
    const fields: Record<string, Record<string, string | boolean>> = {}

    const set = (name: string, value: string | boolean | undefined) => {
        if (value === undefined || value === '') return
        fields[name] = { [locale]: value }
    }

    set('nombre', input.nombre)
    set('correo', input.correo)
    set('whatsapp', input.whatsapp)
    set('servicio', input.servicio)
    set('mensaje', input.mensaje)
    set('consentimiento', consentimiento)
    set('consentVersion', input.consentVersion)
    set('consentAt', input.consentAt)
    set('utmSource', input.utmSource)
    set('utmMedium', input.utmMedium)
    set('utmCampaign', input.utmCampaign)
    set('utmContent', input.utmContent)
    set('pagina', input.pagina)
    set('referrer', input.referrer)
    set('estado', 'new')
    set('createdAt', createdAt)
    set('idempotencyKey', input.idempotencyKey)

    return fields
}

// ---------------------------------------------------------------------------
// Handler
// ---------------------------------------------------------------------------

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
    res.setHeader('Cache-Control', 'no-store')

    if (req.method !== 'POST') {
        res.setHeader('Allow', 'POST')
        res.status(405).json({ ok: false, error: 'Método no permitido.' })
        return
    }

    const origin = headerValue(req.headers, 'origin')
    if (origin && !isAllowedOrigin(origin)) {
        res.status(403).json({ ok: false, error: 'Origen no permitido.' })
        return
    }

    const limit = consumeRateLimit(clientIp(req))
    if (!limit.allowed) {
        res.setHeader('Retry-After', String(limit.retryAfter))
        res.status(429).json({
            ok: false,
            error: 'Demasiados intentos. Esperá unos minutos e intentá de nuevo.',
        })
        return
    }

    const declaredLength = Number(headerValue(req.headers, 'content-length') ?? '')
    if (Number.isFinite(declaredLength) && declaredLength > MAX_BODY_BYTES) {
        res.status(413).json({ ok: false, error: 'Solicitud inválida.' })
        return
    }

    const body = parseBody(req.body)
    if (!body) {
        res.status(400).json({ ok: false, error: 'Solicitud inválida.' })
        return
    }

    // Honeypot: un humano nunca lo completa. Se responde ok y no se persiste,
    // así el bot no recibe señal de que fue detectado.
    const website = typeof body.website === 'string' ? body.website.trim() : ''
    if (website) {
        res.status(200).json({ ok: true })
        return
    }

    const nombre = requiredText(body.nombre, LIMITS.nombre)
    const correo = requiredText(body.correo, LIMITS.correo)
    const mensaje = requiredText(body.mensaje, LIMITS.mensaje)

    if (!nombre || !correo || !mensaje || !EMAIL_PATTERN.test(correo)) {
        res.status(400).json({
            ok: false,
            error: 'Completá nombre, un correo válido y el mensaje.',
        })
        return
    }

    const consentimiento = body.consentimiento === true
    if (!consentimiento) {
        res.status(400).json({
            ok: false,
            error: 'Necesitamos tu consentimiento para responderte.',
        })
        return
    }

    const consentVersion = requiredText(body.consentVersion, LIMITS.consentVersion)
    if (!consentVersion || !CONSENT_VERSION_PATTERN.test(consentVersion)) {
        res.status(400).json({ ok: false, error: 'Solicitud inválida.' })
        return
    }

    const now = Date.now()
    const consentAt = normalizeConsentAt(body.consentAt, now)
    if (!consentAt) {
        res.status(400).json({ ok: false, error: 'Solicitud inválida.' })
        return
    }

    if (!isValidStartedAt(body.startedAt, now)) {
        res.status(400).json({ ok: false, error: 'Solicitud inválida.' })
        return
    }

    const idempotencyKey = parseIdempotencyKey(body.idempotencyKey)
    if (!idempotencyKey) {
        res.status(400).json({ ok: false, error: 'Solicitud inválida.' })
        return
    }

    const input: LeadInput = {
        nombre,
        correo,
        mensaje,
        consentVersion,
        consentAt,
        whatsapp: optionalText(body.whatsapp, LIMITS.whatsapp),
        servicio: optionalText(body.servicio, LIMITS.servicio),
        utmSource: optionalText(body.utmSource, LIMITS.utm),
        utmMedium: optionalText(body.utmMedium, LIMITS.utm),
        utmCampaign: optionalText(body.utmCampaign, LIMITS.utm),
        utmContent: optionalText(body.utmContent, LIMITS.utm),
        pagina: optionalText(body.pagina, LIMITS.pagina),
        referrer: normalizeReferrer(body.referrer),
        idempotencyKey,
    }

    // Solo el nombre server-side documentado; sin fallback a otros nombres.
    const readEnv = (name: string): string | undefined => {
        const value = process.env[name]?.trim()
        return value ? value : undefined
    }
    const token = (readEnv('LEADS_CONTENTFUL_MANAGEMENT_TOKEN') ?? readEnv('CONTENTFUL_MANAGEMENT_TOKEN') ?? '').trim()
    const spaceId = readEnv('LEADS_CONTENTFUL_SPACE_ID') ?? DEFAULT_SPACE_ID
    const environment = readEnv('LEADS_CONTENTFUL_ENVIRONMENT') ?? DEFAULT_ENVIRONMENT
    const contentType = readEnv('LEADS_CONTENTFUL_CONTENT_TYPE') ?? DEFAULT_CONTENT_TYPE
    const locale = readEnv('LEADS_CONTENTFUL_LOCALE') ?? DEFAULT_LOCALE

    if (!token || !spaceId || !environment || !contentType || !locale) {
        console.error('lead: contentful environment is not configured')
        res.status(500).json({ ok: false, error: GENERIC_ERROR })
        return
    }

    const base = `${CONTENTFUL_API}/spaces/${encodeURIComponent(spaceId)}/environments/${encodeURIComponent(environment)}`
    const headers = {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/vnd.contentful.management.v1+json',
    }

    const entryId = entryIdFor(idempotencyKey)
    const createdAt = new Date().toISOString()

    try {
        // PUT create-or-update con ID determinístico. Sin X-Contentful-Version:
        // si la entry ya existe, Contentful responde 409 y se considera éxito.
        const created = await contentfulRequest(`${base}/entries/${encodeURIComponent(entryId)}`, {
            method: 'PUT',
            headers: {
                ...headers,
                'X-Contentful-Content-Type': contentType,
            },
            body: JSON.stringify({ fields: buildFields(input, consentimiento, locale, createdAt) }),
        })

        if (created.status === 409) {
            // Conflicto de versión: la entry ya existe. Idempotencia cumplida.
            res.status(200).json({ ok: true })
            return
        }

        if (created.status < 200 || created.status >= 300) {
            const message =
                created.data && typeof created.data === 'object' && 'message' in created.data
                    ? String((created.data as { message?: unknown }).message ?? '')
                    : ''
            const diag = `${created.status} ${message} space=${spaceId} env=${environment} type=${contentType}`.trim()
            console.error('lead: contentful entry write failed', diag.slice(0, 200))
            res.setHeader('X-Bz-Diag', diag.slice(0, 200))
            res.status(502).json({ ok: false, error: GENERIC_ERROR })
            return
        }

        if (entrySysId(created.data) === null) {
            console.error('lead: contentful entry write returned no sys.id')
            res.status(502).json({ ok: false, error: GENERIC_ERROR })
            return
        }

        res.status(200).json({ ok: true })
    } catch (error) {
        // Solo el tipo de error: nunca body, campos ni valores del lead.
        console.error(
            'lead: contentful request error',
            error instanceof Error ? error.name : 'unknown',
        )
        res.status(502).json({ ok: false, error: GENERIC_ERROR })
    }
}
