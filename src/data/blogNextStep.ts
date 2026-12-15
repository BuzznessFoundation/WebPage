import type { BlogPost } from '@/types/blogPost'

export interface BlogNextStep {
    href: string
    label: string
    title: string
    description: string
}

const NEXT_STEPS: Record<string, BlogNextStep> = {
    '/crm-chatwoot': {
        href: '/crm-chatwoot',
        label: 'Ver Chatwoot para pymes',
        title: 'Chatwoot en Chile para pymes',
        description:
            'Instalamos Chatwoot en tu servidor con WhatsApp, chat web e Instagram en una bandeja. Desde $250.000 CLP.',
    },
    '/ia-para-pymes': {
        href: '/ia-para-pymes',
        label: 'Ver IA acotada para pymes',
        title: 'IA acotada para pymes',
        description:
            'Diagnóstico y un caso de uso concreto con tus datos, medido y documentado. Desde $350.000 CLP.',
    },
    '/automatizacion': {
        href: '/automatizacion',
        label: 'Ver automatización para pymes',
        title: 'Automatización para pymes en Chile',
        description:
            'Conectamos tienda, boleta, bodega y WhatsApp en un solo flujo. Desde $200.000 CLP.',
    },
    '/pagina-web': {
        href: '/pagina-web',
        label: 'Ver página web para pymes',
        title: 'Página web para pymes en Chile',
        description:
            'Landing o sitio corto con medición, WhatsApp y el código en tus manos. Desde $200.000 CLP.',
    },
    '/infraestructura': {
        href: '/infraestructura',
        label: 'Ver infraestructura y continuidad',
        title: 'Infraestructura y continuidad',
        description:
            'Auditoría, respaldos probados, monitoreo y accesos documentados. Desde $250.000 CLP.',
    },
}

const normalize = (value: string): string =>
    value
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, ' ')
        .trim()

/**
 * Mapeo determinista post → money page relevante.
 * Orden: Chatwoot → IA/agente/LLM → automatización/n8n → web/SEO →
 * infraestructura → privacidad/legal/auditoría → datos/analítica.
 * El default también apunta a una money page (nunca al hub).
 */
export function nextStepForPost(post: Pick<BlogPost, 'slug' | 'tags'>): BlogNextStep {
    const haystack = normalize(`${post.slug} ${post.tags.join(' ')}`)

    if (/\bchatwoot\b/.test(haystack)) return NEXT_STEPS['/crm-chatwoot']
    if (
        /\b(ia|agentes?|llm|mcp|chatbots?|inteligencia artificial|botpress|dify)\b/.test(haystack)
    ) {
        return NEXT_STEPS['/ia-para-pymes']
    }
    if (
        /\b(n8n|automatizacion|automatizaciones|automatizar|integracion|integraciones)\b/.test(
            haystack,
        )
    ) {
        return NEXT_STEPS['/automatizacion']
    }
    if (/\b(web|seo|pagina|paginas|landing)\b/.test(haystack)) return NEXT_STEPS['/pagina-web']
    if (
        /\b(infraestructura|infra|nas|backups?|self hosted|selfhosted|servidores?|monitoreo|uptime|tailscale|esp32|iot|seguridad)\b/.test(
            haystack,
        )
    ) {
        return NEXT_STEPS['/infraestructura']
    }
    if (/\b(privacidad|legal|auditoria|seguridad|21719)\b/.test(haystack)) {
        return NEXT_STEPS['/infraestructura']
    }
    if (/\b(datos|analitica|medallion|polars|postgresql|arquitectura)\b/.test(haystack)) {
        return NEXT_STEPS['/automatizacion']
    }
    return NEXT_STEPS['/automatizacion']
}
