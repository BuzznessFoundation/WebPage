import { test } from 'node:test'
import assert from 'node:assert/strict'
import { isValidClickId, sanitizeUtmValue } from '../src/lib/utm'

test('sanitizeUtmValue acepta valores de campaña legítimos', () => {
    const valid: Array<[string, string]> = [
        ['meta', 'meta'],
        ['cpc', 'cpc'],
        ['launch-cl', 'launch-cl'],
        ['video_1', 'video_1'],
        ['2026-12-15', '2026-12-15'],
        ['dic-2026', 'dic-2026'],
        ['black friday', 'black friday'],
        ['black%20friday', 'black friday'],
    ]
    for (const [raw, expected] of valid) {
        assert.equal(sanitizeUtmValue(raw), expected, `valor válido: ${raw}`)
    }
})

test('sanitizeUtmValue rechaza PII, teléfonos, esquemas y payloads', () => {
    const invalid = [
        'victima@correo.cl',
        'victima%20%40correo%2Ecl',
        'victima%20@correo.cl',
        'victima%2540correo.cl',
        '+56912345678',
        '%2B56912345678',
        'tel:+56912345678',
        'whatsapp:+56912345678',
        '56912345678x',
        'a [at] b.cl',
        '<script>alert(1)</script>',
        'javascript:alert(1)',
    ]
    for (const raw of invalid) {
        assert.equal(sanitizeUtmValue(raw), undefined, `debe rechazar: ${JSON.stringify(raw)}`)
    }
})

test('isValidClickId solo acepta identificadores con allowlist', () => {
    assert.equal(isValidClickId('abc_DEF-123.456~7'), true)
    for (const raw of ['abc%3D%3D', 'abc%20def', 'victima%40correo.cl']) {
        assert.equal(isValidClickId(raw), false, `debe rechazar click id: ${raw}`)
    }
})
