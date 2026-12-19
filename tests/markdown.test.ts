import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createElement, Fragment } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { renderMarkdown } from '../src/lib/markdown'

function render(markdown: string): string {
    return renderToStaticMarkup(createElement(Fragment, null, ...renderMarkdown(markdown)))
}

const anchors = (html: string) => html.match(/<a\b[^>]*>/g) ?? []

test('links internos relativos no llevan target', () => {
    for (const url of ['/pagina-web', '/blog/foo?x=1']) {
        const html = render(`[Texto](${url})`)
        const found = anchors(html)
        assert.equal(found.length, 1, `debe renderizar un solo link para ${url}`)
        assert.match(found[0], new RegExp(`href="${url.replace(/[?]/g, '\\?')}"`))
        assert.doesNotMatch(found[0], /target=/)
        assert.match(html, />Texto<\/a>/)
    }
})

test('links externos http/https abren en pestaña nueva con rel seguro', () => {
    const html = render('[Ejemplo](https://ejemplo.cl)')
    const found = anchors(html)
    assert.equal(found.length, 1)
    assert.match(found[0], /href="https:\/\/ejemplo\.cl"/)
    assert.match(found[0], /target="_blank"/)
    assert.match(found[0], /rel="noopener noreferrer"/)
})

test('rechaza URLs peligrosas o malformadas como texto literal', () => {
    const urls = [
        '//evil.com',
        '///evil.com',
        '/\\evil.com',
        '/foo\\bar',
        'javascript:alert(1)',
        'JaVaScRiPt:alert(1)',
        'data:text/html,x',
        'vbscript:x',
        'mailto:a@b.cl',
        '/ok\u0007evil',
        '/ok\u007fevil',
    ]
    for (const url of urls) {
        const html = render(`[malo](${url})`)
        assert.doesNotMatch(html, /<a\b/, `no debe crear <a> para ${JSON.stringify(url)}`)
        assert.match(html, /\[malo\]/, `debe conservar el texto para ${JSON.stringify(url)}`)
    }
})

test('tabla GFM con cabecera, alineaciones, formato inline y fila corta', () => {
    const md = [
        '| Plan | Precio | Estado |',
        '| :--- | :---: | ---: |',
        '| **Básico** | $10 | *activo* |',
        '| Con [link](/pagina-web) | `x` |',
    ].join('\n')
    const html = render(md)

    assert.match(html, /<table\b/)
    assert.match(html, /<thead>/)
    assert.match(html, /<tbody>/)

    const ths = html.match(/<th\b[^>]*>[\s\S]*?<\/th>/g) ?? []
    assert.equal(ths.length, 3)
    for (const th of ths) assert.match(th, /scope="col"/)
    assert.match(ths[0], /text-left/)
    assert.match(ths[1], /text-center/)
    assert.match(ths[2], /text-right/)

    const tds = html.match(/<td\b[^>]*>[\s\S]*?<\/td>/g) ?? []
    // 2 filas × 3 columnas: la fila corta se rellena con celda vacía.
    assert.equal(tds.length, 6)

    assert.match(tds[0], /<strong[^>]*>Básico<\/strong>/)
    assert.match(tds[2], /<em[^>]*>activo<\/em>/)

    const linkInCell = anchors(tds[3])
    assert.equal(linkInCell.length, 1)
    assert.match(linkInCell[0], /href="\/pagina-web"/)
    assert.doesNotMatch(linkInCell[0], /target=/)
    assert.match(tds[3], />link<\/a>/)

    assert.match(tds[4], /<code[^>]*>x<\/code>/)
    assert.equal(tds[5].replace(/<[^>]+>/g, '').trim(), '')
})

test('énfasis y negrita; asteriscos sueltos quedan literales', () => {
    assert.match(render('*énfasis*'), /<em[^>]*>énfasis<\/em>/)
    assert.match(render('**negrita**'), /<strong[^>]*>negrita<\/strong>/)

    for (const text of ['2 * 3', 'a * b * c']) {
        const html = render(text)
        assert.doesNotMatch(html, /<em\b/, `no debe interpretar énfasis en "${text}"`)
        assert.ok(html.includes(text), `debe conservar literal "${text}"`)
    }
})

test('negrita recursiva: énfasis y código inline dentro de strong', () => {
    const nested = render('**negrita *con* énfasis**')
    assert.match(
        nested,
        /<strong[^>]*>negrita <em[^>]*>con<\/em> énfasis<\/strong>/,
        'debe renderizar el *con* interno como <em> dentro de <strong>',
    )
    assert.doesNotMatch(nested, /\*/)

    const emphasisAtEnd = render('**negrita *al final***')
    assert.match(
        emphasisAtEnd,
        /<strong[^>]*>negrita <em[^>]*>al final<\/em><\/strong>/,
        'énfasis al final del strong (cierre ***) debe anidar sin dejar * literales',
    )
    assert.doesNotMatch(emphasisAtEnd, /\*/)

    const withCode = render('**con `code` dentro**')
    assert.match(
        withCode,
        /<strong[^>]*>con <code[^>]*>code<\/code> dentro<\/strong>/,
        'debe renderizar el code inline dentro de <strong>',
    )
    assert.doesNotMatch(withCode, /`/)
})

test('énfasis anidado sin espacios dentro de strong', () => {
    const middle = render('**a*b*c**')
    assert.match(middle, /<strong[^>]*>a<em[^>]*>b<\/em>c<\/strong>/)
    assert.doesNotMatch(middle, /\*/)

    const atEnd = render('**a*b***')
    assert.match(atEnd, /<strong[^>]*>a<em[^>]*>b<\/em><\/strong>/)
    assert.doesNotMatch(atEnd, /\*/)
})

test('triple asterisco ***todo***: <em><strong> anidados', () => {
    const html = render('***todo***')
    assert.match(html, /<em[^>]*><strong[^>]*>todo<\/strong><\/em>/)
    assert.doesNotMatch(html, /\*/)
})

test('negrita con énfasis al final en listas, encabezados y tablas', () => {
    const list = render('- **a *b***')
    assert.match(list, /<li[^>]*><strong[^>]*>a <em[^>]*>b<\/em><\/strong><\/li>/)

    const heading = render('## Título **con *em***')
    assert.match(heading, /<h2[^>]*>Título <strong[^>]*>con <em[^>]*>em<\/em><\/strong><\/h2>/)

    const table = render('| Col |\n| --- |\n| **a *b*** |')
    assert.match(table, /<td[^>]*><strong[^>]*>a <em[^>]*>b<\/em><\/strong><\/td>/)
})

test('runs de asteriscos: ***a**b*** no filtra ** dentro del strong y ****a**** queda literal', () => {
    const mixed = render('***a**b***')
    assert.match(mixed, /<em[^>]*><strong[^>]*>a<\/strong>b<\/em>/)
    assert.doesNotMatch(
        mixed,
        /<strong[^>]*>[^<]*\*\*/,
        'el cierre ** intermedio no debe quedar como texto dentro de <strong>',
    )

    const four = render('****a****')
    assert.doesNotMatch(four, /<(?:strong|em)\b/, 'runs de 4 asteriscos no abren énfasis')
    assert.ok(four.includes('****a****'))
})

test('casos borde de asteriscos inline', () => {
    for (const text of ['**sin cerrar', '*sin cerrar']) {
        const html = render(text)
        assert.doesNotMatch(html, /<(?:strong|em)\b/, `no debe abrir formato en "${text}"`)
        assert.ok(html.includes(text), `debe conservar literal "${text}"`)
    }

    const paired = render('**a** y **b**')
    assert.match(paired, /<strong[^>]*>a<\/strong> y <strong[^>]*>b<\/strong>/)
    assert.doesNotMatch(paired, /\*/)

    // `****` inline no abre negrita ni énfasis (suelto como línea es <hr>,
    // comportamiento de regla horizontal que ya existía).
    const stars = render('x **** y')
    assert.doesNotMatch(stars, /<(?:strong|em)\b/)
    assert.ok(stars.includes('x **** y'))
    assert.match(render('****'), /<hr\b/)
})

function maxEmphasisDepth(html: string): number {
    let depth = 0
    let max = 0
    for (const match of html.matchAll(/<(\/?)em\b[^>]*>|<(\/?)strong\b[^>]*>/g)) {
        const closing = (match[1] ?? match[2]) === '/'
        if (closing) depth -= 1
        else {
            depth += 1
            if (depth > max) max = depth
        }
    }
    return max
}

test('XSS en HTML crudo queda escapado como texto', () => {
    const html = render('<script>alert(1)</script>\n\n<img src=x onerror=alert(1)>')
    assert.doesNotMatch(html, /<script\b/i)
    assert.doesNotMatch(html, /<img\b/i)
    assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'))
    assert.ok(html.includes('&lt;img src=x onerror=alert(1)&gt;'))
})

test('code fences se conservan y su contenido no se ejecuta', () => {
    const html = render('```\nconst x = "<script>alert(1)</script>"\n```')
    assert.match(html, /<pre\b/)
    assert.match(html, /<code\b/)
    assert.doesNotMatch(html, /<script\b/i)
    assert.ok(html.includes('const x = &quot;&lt;script&gt;alert(1)&lt;/script&gt;&quot;'))
})

test('tokenizador de links es lineal ante muchos corchetes', () => {
    const start = performance.now()
    const brackets = render('['.repeat(50_000))
    const partial = render('['.repeat(20_000) + 'x](')
    const elapsed = performance.now() - start

    assert.ok(brackets.includes('['.repeat(50_000)))
    assert.ok(partial.includes('x]('))
    assert.ok(elapsed < 2000, `render de corchetes demasiado lento: ${elapsed}ms`)
})

test('links malformados repetidos renderizan en tiempo lineal', () => {
    const cases = [
        '[x](y'.repeat(10_000),
        '[x]('.repeat(12_500),
        '[x]('.repeat(12_500) + ')',
        '[x](y '.repeat(8_333),
    ]
    const start = performance.now()
    for (const input of cases) {
        const html = render(input)
        assert.ok(html.length > 0)
    }
    const elapsed = performance.now() - start
    assert.ok(elapsed < 1000, `links malformados demasiado lentos: ${elapsed}ms`)
})

test('links válidos siguen funcionando tras texto malformado', () => {
    const html = render('[x]('.repeat(200) + ' [ok](/pagina-web) y [ext](https://ejemplo.cl)')
    const found = anchors(html)
    assert.equal(found.length, 2)
    assert.match(found[0], /href="\/pagina-web"/)
    assert.match(found[1], /href="https:\/\/ejemplo\.cl"/)
    assert.match(html, />ok<\/a>/)
})

test('regla de 3 y LIFO no cruzan matches ni lanzan excepción', () => {
    for (const text of ['*a**b* c**', '*a**b**c*', '**a*b**c**', '*a***b* c**']) {
        const html = render(text)
        const opens = (html.match(/<(?:em|strong)\b/g) ?? []).length
        const closes = (html.match(/<\/(?:em|strong)>/g) ?? []).length
        assert.equal(opens, closes, `tags desbalanceados para ${JSON.stringify(text)}`)
        assert.ok(opens > 0, `debe conservar algo de formato para ${JSON.stringify(text)}`)
    }
})

test('cota de profundidad renderizada con openers ***', () => {
    const input = '***a '.repeat(16) + 'a* '.repeat(48)
    const start = performance.now()
    const html = render(input)
    const elapsed = performance.now() - start

    assert.ok(elapsed < 2000, `render de *** profundo demasiado lento: ${elapsed}ms`)
    assert.ok(
        maxEmphasisDepth(html) <= 16,
        `profundidad renderizada ${maxEmphasisDepth(html)} supera el máximo`,
    )
})

test('énfasis anidado profundo se acota sin lanzar ni superar la profundidad máxima', () => {
    const input = '*a '.repeat(10_000) + 'a*'.repeat(10_000)
    const start = performance.now()
    const html = render(input)
    const elapsed = performance.now() - start

    assert.ok(elapsed < 2000, `render de énfasis profundo demasiado lento: ${elapsed}ms`)
    assert.match(html, /<em\b/)
    assert.ok(
        maxEmphasisDepth(html) <= 16,
        `profundidad de énfasis ${maxEmphasisDepth(html)} supera el máximo`,
    )
})

test('énfasis anidado normal (4 niveles) sigue renderizando', () => {
    const html = render('*a **b *c **d** c* b** a*')
    assert.match(
        html,
        /<em[^>]*>a <strong[^>]*>b <em[^>]*>c <strong[^>]*>d<\/strong> c<\/em> b<\/strong> a<\/em>/,
    )
    assert.equal(maxEmphasisDepth(html), 4)
})
