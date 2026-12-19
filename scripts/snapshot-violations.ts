/**
 * Patrones prohibidos dentro del `#root` renderizado (prerender del body).
 *
 * Se detectan, no se corrigen: limpiar con regex da falsa sensación de control
 * (no cubre `on*`, `javascript:`, `<iframe>`, `<object>`, `srcdoc`, etc.). Si
 * algo de esto aparece, el render cambió y hay que revisarlo en el origen.
 *
 * Módulo puro (sin `main()` ni efectos) para poder testear las reglas sin
 * levantar Chromium/servidor.
 */
export interface SnapshotViolation {
    label: string
    matches: (body: string) => boolean
}

const NAMED_ENTITIES: Record<string, string> = {
    tab: '\t',
    newline: '\n',
    colon: ':',
    amp: '&',
    quot: '"',
    apos: "'",
    lt: '<',
    gt: '>',
    nbsp: '\u00a0',
}

function codePointToString(codePoint: number): string {
    if (
        !Number.isFinite(codePoint) ||
        codePoint <= 0 ||
        codePoint > 0x10ffff ||
        (codePoint >= 0xd800 && codePoint <= 0xdfff)
    ) {
        return '\ufffd'
    }
    return String.fromCodePoint(codePoint)
}

/** Decodifica entidades HTML como hace el parser antes de interpretar el href. */
function decodeHtmlEntities(value: string): string {
    return value.replace(
        /&(?:#x([0-9a-f]+)|#(\d+)|([a-z][a-z0-9]*));?/gi,
        (match, hex: string | undefined, dec: string | undefined, name: string | undefined) => {
            if (hex !== undefined) return codePointToString(Number.parseInt(hex, 16))
            if (dec !== undefined) return codePointToString(Number.parseInt(dec, 10))
            if (name !== undefined) {
                return NAMED_ENTITIES[name.toLowerCase()] ?? match
            }
            return match
        },
    )
}

function trimC0AndSpace(value: string): string {
    const chars = Array.from(value)
    let start = 0
    while (start < chars.length && (chars[start].codePointAt(0) ?? 0) <= 0x20) start += 1
    let end = chars.length
    while (end > start && (chars[end - 1].codePointAt(0) ?? 0) <= 0x20) end -= 1
    return chars.slice(start, end).join('')
}

/**
 * Normaliza un valor de atributo como el parser de URL: decodifica entidades
 * HTML, recorta controles C0/espacios iniciales y finales, y elimina tabs y
 * saltos de línea ASCII (que el parser de URL ignora en cualquier posición).
 */
function normalizeUrlValue(value: string): string {
    return trimC0AndSpace(decodeHtmlEntities(value))
        .replaceAll('\t', '')
        .replaceAll('\n', '')
        .replaceAll('\r', '')
        .replace(/^\s+/, '')
}

function hasJavascriptUrl(body: string): boolean {
    const attribute = /\b(?:href|src)\s*=\s*/gi
    let match: RegExpExecArray | null
    while ((match = attribute.exec(body)) !== null) {
        const start = match.index + match[0].length
        const first = body[start]
        let value: string
        if (first === '"' || first === "'") {
            const end = body.indexOf(first, start + 1)
            value = end === -1 ? body.slice(start + 1) : body.slice(start + 1, end)
        } else {
            const end = body.slice(start).search(/[\s>]/)
            value = end === -1 ? body.slice(start) : body.slice(start, start + end)
        }
        if (/^javascript:/i.test(normalizeUrlValue(value))) return true
    }
    return false
}

export const SNAPSHOT_VIOLATIONS: SnapshotViolation[] = [
    { label: '<script>', matches: (body) => /<script\b/i.test(body) },
    {
        label: 'atributo de evento inline (on*="")',
        matches: (body) => /\son[a-z]+\s*=/i.test(body),
    },
    { label: 'javascript: en href/src', matches: hasJavascriptUrl },
    { label: 'data-seo= (head filtrado al body)', matches: (body) => /data-seo\s*=/i.test(body) },
]

export function findSnapshotViolations(body: string): string[] {
    return SNAPSHOT_VIOLATIONS.filter(({ matches }) => matches(body)).map(({ label }) => label)
}
