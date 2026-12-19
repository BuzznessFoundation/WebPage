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
    comma: ',',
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

/** Decodifica entidades HTML como hace el parser antes de interpretar la URL. */
function decodeHtmlEntities(value: string): string {
    return value.replace(
        /&(?:#x([0-9a-f]+);?|#(\d+);?|([a-z][a-z0-9]*);|(amp|lt|gt|quot))/gi,
        (
            match,
            hex: string | undefined,
            dec: string | undefined,
            named: string | undefined,
            legacy: string | undefined,
        ) => {
            if (hex !== undefined) return codePointToString(Number.parseInt(hex, 16))
            if (dec !== undefined) return codePointToString(Number.parseInt(dec, 10))
            const name = (named ?? legacy)?.toLowerCase()
            if (name !== undefined) return NAMED_ENTITIES[name] ?? match
            return match
        },
    )
}

function shouldTrimCode(code: number): boolean {
    return code <= 0x20 || code === 0x7f
}

function trimControlsAndSpace(value: string): string {
    const chars = Array.from(value)
    let start = 0
    while (start < chars.length && shouldTrimCode(chars[start].codePointAt(0) ?? 0)) start += 1
    let end = chars.length
    while (end > start && shouldTrimCode(chars[end - 1].codePointAt(0) ?? 0)) end -= 1
    return chars.slice(start, end).join('')
}

/**
 * Normaliza un valor ya decodificado como el parser de URL: recorta controles
 * C0/DEL/espacios iniciales y finales, y elimina tabs y saltos de línea ASCII
 * (que el parser de URL ignora en cualquier posición).
 */
function normalizeDecodedUrlValue(value: string): string {
    return trimControlsAndSpace(value)
        .replaceAll('\t', '')
        .replaceAll('\n', '')
        .replaceAll('\r', '')
        .replace(/^\s+/, '')
}

/**
 * Normaliza un valor de atributo como el parser de HTML y de URL: decodifica
 * entidades HTML una sola vez y luego aplica la normalización de URL.
 */
function normalizeUrlValue(value: string): string {
    return normalizeDecodedUrlValue(decodeHtmlEntities(value))
}

function readAttributeValue(body: string, start: number): string {
    const first = body[start]
    if (first === '"' || first === "'") {
        const end = body.indexOf(first, start + 1)
        return end === -1 ? body.slice(start + 1) : body.slice(start + 1, end)
    }
    const end = body.slice(start).search(/[\s>]/)
    return end === -1 ? body.slice(start) : body.slice(start, start + end)
}

function isJavascriptUrl(value: string): boolean {
    return /^javascript:/i.test(normalizeUrlValue(value))
}

function isJavascriptDecodedUrl(value: string): boolean {
    return /^javascript:/i.test(normalizeDecodedUrlValue(value))
}

function isAsciiWhitespace(char: string | undefined): boolean {
    return char === ' ' || char === '\t' || char === '\n' || char === '\f' || char === '\r'
}

/**
 * Extrae las URLs candidatas de un `srcset` ya decodificado usando el
 * algoritmo WHATWG: la URL se lee hasta ASCII whitespace (un `(` o `,` dentro
 * de la URL es parte de ella, no agrupa candidatos); si la URL termina en
 * comas se recortan y el candidato no lleva descriptores; si no, se consumen
 * los descriptores hasta la próxima coma, respetando paréntesis solo ahí.
 */
function parseSrcsetUrls(value: string): string[] {
    const urls: string[] = []
    let pos = 0
    while (pos < value.length) {
        while (pos < value.length && (isAsciiWhitespace(value[pos]) || value[pos] === ',')) {
            pos += 1
        }
        if (pos >= value.length) break

        let url = ''
        while (pos < value.length && !isAsciiWhitespace(value[pos])) {
            url += value[pos]
            pos += 1
        }

        if (url.endsWith(',')) {
            url = url.replace(/,+$/, '')
            if (url !== '') urls.push(url)
            continue
        }
        if (url !== '') urls.push(url)

        let state: 'in-descriptor' | 'in-parens' | 'after-descriptor' = 'in-descriptor'
        while (pos < value.length) {
            const char = value[pos]
            if (state === 'in-descriptor') {
                if (isAsciiWhitespace(char)) {
                    state = 'after-descriptor'
                    pos += 1
                } else if (char === '(') {
                    state = 'in-parens'
                    pos += 1
                } else if (char === ',') {
                    pos += 1
                    break
                } else {
                    pos += 1
                }
            } else if (state === 'in-parens') {
                if (char === ')') state = 'in-descriptor'
                pos += 1
            } else {
                if (isAsciiWhitespace(char)) {
                    pos += 1
                } else if (char === ',') {
                    pos += 1
                    break
                } else {
                    state = 'in-descriptor'
                }
            }
        }
    }
    return urls
}

function hasJavascriptSrcset(value: string): boolean {
    // El parser HTML decodifica entidades del atributo antes de parsear srcset.
    // Se decodifica una sola vez: las URLs resultantes no se vuelven a decodificar.
    const decoded = decodeHtmlEntities(value)
    for (const url of parseSrcsetUrls(decoded)) {
        if (isJavascriptDecodedUrl(url)) return true
    }
    return false
}

function hasJavascriptUrl(body: string): boolean {
    const attribute = /\b(formaction|srcset|href|src)\s*=\s*/gi
    let match: RegExpExecArray | null
    while ((match = attribute.exec(body)) !== null) {
        const attr = match[1].toLowerCase()
        const start = match.index + match[0].length
        const value = readAttributeValue(body, start)
        if (attr === 'srcset') {
            if (hasJavascriptSrcset(value)) return true
        } else if (isJavascriptUrl(value)) {
            return true
        }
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
