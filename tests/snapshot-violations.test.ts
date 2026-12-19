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
        '<a href="&amp;#106;avascript:alert(1)">x</a>',
        '<a href="javascript&amp;colon;alert(1);">x</a>',
    ]
    for (const html of valid) {
        assert.deepEqual(findSnapshotViolations(html), [], `no debe marcar: ${html}`)
    }
})

test('detecta formaction con javascript: y no marca formaction normal', () => {
    assert.deepEqual(
        findSnapshotViolations('<form><button formaction="javascript:alert(1)">x</button></form>'),
        ['javascript: en href/src'],
    )
    assert.deepEqual(findSnapshotViolations('<form><button formaction="/ok">x</button></form>'), [])
})

test('detecta javascript: en srcset y no marca srcset normal', () => {
    const invalid = [
        '<img srcset="javascript:alert(1) 1x">',
        '<img srcset="/a.png 1x, javascript:alert(1) 2x">',
        '<img srcset="/a.png 1x,javascript:alert(1) 2x">',
        '<img srcset="/a(1.png 1x, javascript:alert(1) 2x">',
        '<img srcset="/a.png 1x&#44; javascript:alert(1) 2x">',
        '<img srcset="/a.png 1x, &#44;javascript:alert(1) 2x">',
        '<img srcset="/a.png 1x &comma; javascript:alert(1) 2x">',
    ]
    for (const html of invalid) {
        assert.deepEqual(
            findSnapshotViolations(html),
            ['javascript: en href/src'],
            `debe marcar violación: ${JSON.stringify(html)}`,
        )
    }
    for (const html of [
        '<img srcset="/a.png 1x, /b.png 2x">',
        '<img srcset="/a.png, /b.png 2x">',
        '<img srcset="data:text/plain,javascript:hi 1x">',
        '<img srcset="/img(1,2).png 1x, /b.png 2x">',
        '<img srcset="/a.png 1x&amp;#44; javascript:alert(1) 2x">',
    ]) {
        assert.deepEqual(findSnapshotViolations(html), [], `no debe marcar: ${html}`)
    }
})

test('detecta DEL inicial, entidades nombradas con ; y no marca entidades sin ; no legacy', () => {
    const invalid = [
        '<a href="\x7fjavascript:alert(1)">x</a>',
        '<a href="javascript&colon;alert(1);">x</a>',
        '<a href="&Tab;javascript:alert(1)">x</a>',
        '<a href="&NewLine;javascript:alert(1)">x</a>',
        '<a href="java&#x73;cript:alert(1)">x</a>',
    ]
    for (const html of invalid) {
        assert.deepEqual(
            findSnapshotViolations(html),
            ['javascript: en href/src'],
            `debe marcar violación: ${JSON.stringify(html)}`,
        )
    }
    assert.deepEqual(findSnapshotViolations('<a href="javascript&colonalert(1)">x</a>'), [])
    assert.deepEqual(findSnapshotViolations('<a href="javascript&colon alert(1)">x</a>'), [])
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
