import { test } from 'node:test'
import assert from 'node:assert/strict'
import { findSnapshotViolations } from '../scripts/snapshot-violations'

test('detecta <script> en el snapshot', () => {
    assert.deepEqual(findSnapshotViolations('<div>ok</div><script>alert(1)</script>'), ['<script>'])
})

test('detecta javascript: al inicio de href/src (comillas dobles, simples y sin comillas)', () => {
    const payloads = [
        '<a href="javascript:alert(1)">x</a>',
        "<a href='javascript:alert(1)'>x</a>",
        '<a href=javascript:alert(1)>x</a>',
        '<a href=" javascript:alert(1)">x</a>',
        '<img src="javascript:alert(1)">',
        '<img src=javascript:alert(1)>',
        '<a href="JaVaScRiPt:alert(1)">x</a>',
    ]
    for (const html of payloads) {
        assert.deepEqual(
            findSnapshotViolations(html),
            ['javascript: en href/src'],
            `debe marcar violación: ${html}`,
        )
    }
})

test('detecta javascript: ofuscado con entidades HTML, controles C0 o tabs/newlines', () => {
    const payloads = [
        '<a href="&#32;javascript:alert(1)">x</a>',
        '<a href="&#9;javascript:alert(1)">x</a>',
        '<a href="&#10;javascript:alert(1)">x</a>',
        '<a href="&Tab;javascript:alert(1)">x</a>',
        '<a href="&NewLine;javascript:alert(1)">x</a>',
        '<a href="&#106;avascript:alert(1)">x</a>',
        '<a href="java&#x73;cript:alert(1)">x</a>',
        '<a href="javascript&#58;alert(1)">x</a>',
        '<a href="\x01javascript:alert(1)">x</a>',
        '<a href="java\nscript:alert(1)">x</a>',
        '<a href="java\tscript:alert(1)">x</a>',
    ]
    for (const html of payloads) {
        assert.deepEqual(
            findSnapshotViolations(html),
            ['javascript: en href/src'],
            `debe marcar violación: ${JSON.stringify(html)}`,
        )
    }
})

test('no marca javascript: como subcadena dentro de un href/src normal', () => {
    const valid = [
        '<a href="/blog/como-funciona-javascript:guia">x</a>',
        '<a href="/blog/javascript:guia">x</a>',
        "<a href='/docs/javascript:intro'>x</a>",
        '<img src="/assets/logo-javascript:1.png">',
        '<a href="/buscar?q=javascript:alert(1)">x</a>',
        '<a href="/algo/javascript:subcadena">x</a>',
    ]
    for (const html of valid) {
        assert.deepEqual(findSnapshotViolations(html), [], `no debe marcar: ${html}`)
    }
})

test('detecta atributos de evento inline on*=', () => {
    for (const html of ['<button onclick="x()">x</button>', "<img onerror='x()'>"]) {
        assert.deepEqual(
            findSnapshotViolations(html),
            ['atributo de evento inline (on*="")'],
            `debe marcar violación: ${html}`,
        )
    }
})

test('detecta data-seo= filtrado al body', () => {
    assert.deepEqual(findSnapshotViolations('<div data-seo="home">x</div>'), [
        'data-seo= (head filtrado al body)',
    ])
})
