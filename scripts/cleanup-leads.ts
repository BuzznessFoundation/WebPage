/**
 * Retención de leads — anonimiza o elimina entries `lead` más antiguas que
 * LEAD_RETENTION_MONTHS (12 meses), usando la Management API.
 *
 * Uso (manual o cron del operador, NUNCA automático en el build):
 *   npm run leads:cleanup                 # dry-run: cuenta qué haría y sale
 *   npm run leads:cleanup -- --apply      # anonimiza
 *   npm run leads:cleanup -- --apply --delete  # borra la entry completa
 *
 * El content type `lead` NO es localizado: los campos se leen y escriben
 * planos (`entry.fields.nombre`). El fallback a wrapper (`{ "en-US": ... }`)
 * existe solo por si alguien localizara el CT en el futuro.
 *
 * La anonimización conserva la evidencia mínima de consentimiento
 * (consentVersion/consentAt) y borra nombre, correo, mensaje, WhatsApp y
 * atribución. Los leads NUNCA se publican: el poller lee drafts.
 *
 * Requiere CONTENTFUL_MANAGEMENT_ACCESS_TOKEN (o CONTENTFUL_MANAGEMENT_TOKEN)
 * y CONTENTFUL_SPACE_ID / CONTENTFUL_ENVIRONMENT en .env.local.
 *
 * Sin PII en logs: solo fechas, conteos y el nombre/tipo del error.
 */

import { createClient } from 'contentful-management'
import type { EntryProps, PlainClientAPI } from 'contentful-management'
import { config } from 'dotenv'
import { resolve } from 'path'
import { pathToFileURL } from 'node:url'
import { LEAD_RETENTION_MONTHS } from '../src/lib/privacy'

export interface CleanupConfig {
    spaceId: string
    environmentId: string
    contentType: string
    locale: string
}

export interface CleanupResult {
    total: number
    expired: number
    skipped: number
    processed: number
}

const DEFAULT_PAGE_SIZE = 100

/** Campos con PII que la anonimización borra. */
const PII_FIELDS = [
    'whatsapp',
    'servicio',
    'utmSource',
    'utmMedium',
    'utmCampaign',
    'utmContent',
    'pagina',
    'referrer',
]

const REDACTED = '[eliminado por retención]'
const REDACTED_EMAIL = 'anonimizado@example.invalid'

/**
 * Lee un campo del entry aceptando las dos formas posibles: valor directo
 * (plano) o mapa por locale. En este espacio Contentful guarda mapa por
 * locale aunque el CT tenga `localized: false`.
 */
export function readLeadField(entry: EntryProps, name: string, locale: string): unknown {
    const raw = entry.fields?.[name]
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
        return (raw as Record<string, unknown>)[locale]
    }
    return raw
}

/** true si el entry está publicado (Contentful rechaza borrar publicados). */
export function isPublished(entry: EntryProps): boolean {
    return typeof entry.sys.publishedVersion === 'number'
}

export async function findExpired(
    client: PlainClientAPI,
    cfg: CleanupConfig,
    cutoff: number,
    pageSize = DEFAULT_PAGE_SIZE,
): Promise<{ expired: EntryProps[]; skipped: number; total: number }> {
    const expired: EntryProps[] = []
    let skipped = 0
    let total: number | undefined
    let skip = 0

    for (;;) {
        const page = await client.entry.getMany({
            spaceId: cfg.spaceId,
            environmentId: cfg.environmentId,
            query: { content_type: cfg.contentType, limit: pageSize, skip },
        })

        total = page.total
        for (const item of page.items) {
            const createdAt = Date.parse(String(readLeadField(item, 'createdAt', cfg.locale) ?? ''))
            if (Number.isNaN(createdAt)) {
                // Sin fecha válida no se toca: evita borrar por accidente.
                skipped += 1
                continue
            }
            if (createdAt < cutoff) expired.push(item)
        }

        if (page.items.length < pageSize) break
        skip += pageSize
    }

    return { expired, skipped, total: total ?? expired.length }
}

/** Anonimiza: escribe mapa por locale, conserva consentimiento y metadata. */
export async function anonymizeEntry(
    client: PlainClientAPI,
    cfg: CleanupConfig,
    entry: EntryProps,
): Promise<void> {
    entry.fields.nombre = { [cfg.locale]: REDACTED }
    entry.fields.correo = { [cfg.locale]: REDACTED_EMAIL }
    entry.fields.mensaje = { [cfg.locale]: REDACTED }
    entry.fields.estado = { [cfg.locale]: 'anonymized' }

    for (const field of PII_FIELDS) {
        delete entry.fields[field]
    }

    const params = { spaceId: cfg.spaceId, environmentId: cfg.environmentId, entryId: entry.sys.id }
    const updated = await client.entry.update(params, entry)

    // Si estaba publicado, republicar para que la Delivery API deje de
    // servir los datos personales. Los leads nuevos son drafts.
    if (isPublished(entry)) {
        await client.entry.publish(params, updated)
    }
}

/** Borra: si está publicado, primero unpublish (Contentful rechaza si no). */
export async function deleteEntry(
    client: PlainClientAPI,
    cfg: CleanupConfig,
    entry: EntryProps,
): Promise<void> {
    const params = { spaceId: cfg.spaceId, environmentId: cfg.environmentId, entryId: entry.sys.id }

    if (isPublished(entry)) {
        await client.entry.unpublish(params, entry)
    }
    await client.entry.delete(params)
}

export async function runCleanup(
    client: PlainClientAPI,
    cfg: CleanupConfig,
    cutoff: number,
    options: { apply: boolean; remove: boolean; pageSize?: number },
): Promise<CleanupResult> {
    const { expired, skipped, total } = await findExpired(client, cfg, cutoff, options.pageSize)
    const result: CleanupResult = { total, expired: expired.length, skipped, processed: 0 }

    if (!options.apply) return result

    for (const entry of expired) {
        if (options.remove) {
            await deleteEntry(client, cfg, entry)
        } else {
            await anonymizeEntry(client, cfg, entry)
        }
        result.processed += 1
    }

    return result
}

/**
 * Formato de error para logs: nombre de la clase y status HTTP si existe.
 * Nunca se loguea `message`: puede incluir datos del entry.
 */
function describeError(error: unknown): string {
    if (!(error instanceof Error)) return 'unknown'
    const status = (error as { status?: unknown }).status
    return typeof status === 'number' ? `${error.name} status=${status}` : error.name
}

async function main() {
    config({ path: resolve('.env.local') })

    const spaceId = process.env.CONTENTFUL_SPACE_ID
    const environmentId = process.env.CONTENTFUL_ENVIRONMENT ?? 'master'
    const contentType = process.env.CONTENTFUL_CONTENT_TYPE ?? 'lead'
    const locale = process.env.CONTENTFUL_LOCALE ?? 'en-US'
    const token =
        process.env.CONTENTFUL_MANAGEMENT_ACCESS_TOKEN ??
        process.env.CONTENTFUL_MANAGEMENT_TOKEN ??
        ''

    if (!spaceId || !token) {
        console.error(
            'Faltan CONTENTFUL_SPACE_ID o CONTENTFUL_MANAGEMENT_ACCESS_TOKEN (ver .env.local).',
        )
        process.exit(1)
    }

    const args = new Set(process.argv.slice(2))
    const apply = args.has('--apply')
    const remove = args.has('--delete')

    const client = createClient({ accessToken: token })
    const cfg: CleanupConfig = { spaceId, environmentId, contentType, locale }

    const cutoff = new Date()
    cutoff.setMonth(cutoff.getMonth() - LEAD_RETENTION_MONTHS)

    console.log(`Space: ${spaceId} | Environment: ${environmentId} | Content type: ${contentType}`)
    console.log(`Retención: ${LEAD_RETENTION_MONTHS} meses (corte ${cutoff.toISOString()})`)

    const result = await runCleanup(client, cfg, cutoff.getTime(), { apply, remove })

    console.log(`Leads totales: ${result.total}`)
    console.log(`Leads vencidos: ${result.expired}`)
    if (result.skipped > 0) {
        console.log(`Leads sin createdAt válido (omitidos): ${result.skipped}`)
    }

    if (!apply) {
        console.log('\nDry-run: no se modificó nada. Repetí con --apply para ejecutar.')
        return
    }

    console.log(`\n${remove ? 'Eliminados' : 'Anonimizados'}: ${result.processed}`)
}

const invokedDirectly =
    process.argv[1] !== undefined &&
    import.meta.url === pathToFileURL(resolve(process.argv[1])).href

if (invokedDirectly) {
    main().catch((error: unknown) => {
        console.error('Error:', describeError(error))
        process.exit(1)
    })
}
