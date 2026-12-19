import { test } from 'node:test'
import assert from 'node:assert/strict'
import { safeChildEnv } from '../scripts/safe-child-env'

test('safeChildEnv excluye tokens y solo devuelve claves permitidas', () => {
    const secrets = {
        CONTENTFUL_DELIVERY_ACCESS_TOKEN: 'delivery-secret',
        CONTENTFUL_MANAGEMENT_TOKEN: 'management-secret',
        LEADS_CONTENTFUL_MANAGEMENT_TOKEN: 'leads-secret',
        SECRET_X: 'secret-x',
    }
    const previous = new Map<string, string | undefined>()
    for (const [key, value] of Object.entries(secrets)) {
        previous.set(key, process.env[key])
        process.env[key] = value
    }

    try {
        const env = safeChildEnv()
        const allowed =
            process.platform === 'win32'
                ? [
                      'PATH',
                      'PATHEXT',
                      'SYSTEMROOT',
                      'COMSPEC',
                      'HOME',
                      'USERPROFILE',
                      'TMPDIR',
                      'TEMP',
                      'TMP',
                  ]
                : ['PATH', 'HOME', 'TMPDIR']

        for (const key of Object.keys(secrets)) {
            assert.equal(key in env, false, `no debe incluir ${key}`)
            assert.equal(Object.values(env).includes(secrets[key as keyof typeof secrets]), false)
        }
        for (const key of Object.keys(env)) {
            assert.equal(allowed.includes(key), true, `clave no permitida: ${key}`)
        }
    } finally {
        for (const [key, value] of previous) {
            if (value === undefined) delete process.env[key]
            else process.env[key] = value
        }
    }
})
