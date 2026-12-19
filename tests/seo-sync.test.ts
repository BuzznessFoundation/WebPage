/**
 * Guarda de sincronía de `public/llms.txt`: falla si las money pages, sus
 * precios públicos o las rutas enlazadas dejan de coincidir con el código.
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { STATIC_SEO } from '../src/data/seo'
import { allBlogPosts } from '../src/data/blog'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const llms = readFileSync(resolve(ROOT, 'public/llms.txt'), 'utf8')

const SITE_URL = 'https://buzzness.cl'

const MONEY_PAGE_FILES: Record<string, string> = {
    '/pagina-web': 'src/pages/PaginaWeb/PaginaWebPage.tsx',
    '/automatizacion': 'src/pages/Automatizacion/AutomatizacionPage.tsx',
    '/crm-chatwoot': 'src/pages/CrmChatwoot/CrmChatwootPage.tsx',
    '/ia-para-pymes': 'src/pages/IaPymes/IaPymesPage.tsx',
    '/infraestructura': 'src/pages/Infraestructura/InfraestructuraPage.tsx',
}

/** Precios públicos canónicos por money page (incluye topes de rango y /mes). */
const EXPECTED_PUBLIC_PRICES: Record<string, string[]> = {
    '/pagina-web': ['$200.000'],
    '/automatizacion': ['$200.000', '$400.000'],
    '/crm-chatwoot': ['$250.000', '$60.000/mes'],
    '/ia-para-pymes': ['$350.000'],
    '/infraestructura': ['$250.000', '$80.000/mes'],
}

function extractAmounts(text: string): string[] {
    return (text.match(/\$[\d.]+(?:\s*(?:CLP\s*)?\/mes)?/g) ?? []).map((amount) =>
        amount
            .replace(/\s*CLP/g, '')
            .replace(/\s*\/mes$/, '/mes')
            .replace(/\.+$/, ''),
    )
}

function uniqueSorted(values: string[]): string[] {
    return [...new Set(values)].sort()
}

function llmsLineFor(route: string): string {
    const target = `](${SITE_URL}${route})`
    const line = llms.split('\n').find((candidate) => candidate.includes(target))
    assert.ok(line, `llms.txt debe enlazar ${route}`)
    return line
}

test('llms.txt enlaza las 5 money pages y sus precios coinciden con la página', () => {
    for (const [route, file] of Object.entries(MONEY_PAGE_FILES)) {
        const line = llmsLineFor(route)
        const amounts = uniqueSorted(extractAmounts(line))
        const expected = uniqueSorted(EXPECTED_PUBLIC_PRICES[route])
        assert.ok(expected.length > 0, `debe haber precios canónicos para ${route}`)
        assert.deepEqual(
            amounts,
            expected,
            `${route}: los precios de llms.txt deben ser exactamente ${expected.join(', ')}`,
        )

        const source = readFileSync(resolve(ROOT, file), 'utf8')
        for (const amount of expected) {
            assert.ok(
                source.includes(amount),
                `${route}: el precio público ${amount} no aparece en ${file}`,
            )
        }

        // Los precios que la página publica en su metadata SEO (título y
        // description) también deben estar cubiertos por los precios de llms.txt.
        const seo = STATIC_SEO.find((entry) => entry.path === route)
        assert.ok(seo, `STATIC_SEO debe tener metadata para ${route}`)
        for (const price of extractAmounts(`${seo.title} ${seo.description}`)) {
            assert.ok(
                amounts.includes(price),
                `${route}: el precio público ${price} de la página falta en llms.txt`,
            )
        }
    }
})

test('todas las URLs de llms.txt apuntan a rutas conocidas', () => {
    const knownRoutes = new Set([
        ...STATIC_SEO.map(({ path }) => path),
        ...allBlogPosts.map(({ slug }) => `/blog/${slug}`),
    ])

    const urlPattern = /https:\/\/buzzness\.cl(\/[^\s)]*)/g
    let count = 0
    for (const match of llms.matchAll(urlPattern)) {
        const path = match[1]
        count += 1
        assert.ok(knownRoutes.has(path), `URL desconocida en llms.txt: ${path}`)
    }
    assert.ok(count > 0, 'llms.txt debe contener URLs del sitio')
})
