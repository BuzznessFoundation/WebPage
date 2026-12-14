/**
 * Smoke test sin red para el pipeline de leads.
 *
 * Usa un `apiAdapter` falso de contentful-management para verificar que las
 * llamadas siguen el contrato del PlainClientAPI (getMany/update/delete/
 * unpublish, contentType.get/update/createWithId) y que los campos viajan
 * planos. El typecheck de `tsconfig.api.json` (que incluye `scripts`) detecta
 * si se vuelve a usar una API inexistente como `entry.isPublished()`.
 *
 * Run: npm run smoke
 */

import assert from 'node:assert/strict'
import { createClient } from 'contentful-management'
import type { ContentTypeProps, EntryProps } from 'contentful-management'
import {
    deleteEntry,
    findExpired,
    isPublished,
    readLeadField,
    runCleanup,
    type CleanupConfig,
} from '../cleanup-leads'
import { upsertContentType, type ContentTypeDef, type FieldDef } from '../lib/contentful-upsert'

interface AdapterCall {
    entityType: string
    action: string
    params: Record<string, unknown>
    payload?: unknown
}

const calls: AdapterCall[] = []
let entryState: EntryProps[] = []
let contentTypeState: ContentTypeProps | null = null

function notFound(): unknown {
    return { name: 'NotFound', sys: { id: 'NotFound', type: 'Error' } }
}

function makeEntry(
    id: string,
    fields: Record<string, unknown>,
    publishedVersion?: number,
): EntryProps {
    return {
        sys: {
            type: 'Entry',
            id,
            version: 5,
            publishedVersion,
            space: { sys: { type: 'Link', linkType: 'Space', id: 'space' } },
            environment: { sys: { type: 'Link', linkType: 'Environment', id: 'master' } },
            contentType: { sys: { type: 'Link', linkType: 'ContentType', id: 'lead' } },
            createdAt: '2026-01-01T00:00:00.000Z',
            updatedAt: '2026-01-01T00:00:00.000Z',
        },
        fields,
        metadata: { tags: [] },
    } as unknown as EntryProps
}

function makeContentType(fields: FieldDef[]): ContentTypeProps {
    return {
        sys: {
            type: 'ContentType',
            id: 'lead',
            version: 2,
            space: { sys: { type: 'Link', linkType: 'Space', id: 'space' } },
            environment: { sys: { type: 'Link', linkType: 'Environment', id: 'master' } },
            createdAt: '2026-01-01T00:00:00.000Z',
            updatedAt: '2026-01-01T00:00:00.000Z',
        },
        name: 'Lead',
        displayField: 'nombre',
        description: '',
        fields: fields as unknown as ContentTypeProps['fields'],
    } as unknown as ContentTypeProps
}

/**
 * Adaptador falso: implementa sólo las operaciones que usan los scripts.
 * `payload` llega crudo (el endpoint REST real quita `sys` antes del PUT).
 */
const apiAdapter = {
    async makeRequest(options: AdapterCall): Promise<unknown> {
        calls.push(options)
        const { entityType, action } = options
        const params = options.params ?? {}

        if (entityType === 'Entry') {
            if (action === 'getMany') {
                return { total: entryState.length, limit: 100, skip: 0, items: entryState }
            }
            if (action === 'update') {
                const payload = options.payload as EntryProps
                const id = String(params.entryId)
                const updated = makeEntry(id, payload.fields, payload.sys.publishedVersion)
                entryState = entryState.map((entry) => (entry.sys.id === id ? updated : entry))
                return updated
            }
            if (action === 'publish' || action === 'unpublish') {
                return entryState.find((entry) => entry.sys.id === params.entryId) ?? null
            }
            if (action === 'delete') {
                entryState = entryState.filter((entry) => entry.sys.id !== params.entryId)
                return undefined
            }
            throw new Error(`entry/${action} no soportado en el smoke test`)
        }

        if (entityType === 'ContentType') {
            if (action === 'get') {
                if (!contentTypeState) throw notFound()
                return contentTypeState
            }
            if (action === 'createWithId') {
                contentTypeState = makeContentType((options.payload as ContentTypeProps).fields)
                return contentTypeState
            }
            if (action === 'update') {
                contentTypeState = options.payload as ContentTypeProps
                return contentTypeState
            }
            if (action === 'publish') {
                return contentTypeState
            }
            throw new Error(`contentType/${action} no soportado en el smoke test`)
        }

        throw new Error(`entityType ${entityType} no soportado en el smoke test`)
    },
}

const client = createClient({
    accessToken: 'smoke-token',
    // El Adapter real tiene overloads por acción; el fake sólo necesita la
    // forma en runtime. El typecheck de las llamadas de los scripts es lo que
    // protege contra APIs inexistentes.
    apiAdapter: apiAdapter as never,
})

const cfg: CleanupConfig = {
    spaceId: 'space',
    environmentId: 'master',
    contentType: 'lead',
    locale: 'en-US',
}

const now = Date.now()
const oldIso = new Date(now - 400 * 24 * 60 * 60 * 1_000).toISOString()
const recentIso = new Date(now - 5 * 24 * 60 * 60 * 1_000).toISOString()
const cutoff = now - 365 * 24 * 60 * 60 * 1_000

// 1) Lectura plana + fallback a wrapper localizado + fecha inválida omitida.
entryState = [
    makeEntry('old-flat', { createdAt: oldIso, nombre: 'Viejo' }),
    makeEntry('old-wrapped', { createdAt: { 'en-US': oldIso }, nombre: 'Viejo 2' }),
    makeEntry('recent', { createdAt: recentIso, nombre: 'Nuevo' }),
    makeEntry('no-date', { nombre: 'Sin fecha' }),
]

const expired = await findExpired(client, cfg, cutoff)
assert.equal(expired.total, 4)
assert.equal(expired.expired.length, 2)
assert.equal(expired.skipped, 1)
assert.equal(readLeadField(entryState[0], 'createdAt', 'en-US'), oldIso)
assert.equal(readLeadField(entryState[1], 'createdAt', 'en-US'), oldIso)

// 2) Anonimización: update plano, PII borrada, consentimiento conservado.
entryState = [
    makeEntry('anonymize-me', {
        createdAt: oldIso,
        nombre: 'Ana',
        correo: 'ana@example.cl',
        mensaje: 'hola',
        whatsapp: '+56911111111',
        consentimiento: true,
        consentVersion: '2026-12-14',
        consentAt: oldIso,
        estado: 'new',
    }),
]
calls.length = 0
const anonymized = await runCleanup(client, cfg, cutoff, { apply: true, remove: false })
assert.equal(anonymized.processed, 1)

const updateCall = calls.find(
    (call) => call.entityType === 'Entry' && call.action === 'update',
)
assert.ok(updateCall)
const updateFields = (updateCall.payload as EntryProps).fields
assert.deepEqual(updateFields.nombre, { 'en-US': '[eliminado por retención]' })
assert.deepEqual(updateFields.correo, { 'en-US': 'anonimizado@example.invalid' })
assert.ok(!('whatsapp' in updateFields))
const preservedVersion =
    typeof updateFields.consentVersion === 'string'
        ? updateFields.consentVersion
        : (updateFields.consentVersion as Record<string, unknown> | undefined)?.['en-US']
const preservedAt =
    typeof updateFields.consentAt === 'string'
        ? updateFields.consentAt
        : (updateFields.consentAt as Record<string, unknown> | undefined)?.['en-US']
assert.equal(preservedVersion, '2026-12-14')
assert.equal(preservedAt, oldIso)
// Los campos redactados sí deben viajar con wrapper (Contentful 422 verificado).
assert.deepEqual(updateFields.nombre, { 'en-US': '[eliminado por retención]' })
assert.deepEqual(updateFields.correo, { 'en-US': 'anonimizado@example.invalid' })

// 3) Delete: un entry publicado se despublica antes de borrarse.
entryState = [makeEntry('published', { createdAt: oldIso }, 1)]
calls.length = 0
assert.ok(isPublished(entryState[0]))
await deleteEntry(client, cfg, entryState[0])
assert.deepEqual(
    calls.map((call) => call.action),
    ['unpublish', 'delete'],
)
assert.equal(entryState.length, 0)

// 4) Upsert de content type: existente → update + publish (idempotente).
const nombreField: FieldDef = {
    id: 'nombre',
    name: 'Nombre',
    type: 'Symbol',
    required: true,
    localized: false,
}
const legacyField: FieldDef = {
    id: 'legacy',
    name: 'Legacy',
    type: 'Symbol',
    required: false,
    localized: false,
}
const consentVersionField: FieldDef = {
    id: 'consentVersion',
    name: 'Consent Version',
    type: 'Symbol',
    required: false,
    localized: false,
}
const def: ContentTypeDef = {
    name: 'Lead',
    id: 'lead',
    displayField: 'nombre',
    fields: [nombreField, consentVersionField],
}

contentTypeState = makeContentType([nombreField, legacyField])
calls.length = 0
assert.equal(await upsertContentType(client, cfg, def), 'updated')
assert.equal(await upsertContentType(client, cfg, def), 'updated')
const updates = calls.filter((call) => call.action === 'update')
assert.equal(updates.length, 2)
assert.equal(calls.filter((call) => call.action === 'createWithId').length, 0)
const mergedIds = (updates[0].payload as ContentTypeProps).fields.map((field) => field.id)
assert.deepEqual(mergedIds, ['nombre', 'legacy', 'consentVersion'])

// 5) Upsert: content type inexistente → createWithId + publish.
contentTypeState = null
calls.length = 0
assert.equal(await upsertContentType(client, cfg, def), 'created')
assert.deepEqual(
    calls.map((call) => call.action),
    ['get', 'createWithId', 'publish'],
)

console.log('smoke ok: cleanup plano + anonimización + delete + upsert de content type')
