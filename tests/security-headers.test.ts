/**
 * Guarda de configuración: CSP sin unsafe-inline amplio en styles y sin
 * dependencias de Google Fonts en el HTML/configuración.
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = fileURLToPath(new URL('..', import.meta.url))

type CspDirectives = Map<string, string[]>

function readCsp(): CspDirectives {
    const vercel = JSON.parse(readFileSync(resolve(ROOT, 'vercel.json'), 'utf8')) as {
        headers?: Array<{ headers?: Array<{ key: string; value: string }> }>
    }
    let csp = ''
    for (const rule of vercel.headers ?? []) {
        for (const header of rule.headers ?? []) {
            if (header.key.toLowerCase() === 'content-security-policy') csp = header.value
        }
    }
    assert.ok(csp !== '', 'vercel.json debe definir Content-Security-Policy')

    const directives: CspDirectives = new Map()
    for (const part of csp.split(';')) {
        const tokens = part.trim().split(/\s+/).filter(Boolean)
        if (tokens.length === 0) continue
        const name = tokens[0].toLowerCase()
        const value = tokens.slice(1)
        assert.equal(directives.has(name), false, `directiva CSP duplicada: ${name}`)
        directives.set(name, value)
    }
    return directives
}

function requireDirective(directives: CspDirectives, name: string): string[] {
    const value = directives.get(name)
    assert.ok(value !== undefined, `falta directiva CSP: ${name}`)
    return value
}

test('CSP: directivas únicas, sin unsafe-inline/eval amplio y con allowlists esperadas', () => {
    const directives = readCsp()

    for (const [name, tokens] of directives) {
        assert.doesNotMatch(
            tokens.join(' '),
            /fonts\.googleapis\.com|fonts\.gstatic\.com/,
            `ninguna directiva debe incluir Google Fonts (${name})`,
        )
    }

    const scriptSrc = requireDirective(directives, 'script-src')
    assert.equal(scriptSrc.includes("'unsafe-inline'"), false, 'script-src sin unsafe-inline')
    assert.equal(scriptSrc.includes("'unsafe-eval'"), false, 'script-src sin unsafe-eval')

    for (const name of ['style-src', 'style-src-elem']) {
        const tokens = requireDirective(directives, name)
        assert.ok(tokens.includes("'self'"), `${name} debe incluir 'self'`)
        assert.equal(tokens.includes("'unsafe-inline'"), false, `${name} sin unsafe-inline`)
        assert.doesNotMatch(
            tokens.join(' '),
            /fonts\.googleapis\.com|fonts\.gstatic\.com/,
            `${name} sin Google Fonts`,
        )
    }

    const styleSrcAttr = requireDirective(directives, 'style-src-attr')
    assert.deepEqual(
        styleSrcAttr,
        ["'unsafe-inline'"],
        'style-src-attr debe ser exactamente unsafe-inline (solo atributos style)',
    )

    const fontSrc = requireDirective(directives, 'font-src')
    assert.ok(fontSrc.includes("'self'"), "font-src debe incluir 'self'")
    assert.equal(fontSrc.includes('data:'), true, 'font-src debe incluir data:')
    assert.equal(
        fontSrc.includes('https://cdnjs.cloudflare.com'),
        true,
        'font-src debe permitir Font Awesome en cdnjs',
    )
    assert.doesNotMatch(
        fontSrc.join(' '),
        /fonts\.googleapis\.com|fonts\.gstatic\.com/,
        'font-src sin dominios de Google Fonts',
    )

    assert.deepEqual(requireDirective(directives, 'default-src'), ["'self'"])
    assert.deepEqual(requireDirective(directives, 'object-src'), ["'none'"])
    assert.deepEqual(requireDirective(directives, 'base-uri'), ["'self'"])
    assert.deepEqual(requireDirective(directives, 'frame-ancestors'), ["'none'"])
    assert.deepEqual(requireDirective(directives, 'form-action'), ["'self'"])
    assert.ok(directives.has('upgrade-insecure-requests'), 'falta upgrade-insecure-requests')
})

test('index.html sin Google Fonts ni <style> inline; fallback no-JS por hoja externa', () => {
    const html = readFileSync(resolve(ROOT, 'index.html'), 'utf8')
    assert.doesNotMatch(html, /fonts\.googleapis\.com|fonts\.gstatic\.com/)
    assert.doesNotMatch(html, /<style\b/i, 'no debe quedar ningún <style> inline (ni en noscript)')
    assert.match(
        html,
        /<noscript>\s*<link\s+rel="stylesheet"\s+href="\/nojs\.css"\s*\/?>\s*<\/noscript>/,
    )

    const nojsPath = resolve(ROOT, 'public/nojs.css')
    assert.ok(existsSync(nojsPath), 'public/nojs.css debe existir')
    const nojs = readFileSync(nojsPath, 'utf8')
    for (const selector of [
        '.pagina-web [data-reveal]',
        '.pagina-web [data-chapter] > .chapter-inner',
    ]) {
        assert.ok(nojs.includes(selector), `nojs.css debe contener el selector ${selector}`)
    }
    assert.match(nojs, /opacity:\s*1\s*!important/i)
    assert.match(nojs, /transform:\s*none\s*!important/i)
})
