/**
 * Upsert idempotente de content types vía PlainClientAPI.
 *
 * Se extrajo del script de setup para poder testearlo con un `apiAdapter`
 * falso sin tocar Contentful (ver scripts/smoke/contentful-smoke.ts).
 *
 * Regla de seguridad: nunca se cambia la localización, el tipo ni `required`
 * de un campo existente; solo su nombre visible. Cambiar esos atributos sobre
 * un content type con entradas puede bloquear la publicación. Los campos
 * nuevos se agregan tal cual el definition (todos `localized: false`).
 */

import type { ContentTypeProps, PlainClientAPI } from 'contentful-management'

export interface FieldDef {
    id: string
    name: string
    type: string
    required: boolean
    localized: boolean
    items?: { type: string }
}

export interface ContentfulTarget {
    spaceId: string
    environmentId: string
}

export interface ContentTypeDef {
    name: string
    id: string
    displayField: string
    fields: FieldDef[]
}

export function isNotFound(error: unknown): boolean {
    if (typeof error !== 'object' || error === null) return false
    const value = error as { name?: unknown; sys?: { id?: unknown } }
    return value.name === 'NotFound' || value.sys?.id === 'NotFound'
}

export function mergeFields(existing: FieldDef[], desired: FieldDef[]): FieldDef[] {
    const desiredById = new Map(desired.map((field) => [field.id, field]))
    const merged = existing.map((field) => {
        const want = desiredById.get(field.id)
        return want ? { ...field, name: want.name } : field
    })
    const present = new Set(existing.map((field) => field.id))
    for (const want of desired) {
        if (!present.has(want.id)) merged.push(want)
    }
    return merged
}

export async function upsertContentType(
    client: PlainClientAPI,
    target: ContentfulTarget,
    def: ContentTypeDef,
): Promise<'created' | 'updated'> {
    const params = {
        spaceId: target.spaceId,
        environmentId: target.environmentId,
        contentTypeId: def.id,
    }

    let existing: ContentTypeProps | null = null
    try {
        existing = await client.contentType.get(params)
    } catch (error) {
        if (!isNotFound(error)) throw error
    }

    const desiredFields = def.fields as unknown as ContentTypeProps['fields']

    if (!existing) {
        const created = await client.contentType.createWithId(params, {
            name: def.name,
            displayField: def.displayField,
            fields: desiredFields,
        })
        await client.contentType.publish(params, created)
        return 'created'
    }

    const merged: ContentTypeProps = {
        ...existing,
        name: def.name,
        displayField: def.displayField,
        fields: mergeFields(
            existing.fields as unknown as FieldDef[],
            def.fields,
        ) as unknown as ContentTypeProps['fields'],
    }

    const updated = await client.contentType.update(params, merged)
    await client.contentType.publish(params, updated)
    return 'updated'
}
