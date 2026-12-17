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
