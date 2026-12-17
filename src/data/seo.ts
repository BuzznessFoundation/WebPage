/**
 * Fuente única de metas por ruta.
 *
 * Lo consumen a la vez React Helmet (`SeoMeta`) y el prerender del build
 * (`scripts/prerender-meta.ts`), así que los textos no se duplican. Las rutas
 * legales replican lo que hoy pasan sus páginas a `<SeoMeta>`.
 *
 * Este módulo no importa `src/data/blog.ts` a propósito: lo consumen todas las
 * páginas y no debe arrastrar el corpus completo del blog al bundle.
 */

import { sanitizeLog } from './sanitizeLog.ts'

export const SITE_URL = 'https://buzzness.cl'

export interface SeoEntry {
    path: string
    title: string
    description: string
    noindex?: boolean
    type?: 'website' | 'article'
}

export const STATIC_SEO: SeoEntry[] = [
    {
        path: '/',
        title: 'Buzzness — Automatización y sistemas a medida en Chile',
        description:
            'Automatización, CRM y sistemas a medida para pymes en Chile. Software propio, sin suscripciones sorpresa y sin depender de plataformas de terceros.',
    },
    {
        path: '/servicios',
        title: 'Automatización, web y continuidad para pymes en Chile | Buzzness',
        description:
            'Página web, automatización, CRM Chatwoot, IA acotada y continuidad para pymes chilenas. Precio de entrada y alcance por escrito en cada línea.',
    },
    {
        path: '/pagina-web',
        title: 'Página web en Chile para pymes: $200.000, 2 jornadas | Buzzness',
        description:
            'Página web en Chile para pymes con precio cerrado: landing o sitio corto de hasta 5 secciones por $200.000. Medición, WhatsApp y el código en tus manos.',
    },
    {
        path: '/automatizacion',
        title: 'Automatización para empresas y pymes en Chile | Buzzness',
        description:
            'Automatización de procesos para pymes en Chile: conectamos Shopify, boleta, bodega y WhatsApp en un solo flujo. Desde $200.000, alcance por escrito. Ejemplo ilustrativo.',
    },
    {
        path: '/crm-chatwoot',
        title: 'CRM Chatwoot en Chile para pymes | desde $250.000 | Buzzness',
        description:
            'CRM open source para pymes en Chile: instalamos Chatwoot en tu servidor con WhatsApp, chat web e Instagram en una bandeja. Desde $250.000, hasta 5 usuarios. n=1.',
    },
    {
        path: '/ia-para-pymes',
        title: 'Implementar IA en tu pyme en Chile | desde $350.000 | Buzzness',
        description:
            'Cómo implementar IA en una pyme chilena: diagnóstico + un caso de uso acotado con tus datos. Desde $350.000 CLP, 1–2 semanas y alcance por escrito.',
    },
    {
        path: '/infraestructura',
        title: 'Respaldo, NAS y monitoreo para pymes en Chile | Buzzness',
        description:
            'Respaldo y monitoreo para pymes en Chile: auditoría, setup de NAS y backups probados. Desde $250.000 y continuidad de infraestructura desde $80.000/mes. Accesos documentados. n=1.',
    },
    {
        path: '/proyectos',
        title: 'Proyectos — Buzzness',
        description:
            'Sistemas en producción, laboratorio propio e investigación aplicada: flotas robóticas, pipelines de ventas sobre Chatwoot, infraestructura self-hosted e IoT.',
    },
    {
        path: '/sobre-mi',
        title: 'Sobre mí — Cristián Alvarado, desarrollador de software | Buzzness',
        description:
            'Cristián Alvarado, desarrollador de software; estudia Ingeniería Civil Industrial en la USACH. Buzzness, Santiago, Chile: automatización, web e infraestructura para pymes.',
    },
    {
        path: '/contacto',
        title: 'Contacto — Buzzness',
        description:
            'Cuéntame qué proceso te está consumiendo tiempo. Respondo con un diagnóstico concreto y una propuesta de alcance, sin compromiso.',
    },
    {
        path: '/blog',
        title: 'Blog — Buzzness',
        description:
            'Notas de ingeniería aplicada: automatización, self-hosting, agentes de IA y decisiones técnicas explicadas con el problema real detrás.',
    },
    {
        path: '/privacidad',
        title: 'Política de privacidad — Buzzness',
        description:
            'Política de privacidad de Buzzness: qué datos recopilamos, cómo usamos analytics con consentimiento y cómo ejercer tus derechos.',
    },
    {
        path: '/terminos',
        title: 'Términos y condiciones — Buzzness',
        description:
            'Términos de servicio de Buzzness. Trabajo profesional, comunicación directa y responsabilidad compartida. Sin suscripciones escondidas.',
    },
]

/**
 * Meta de la página 404. Vive fuera de `STATIC_SEO` a propósito: solo se usa
 * para escribir `dist/404.html`, no para generar `dist/404/`.
 */
export const NOT_FOUND_SEO: SeoEntry = {
    path: '/404',
    title: 'Página no encontrada — Buzzness',
    description:
        'La página que buscas no existe o cambió de dirección. Revisa la URL o vuelve al inicio para encontrar lo que necesitas.',
    noindex: true,
    type: 'website',
}

/** Busca la meta de una ruta estática. Devuelve `undefined` si no está listada. */
export function seoForPath(path: string): SeoEntry | undefined {
    if (path === NOT_FOUND_SEO.path) return NOT_FOUND_SEO
    return STATIC_SEO.find((entry) => entry.path === path)
}

/**
 * Arma la meta de un artículo del blog sin importar el corpus completo.
 *
 * Un slug vacío o de solo espacios generaría `/blog/`, que es la ruta del
 * índice: el prerender la aceptaría como segura y pisaría `dist/blog/index.html`.
 * Fallamos acá, al construir el manifiesto, antes de cualquier escritura.
 */
export function blogSeo(post: { title: string; excerpt: string; slug: string }): SeoEntry {
    if (post.slug.trim() === '') {
        throw new Error(
            `seo: el post "${sanitizeLog(post.title)}" tiene un slug vacío; ` +
                'no se puede generar una ruta de blog',
        )
    }
    return {
        path: `/blog/${post.slug}`,
        title: post.title,
        description: post.excerpt,
        type: 'article',
    }
}
