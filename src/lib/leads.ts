/**
 * Envío del formulario de contacto hacia la Vercel Function `api/lead.ts`.
 *
 * Misma origen (`/api/lead`), así que no hay CORS: el navegador no conoce
 * ningún token. El token de Contentful vive únicamente en el handler.
 *
 * Idempotencia: la clave se deriva del contenido del formulario (hash no
 * criptográfico, solo para detectar cambios). Un reintento con el mismo
 * payload reusa la clave y no duplica; cualquier edición del formulario
 * genera una clave nueva. El `consentAt` debe ser estable entre reintentos:
 * los formularios lo capturan una vez por intento.
 *
 * Seguridad: acá solo viaja lo que el usuario escribió.
 */

export interface LeadPayload {
    nombre: string
    correo: string
    whatsapp?: string
    servicio?: string
    mensaje: string
    consentimiento: boolean
    /** Fecha de la versión de la política aceptada (PRIVACY_VERSION). */
    consentVersion: string
    /** ISO 8601 del momento en que se otorgó el consentimiento. */
    consentAt: string
    utmSource?: string
    utmMedium?: string
    utmCampaign?: string
    utmContent?: string
    pagina?: string
    referrer?: string
    /** ms desde epoch; el servidor rechaza envíos de menos de 2 s. */
    startedAt: number
    /** Honeypot: un humano lo deja vacío. */
    website?: string
}

export interface LeadResult {
    ok: boolean
    error?: string
}

const ENDPOINT = '/api/lead'

const FALLBACK_ERROR = 'No pudimos enviar el mensaje. Intentá de nuevo en unos segundos.'

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/**
 * Clave de idempotencia. `crypto.randomUUID` requiere contexto seguro
 * (https/localhost); el fallback evita romper en un preview servido por http.
 */
function createIdempotencyKey(): string {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
        return crypto.randomUUID()
    }
    return `lead-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

/**
 * Huella estable del payload (dos pasadas FNV-1a de 32 bits). No es un hash
 * criptográfico: solo detecta si el formulario cambió entre dos envíos.
 * No se persiste ni se envía; vive en memoria del módulo.
 */
function fingerprint(payload: LeadPayload): string {
    const input = [
        payload.nombre,
        payload.correo,
        payload.whatsapp ?? '',
        payload.servicio ?? '',
        payload.mensaje,
        String(payload.consentimiento),
        payload.consentVersion,
        payload.consentAt,
        payload.utmSource ?? '',
        payload.utmMedium ?? '',
        payload.utmCampaign ?? '',
        payload.utmContent ?? '',
        payload.pagina ?? '',
        payload.referrer ?? '',
        String(payload.startedAt),
        payload.website ?? '',
    ].join('\u0000')

    let h1 = 0x811c9dc5
    let h2 = 0x1000193
    for (let i = 0; i < input.length; i += 1) {
        const code = input.charCodeAt(i)
        h1 = Math.imul(h1 ^ code, 0x01000193)
        h2 = Math.imul(h2 ^ code, 0x85ebca6b)
    }

    return (
        input.length.toString(16) +
        (h1 >>> 0).toString(16).padStart(8, '0') +
        (h2 >>> 0).toString(16).padStart(8, '0')
    )
}

interface PreviousSubmission {
    fingerprint: string
    key: string
}

/** Último intento, para reusar la clave solo si el payload no cambió. */
let previousSubmission: PreviousSubmission | null = null

export async function submitLead(payload: LeadPayload): Promise<LeadResult> {
    const currentFingerprint = fingerprint(payload)
    const idempotencyKey =
        previousSubmission?.fingerprint === currentFingerprint
            ? previousSubmission.key
            : createIdempotencyKey()

    previousSubmission = { fingerprint: currentFingerprint, key: idempotencyKey }

    try {
        const response = await fetch(ENDPOINT, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ...payload, idempotencyKey }),
        })

        const data: unknown = await response.json().catch(() => null)
        if (response.ok && isRecord(data) && data.ok === true) return { ok: true }

        const error = isRecord(data) && typeof data.error === 'string' ? data.error : undefined
        return { ok: false, error: error ?? FALLBACK_ERROR }
    } catch {
        return { ok: false, error: FALLBACK_ERROR }
    }
}
