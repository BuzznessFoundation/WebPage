import { Fragment, type ReactNode } from 'react'

/**
 * Renderer Markdown mínimo y seguro para el `body` de los posts de Contentful.
 *
 * Construye elementos React explícitamente a partir de texto plano. NO
 * interpreta HTML crudo: cualquier etiqueta HTML presente en el contenido se
 * renderiza como texto literal. Por eso no se usa `dangerouslySetInnerHTML`,
 * que permitiría inyectar nodos desde un CMS externo.
 *
 * Soporta: encabezados (#, ##, ###), párrafos, **negrita**, *énfasis*,
 * `código inline`, listas con viñetas y numeradas, blockquotes, links
 * [texto](url) (http/https externos, o internos relativos que empiezan con un
 * único `/`), fenced code blocks (```) y tablas GFM.
 */

const SAFE_URL = /^https?:\/\//
// Un único `/` inicial (excluye `//host`); se rechazan además `\` y
// caracteres de control para evitar variantes tipo `/\host`.
const SAFE_INTERNAL = /^\/(?!\/)/

const MAX_EMPHASIS_DEPTH = 16
const MAX_EMPHASIS_MATCHES = 2000

function isSafeInternalUrl(url: string): boolean {
    if (!SAFE_INTERNAL.test(url)) return false
    for (let idx = 0; idx < url.length; idx++) {
        const code = url.charCodeAt(idx)
        if (url[idx] === '\\' || code <= 0x1f || code === 0x7f) return false
    }
    return true
}

interface InlineText {
    type: 'text'
    value: string
}

interface InlineCode {
    type: 'code'
    value: string
}

interface InlineLink {
    type: 'link'
    label: string
    url: string
    external: boolean
}

interface InlineDelimiter {
    type: 'delimiter'
    length: number
    originalLength: number
    canOpen: boolean
    canClose: boolean
}

type InlineToken = InlineText | InlineCode | InlineLink | InlineDelimiter

interface InlineMatch {
    openIdx: number
    closeIdx: number
    type: 'em' | 'strong'
}

/**
 * Tokeniza el texto inline. Los runs de `*` de 1–3 forman delimitadores
 * potenciales; los de 4 o más quedan literales (`****` no abre énfasis).
 * Código inline y links se tratan como atómicos.
 */
function tokenizeInline(text: string): InlineToken[] {
    const tokens: InlineToken[] = []
    let buffer = ''
    let i = 0
    let skipLinkSearchUntil = 0
    let nextStop: number[] | null = null

    const flush = () => {
        if (buffer !== '') {
            tokens.push({ type: 'text', value: buffer })
            buffer = ''
        }
    }

    // Próximo `)` o whitespace desde cada posición, precomputado una sola vez
    // para que cada intento de link sea O(1) amortizado (sin escanear a EOF).
    const getNextStop = (start: number): number => {
        if (nextStop === null) {
            nextStop = new Array<number>(text.length + 1)
            nextStop[text.length] = text.length
            for (let j = text.length - 1; j >= 0; j -= 1) {
                const ch = text[j]
                nextStop[j] = ch === ')' || /\s/.test(ch) ? j : nextStop[j + 1]
            }
        }
        return nextStop[start]
    }

    while (i < text.length) {
        const char = text[i]

        if (char === '`') {
            const end = text.indexOf('`', i + 1)
            if (end > i + 1) {
                flush()
                tokens.push({ type: 'code', value: text.slice(i + 1, end) })
                i = end + 1
                continue
            }
        }

        if (char === '[' && i >= skipLinkSearchUntil) {
            const closeLabel = text.indexOf(']', i + 1)
            if (closeLabel === -1) {
                // No hay `]` en el resto: ningún `[` posterior puede formar link.
                skipLinkSearchUntil = text.length + 1
            } else if (closeLabel > i + 1 && text[closeLabel + 1] === '(') {
                const urlStart = closeLabel + 2
                const stop = getNextStop(urlStart)
                if (stop > urlStart && text[stop] === ')') {
                    flush()
                    const label = text.slice(i + 1, closeLabel)
                    const url = text.slice(urlStart, stop)
                    if (SAFE_URL.test(url)) {
                        tokens.push({ type: 'link', label, url, external: true })
                    } else if (isSafeInternalUrl(url)) {
                        tokens.push({ type: 'link', label, url, external: false })
                    } else {
                        tokens.push({ type: 'text', value: text.slice(i, stop + 1) })
                    }
                    i = stop + 1
                    continue
                }
                skipLinkSearchUntil = stop === text.length ? text.length + 1 : closeLabel + 1
            } else {
                skipLinkSearchUntil = closeLabel + 1
            }
        }

        if (char === '*') {
            let end = i
            while (end < text.length && text[end] === '*') end += 1
            const length = end - i
            flush()
            if (length > 3) {
                tokens.push({ type: 'text', value: text.slice(i, end) })
            } else {
                const prev = i > 0 ? text[i - 1] : ''
                const next = end < text.length ? text[end] : ''
                tokens.push({
                    type: 'delimiter',
                    length,
                    originalLength: length,
                    canOpen: next !== '' && !/\s/.test(next),
                    canClose: prev !== '' && !/\s/.test(prev),
                })
            }
            i = end
            continue
        }

        buffer += char
        i += 1
    }

    flush()
    return tokens
}

function canMatchEmphasis(opener: InlineDelimiter, closer: InlineDelimiter): boolean {
    // Regla de 3 de CommonMark: si alguno de los runs puede abrir y cerrar a
    // la vez, no se emparejan longitudes cuya suma sea múltiplo de 3 salvo que
    // ambas sean múltiplos de 3. Evita que un cierre de 1 parta un opener de 2.
    if (!opener.canClose && !closer.canOpen) return true
    const sum = opener.length + closer.length
    if (sum % 3 !== 0) return true
    return opener.length % 3 === 0 && closer.length % 3 === 0
}

function fenwickQuery(tree: Int32Array, index: number): number {
    let max = 0
    for (let i = index; i > 0; i -= i & -i) {
        if (tree[i] > max) max = tree[i]
    }
    return max
}

function fenwickUpdate(tree: Int32Array, index: number, value: number): void {
    for (let i = index; i < tree.length; i += i & -i) {
        if (value > tree[i]) tree[i] = value
    }
}

/**
 * Empareja runs de `*` con una pila estricta (LIFO): solo el opener más
 * reciente puede cerrarse; si es incompatible, el closer queda literal para no
 * cruzar matches. Un run puede cerrar parte de su longitud y seguir disponible
 * para el mismo opener. La profundidad real de anidamiento y la cantidad de
 * matches se acotan para que entradas hostiles no generen árboles gigantes.
 */
function matchEmphasis(tokens: InlineToken[]): InlineMatch[] {
    const matches: InlineMatch[] = []
    const openers: number[] = []
    const depthTree = new Int32Array(tokens.length + 1)

    for (let idx = 0; idx < tokens.length; idx += 1) {
        if (matches.length >= MAX_EMPHASIS_MATCHES) break
        const token = tokens[idx]
        if (token.type !== 'delimiter') continue

        if (token.canClose) {
            while (token.length > 0 && matches.length < MAX_EMPHASIS_MATCHES) {
                const openerIdx = openers.length > 0 ? openers[openers.length - 1] : -1
                if (openerIdx === -1) break
                const opener = tokens[openerIdx] as InlineDelimiter
                if (!canMatchEmphasis(opener, token)) break

                const depthIndex = tokens.length - openerIdx
                const depth = fenwickQuery(depthTree, depthIndex) + 1
                if (depth > MAX_EMPHASIS_DEPTH) break

                const useDelims = opener.length >= 2 && token.length >= 2 ? 2 : 1
                matches.push({
                    openIdx: openerIdx,
                    closeIdx: idx,
                    type: useDelims === 2 ? 'strong' : 'em',
                })
                fenwickUpdate(depthTree, depthIndex, depth)
                opener.length -= useDelims
                token.length -= useDelims
                if (opener.length === 0) openers.pop()
            }
        }

        if (token.canOpen && token.length > 0 && matches.length < MAX_EMPHASIS_MATCHES) {
            openers.push(idx)
        }
    }

    return matches
}

function matchesAreWellNested(tokens: InlineToken[], matches: InlineMatch[]): boolean {
    const opensByToken = new Map<number, number[]>()
    const closesByToken = new Map<number, number[]>()
    matches.forEach((match, matchId) => {
        const opens = opensByToken.get(match.openIdx) ?? []
        opens.push(matchId)
        opensByToken.set(match.openIdx, opens)
        const closes = closesByToken.get(match.closeIdx) ?? []
        closes.push(matchId)
        closesByToken.set(match.closeIdx, closes)
    })

    const stack: number[] = []
    for (let idx = 0; idx < tokens.length; idx += 1) {
        for (const matchId of [...(closesByToken.get(idx) ?? [])].sort((a, b) => a - b)) {
            if (stack.pop() !== matchId) return false
        }
        for (const matchId of [...(opensByToken.get(idx) ?? [])].sort((a, b) => b - a)) {
            stack.push(matchId)
        }
    }
    return stack.length === 0
}

function renderInline(text: string, keyPrefix: string): ReactNode[] {
    const tokens = tokenizeInline(text)
    let matches = matchEmphasis(tokens)
    if (!matchesAreWellNested(tokens, matches)) {
        // Red de seguridad: si un emparejamiento inválido escapara, renderizar
        // todo el énfasis como literal en vez de romper el build.
        for (const token of tokens) {
            if (token.type === 'delimiter') token.length = token.originalLength
        }
        matches = []
    }

    const opensByToken = new Map<number, number[]>()
    const closesByToken = new Map<number, number[]>()
    matches.forEach((match, matchId) => {
        const opens = opensByToken.get(match.openIdx) ?? []
        opens.push(matchId)
        opensByToken.set(match.openIdx, opens)
        const closes = closesByToken.get(match.closeIdx) ?? []
        closes.push(matchId)
        closesByToken.set(match.closeIdx, closes)
    })

    const root: ReactNode[] = []
    const stack: Array<{
        matchId: number
        type: 'em' | 'strong'
        children: ReactNode[]
    }> = []
    const currentChildren = () => (stack.length > 0 ? stack[stack.length - 1].children : root)

    for (let idx = 0; idx < tokens.length; idx += 1) {
        const token = tokens[idx]

        // Cierres: el interno (creado antes) cierra primero.
        const closing = [...(closesByToken.get(idx) ?? [])].sort((a, b) => a - b)
        for (const matchId of closing) {
            const frame = stack.pop()
            if (frame === undefined || frame.matchId !== matchId) continue
            const children = frame.children
            currentChildren().push(
                frame.type === 'strong' ? (
                    <strong key={`${keyPrefix}-b-${matchId}`} className="font-bold text-bz-negro">
                        {children}
                    </strong>
                ) : (
                    <em key={`${keyPrefix}-em-${matchId}`} className="italic">
                        {children}
                    </em>
                ),
            )
        }

        if (token.type === 'delimiter') {
            if (token.length > 0) {
                currentChildren().push(
                    <Fragment key={`${keyPrefix}-d-${idx}`}>{'*'.repeat(token.length)}</Fragment>,
                )
            }
            // Aperturas: la más externa (creada después) abre primero.
            const opening = [...(opensByToken.get(idx) ?? [])].sort((a, b) => b - a)
            for (const matchId of opening) {
                const match = matches[matchId]
                stack.push({ matchId, type: match.type, children: [] })
            }
            continue
        }

        if (token.type === 'text') {
            currentChildren().push(<Fragment key={`${keyPrefix}-t-${idx}`}>{token.value}</Fragment>)
            continue
        }

        if (token.type === 'code') {
            currentChildren().push(
                <code
                    key={`${keyPrefix}-c-${idx}`}
                    className="font-mono text-[0.9em] text-bz-negro bg-bz-negro/5 border border-bz-negro/15 rounded-[4px] px-[5px] py-[1px]"
                >
                    {token.value}
                </code>,
            )
            continue
        }

        const linkChildren = renderInline(token.label, `${keyPrefix}-a-${idx}`)
        if (token.external) {
            currentChildren().push(
                <a
                    key={`${keyPrefix}-a-${idx}`}
                    href={token.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline underline-offset-2 text-bz-ambar hover:text-bz-negro transition-colors"
                >
                    {linkChildren}
                </a>,
            )
        } else {
            currentChildren().push(
                <a
                    key={`${keyPrefix}-a-${idx}`}
                    href={token.url}
                    className="underline underline-offset-2 text-bz-ambar hover:text-bz-negro transition-colors"
                >
                    {linkChildren}
                </a>,
            )
        }
    }

    return root
}

const isHeading = (line: string) => /^#{1,3}\s+/.test(line)
const isFence = (line: string) => line.startsWith('```')
const isBullet = (line: string) => /^[-*]\s+/.test(line)
const isOrdered = (line: string) => /^\d+\.\s+/.test(line)
const isQuote = (line: string) => line.startsWith('>')
const isRule = (line: string) => /^(-{3,}|\*{3,}|_{3,})$/.test(line)

type TableAlign = 'left' | 'center' | 'right' | null

function splitTableRow(line: string): string[] {
    let trimmed = line.trim()
    if (trimmed.startsWith('|')) trimmed = trimmed.slice(1)
    if (trimmed.endsWith('|') && !trimmed.endsWith('\\|')) {
        trimmed = trimmed.slice(0, -1)
    }
    const cells: string[] = []
    let current = ''
    for (let idx = 0; idx < trimmed.length; idx++) {
        const ch = trimmed[idx]
        if (ch === '\\' && trimmed[idx + 1] === '|') {
            current += '|'
            idx++
            continue
        }
        if (ch === '|') {
            cells.push(current.trim())
            current = ''
            continue
        }
        current += ch
    }
    cells.push(current.trim())
    return cells
}

const isTableSeparatorCell = (cell: string) => /^:?-{3,}:?$/.test(cell)

function parseTableAlignments(headerLine: string, separatorLine: string): TableAlign[] | null {
    if (!headerLine.includes('|')) return null
    const header = splitTableRow(headerLine)
    const separator = splitTableRow(separatorLine)
    if (separator.length === 0 || separator.length !== header.length) return null
    if (!separator.every(isTableSeparatorCell)) return null
    return separator.map((cell) => {
        const left = cell.startsWith(':')
        const right = cell.endsWith(':')
        if (left && right) return 'center'
        if (right) return 'right'
        if (left) return 'left'
        return null
    })
}

const isTableStart = (line: string, nextLine = '') => parseTableAlignments(line, nextLine) !== null

const alignClass = (align: TableAlign) => {
    if (align === 'center') return 'text-center'
    if (align === 'right') return 'text-right'
    return 'text-left'
}

const isBlockStart = (line: string, nextLine = '') =>
    isHeading(line) ||
    isFence(line) ||
    isBullet(line) ||
    isOrdered(line) ||
    isQuote(line) ||
    isRule(line) ||
    isTableStart(line, nextLine)

export function renderMarkdown(markdown: string): ReactNode[] {
    const lines = markdown.replace(/\r\n/g, '\n').split('\n')
    const blocks: ReactNode[] = []
    let i = 0
    let key = 0

    while (i < lines.length) {
        const line = lines[i].trim()
        i++

        if (line === '') continue

        // Fenced code block — se conserva tal cual, sin interpretar su interior.
        if (isFence(line)) {
            const code: string[] = []
            while (i < lines.length && !isFence(lines[i].trim())) {
                code.push(lines[i])
                i++
            }
            if (i < lines.length) i++ // cierre del fence
            blocks.push(
                <pre
                    key={`pre-${key++}`}
                    className="bg-bz-negro text-bz-beige border border-bz-negro rounded-bz p-bz-md overflow-x-auto my-bz-md"
                >
                    <code className="font-mono text-bz-xs leading-[1.6]">{code.join('\n')}</code>
                </pre>,
            )
            continue
        }

        // Tabla GFM — cabecera + separador + filas de cuerpo.
        const tableAlignments =
            i < lines.length ? parseTableAlignments(line, lines[i].trim()) : null
        if (tableAlignments) {
            i++ // consume la línea separadora
            const header = splitTableRow(line)
            const rows: string[][] = []
            while (i < lines.length) {
                const rowLine = lines[i].trim()
                if (
                    rowLine === '' ||
                    !rowLine.includes('|') ||
                    isRule(rowLine) ||
                    isHeading(rowLine) ||
                    isFence(rowLine) ||
                    isQuote(rowLine)
                ) {
                    break
                }
                const cells = splitTableRow(rowLine)
                rows.push(tableAlignments.map((_, col) => cells[col] ?? ''))
                i++
            }
            const tableKey = key++
            blocks.push(
                <div
                    key={`table-${tableKey}`}
                    className="my-bz-lg overflow-x-auto rounded-bz border border-bz-negro/15"
                >
                    <table className="w-full min-w-[640px] border-collapse bg-bz-beige">
                        <thead>
                            <tr className="bg-bz-crema border-b-2 border-bz-negro">
                                {header.map((cell, col) => (
                                    <th
                                        key={`th-${tableKey}-${col}`}
                                        scope="col"
                                        className={`font-display uppercase text-bz-negro text-bz-xs px-bz-sm py-bz-xs align-top border-r border-bz-negro/15 last:border-r-0 ${alignClass(tableAlignments[col])}`}
                                    >
                                        {renderInline(cell, `th-${tableKey}-${col}`)}
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {rows.map((row, rowIdx) => (
                                <tr key={`tr-${tableKey}-${rowIdx}`} className="even:bg-bz-crema">
                                    {row.map((cell, col) => (
                                        <td
                                            key={`td-${tableKey}-${rowIdx}-${col}`}
                                            className={`font-body text-bz-xs sm:text-bz-sm text-bz-grafito px-bz-sm py-bz-xs align-top leading-[1.5] border-b border-r border-bz-negro/15 last:border-r-0 ${alignClass(tableAlignments[col])}`}
                                        >
                                            {renderInline(cell, `td-${tableKey}-${rowIdx}-${col}`)}
                                        </td>
                                    ))}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>,
            )
            continue
        }

        // Regla horizontal
        if (isRule(line)) {
            blocks.push(
                <hr
                    key={`hr-${key++}`}
                    className="border-0 border-t border-bz-negro/15 my-bz-lg"
                />,
            )
            continue
        }

        // Encabezados
        if (isHeading(line)) {
            const level = line.match(/^#+/)?.[0].length ?? 1
            const content = renderInline(line.replace(/^#{1,3}\s+/, ''), `h-${key}`)
            if (level <= 2) {
                blocks.push(
                    <h2
                        key={`h-${key++}`}
                        className="font-display uppercase text-bz-negro text-bz-lg leading-[1.05] tracking-[-0.5px] mt-bz-lg mb-bz-sm"
                    >
                        {content}
                    </h2>,
                )
            } else {
                blocks.push(
                    <h3
                        key={`h-${key++}`}
                        className="font-display uppercase text-bz-negro text-bz-md leading-[1.1] tracking-[-0.5px] mt-bz-md mb-bz-xs"
                    >
                        {content}
                    </h3>,
                )
            }
            continue
        }

        // Lista con viñetas
        if (isBullet(line)) {
            const items: string[] = [line.replace(/^[-*]\s+/, '')]
            while (i < lines.length && isBullet(lines[i].trim())) {
                items.push(lines[i].trim().replace(/^[-*]\s+/, ''))
                i++
            }
            const listKey = key++
            blocks.push(
                <ul key={`ul-${listKey}`} className="list-disc pl-bz-md my-bz-md space-y-bz-xs">
                    {items.map((item, idx) => (
                        <li
                            key={`li-${listKey}-${idx}`}
                            className="font-body text-bz-sm text-bz-grafito leading-[1.6]"
                        >
                            {renderInline(item, `li-${listKey}-${idx}`)}
                        </li>
                    ))}
                </ul>,
            )
            continue
        }

        // Lista numerada
        if (isOrdered(line)) {
            const items: string[] = [line.replace(/^\d+\.\s+/, '')]
            while (i < lines.length && isOrdered(lines[i].trim())) {
                items.push(lines[i].trim().replace(/^\d+\.\s+/, ''))
                i++
            }
            const listKey = key++
            blocks.push(
                <ol key={`ol-${listKey}`} className="list-decimal pl-bz-md my-bz-md space-y-bz-xs">
                    {items.map((item, idx) => (
                        <li
                            key={`oli-${listKey}-${idx}`}
                            className="font-body text-bz-sm text-bz-grafito leading-[1.6]"
                        >
                            {renderInline(item, `oli-${listKey}-${idx}`)}
                        </li>
                    ))}
                </ol>,
            )
            continue
        }

        // Blockquote
        if (isQuote(line)) {
            const quote: string[] = [line.replace(/^>\s?/, '')]
            while (i < lines.length && isQuote(lines[i].trim())) {
                quote.push(lines[i].trim().replace(/^>\s?/, ''))
                i++
            }
            const quoteKey = key++
            blocks.push(
                <blockquote
                    key={`bq-${quoteKey}`}
                    className="border-l-[3px] border-bz-ambar bg-bz-crema rounded-bz px-bz-md py-bz-md my-bz-lg"
                >
                    {quote.map((paragraph, idx) => (
                        <p
                            key={`bqp-${quoteKey}-${idx}`}
                            className="font-body text-bz-sm text-bz-negro leading-[1.65]"
                        >
                            {renderInline(paragraph, `bqp-${quoteKey}-${idx}`)}
                        </p>
                    ))}
                </blockquote>,
            )
            continue
        }

        // Párrafo — acumula líneas contiguas hasta un bloque o línea vacía.
        const paragraph: string[] = [line]
        while (i < lines.length) {
            const next = lines[i].trim()
            if (next === '' || isBlockStart(next, lines[i + 1]?.trim() ?? '')) break
            paragraph.push(next)
            i++
        }
        blocks.push(
            <p
                key={`p-${key++}`}
                className="font-body text-bz-sm text-bz-grafito leading-[1.7] my-bz-sm"
            >
                {renderInline(paragraph.join(' '), `p-${key}`)}
            </p>,
        )
    }

    return blocks
}
