/**
 * Prerender estático de metas y datos estructurados para el build.
 *
 * El sitio es una SPA: `dist/index.html` es el único HTML que existe y es lo
 * que leen Google y los previews de WhatsApp/LinkedIn (ninguno ejecuta el JS
 * de React Helmet). Este script escribe ese HTML con las metas reales de cada
 * ruta, más un bloque `ld+json` con Organization/Person/WebSite/Services.
 *
 * Las metas salen de `src/data/seo.ts` (fuente única) y los artículos de
 * `src/data/blog.ts`; acá no se duplica ningún texto.
 *
 * Corre en `postbuild` — no toca el dev server y no depende de SSR.
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join, resolve, sep } from 'node:path'
import { NOT_FOUND_SEO, STATIC_SEO, SITE_URL, blogSeo } from '../src/data/seo.ts'
import type { SeoEntry } from '../src/data/seo.ts'
import { allBlogPosts } from '../src/data/blog.ts'
import { homeFaq } from '../src/data/faq.ts'
import { sanitizeLog } from '../src/data/sanitizeLog.ts'

const DIST = 'dist'
const BASE_URL = SITE_URL
const SITE_NAME = 'Buzzness'
const OG_IMAGE = `${BASE_URL}/og-image.jpg`

/**
 * Quita metas de una corrida anterior. Sin esto, ejecutar el script dos veces
 * sobre el mismo `dist/` acumula `<title>`, descriptions y canonicals.
 */
const PRERENDER_TAGS = [
    /<title\b[^>]*\bdata-seo="prerender"[^>]*>[\s\S]*?<\/title>/gi,
    /<script\b[^>]*\bdata-seo="prerender"[^>]*>[\s\S]*?<\/script>/gi,
    /<meta\b[^>]*\bdata-seo="prerender"[^>]*\/?>/gi,
    /<link\b[^>]*\bdata-seo="prerender"[^>]*\/?>/gi,
]

const stripPrerendered = (html: string): string => {
    const stripped = PRERENDER_TAGS.reduce((acc, pattern) => acc.replace(pattern, ''), html)
    // Quitar los tags deja las líneas de indentación que insertaba
    // `template.replace`. Dentro de <head> son whitespace insignificante, así
    // que las eliminamos; fuera del <head> (body y #root) no se toca nada.
    return stripped.replace(/<head\b[^>]*>[\s\S]*?<\/head>/i, (head) =>
        head
            .split('\n')
            .filter((line) => line.trim() !== '')
            .join('\n'),
    )
}

/** Metas por ruta: estáticas del manifiesto + un artículo por post del blog. */
const routes: SeoEntry[] = [...STATIC_SEO, ...allBlogPosts.map(blogSeo)]

/** Rutas válidas: segmentos en minúsculas, números y guiones, con `/` opcional. */
const SAFE_PATH = /^\/(?:[a-z0-9-]+\/?)*$/

/**
 * Rechaza rutas que no sean del sitio. Los slugs del blog vienen de Contentful,
 * así que una ruta con `"`, `..` o caracteres raros debe romper el build antes
 * de llegar al HTML o al filesystem.
 */
function assertSafePath(path: string): void {
    if (!SAFE_PATH.test(path)) {
        throw new Error(`prerender: ruta insegura "${sanitizeLog(path)}" (no cumple ${SAFE_PATH})`)
    }
}

/** Calcula la salida validando además que no escape de `dist/`. */
function outPathFor(path: string): string {
    assertSafePath(path)
    const outPath = path === '/' ? join(DIST, 'index.html') : join(DIST, path, 'index.html')
    const distRoot = resolve(DIST)
    if (!resolve(outPath).startsWith(distRoot + sep)) {
        throw new Error(
            `prerender: ruta "${sanitizeLog(path)}" escribe fuera de dist (${sanitizeLog(outPath)})`,
        )
    }
    return outPath
}

const SOCIAL_URLS = [
    'https://www.linkedin.com/in/crisalva1414/',
    'https://github.com/CrisAlva1414',
    'https://www.instagram.com/buzzness.cl/',
]

const POSTAL_ADDRESS = {
    '@type': 'PostalAddress',
    addressLocality: 'Santiago',
    addressRegion: 'Región Metropolitana',
    addressCountry: 'CL',
}

const ORGANIZATION_DESCRIPTION =
    'Automatización, páginas web, CRM Chatwoot, IA acotada e infraestructura para pymes en Chile. Precio cerrado, alcance por escrito; código, datos e infraestructura del cliente.'

const PERSON_DESCRIPTION =
    'Cristián Alvarado, desarrollador de software; estudia Ingeniería Civil Industrial en la Universidad de Santiago de Chile (USACH). Construye automatización, web, CRM e infraestructura para pymes en Chile.'

const structuredData = {
    '@context': 'https://schema.org',
    '@graph': [
        {
            '@type': 'Organization',
            '@id': `${BASE_URL}/#organization`,
            name: SITE_NAME,
            url: `${BASE_URL}/`,
            logo: `${BASE_URL}/icons/logo-black.svg`,
            description: ORGANIZATION_DESCRIPTION,
            founder: { '@id': `${BASE_URL}/#person` },
            email: 'cristian.alvarado@buzzness.cl',
            telephone: '+56937662776',
            sameAs: SOCIAL_URLS,
            address: POSTAL_ADDRESS,
            priceRange: 'Desde $200.000 CLP',
            areaServed: { '@type': 'Country', name: 'Chile' },
        },
        {
            '@type': 'Person',
            '@id': `${BASE_URL}/#person`,
            name: 'Cristián Alvarado',
            jobTitle: 'Desarrollador de software',
            description: PERSON_DESCRIPTION,
            url: `${BASE_URL}/sobre-mi`,
            email: 'mailto:cristian.alvarado@buzzness.cl',
            telephone: '+56937662776',
            sameAs: SOCIAL_URLS,
            affiliation: {
                '@type': 'CollegeOrUniversity',
                name: 'Universidad de Santiago de Chile',
                alternateName: 'USACH',
                url: 'https://www.usach.cl/',
            },
            worksFor: { '@id': `${BASE_URL}/#organization` },
        },
        {
            '@type': 'WebSite',
            '@id': `${BASE_URL}/#website`,
            url: `${BASE_URL}/`,
            name: SITE_NAME,
            publisher: { '@id': `${BASE_URL}/#organization` },
            inLanguage: 'es-CL',
        },
        {
            '@type': 'ProfessionalService',
            '@id': `${BASE_URL}/#service`,
            name: SITE_NAME,
            description: ORGANIZATION_DESCRIPTION,
            url: `${BASE_URL}/`,
            provider: { '@id': `${BASE_URL}/#organization` },
            telephone: '+56937662776',
            address: POSTAL_ADDRESS,
            priceRange: 'Desde $200.000 CLP',
            areaServed: { '@type': 'Country', name: 'Chile' },
        },
    ],
}

/**
 * Datos estructurados propios de una ruta. Se suman al `@graph` global solo
 * en el HTML de esa ruta, para no repetir Offer/Service en todo el sitio.
 */
const PAGE_STRUCTURED_DATA: Record<string, unknown> = {
    '/': {
        '@context': 'https://schema.org',
        '@graph': [
            {
                '@type': 'FAQPage',
                '@id': `${BASE_URL}/#faq`,
                mainEntity: homeFaq.map(({ question, answer }) => ({
                    '@type': 'Question',
                    name: question,
                    acceptedAnswer: {
                        '@type': 'Answer',
                        text: answer,
                    },
                })),
            },
        ],
    },
    '/pagina-web': {
        '@context': 'https://schema.org',
        '@graph': [
            {
                '@type': 'Service',
                '@id': `${BASE_URL}/pagina-web#service`,
                name: 'Página web en Chile para pymes',
                serviceType: 'Diseño y desarrollo de página web',
                description:
                    'Landing de una página o sitio corto de hasta 5 secciones (Inicio, Nosotros, Servicios, Blog, Contacto), responsive, con SEO on-page, medición, CTA de WhatsApp y formulario.',
                provider: { '@id': `${BASE_URL}/#organization` },
                areaServed: { '@type': 'Country', name: 'Chile' },
                offers: {
                    '@type': 'Offer',
                    price: '200000',
                    priceCurrency: 'CLP',
                    availability: 'https://schema.org/InStock',
                    url: `${BASE_URL}/pagina-web`,
                },
            },
            {
                '@type': 'BreadcrumbList',
                '@id': `${BASE_URL}/pagina-web#breadcrumb`,
                itemListElement: [
                    {
                        '@type': 'ListItem',
                        position: 1,
                        name: 'Inicio',
                        item: `${BASE_URL}/`,
                    },
                    {
                        '@type': 'ListItem',
                        position: 2,
                        name: 'Página web',
                        item: `${BASE_URL}/pagina-web`,
                    },
                ],
            },
        ],
    },
    '/automatizacion': {
        '@context': 'https://schema.org',
        '@graph': [
            {
                '@type': 'Service',
                '@id': `${BASE_URL}/automatizacion#service`,
                name: 'Automatización para empresas y pymes en Chile',
                serviceType: 'Automatización de procesos para pymes',
                description:
                    'Conectamos tienda, boleta electrónica vía proveedor autorizado, bodega y WhatsApp en un solo flujo. Diagnóstico, 1 a 3 flujos, integración con los sistemas actuales, documentación y handover.',
                provider: { '@id': `${BASE_URL}/#organization` },
                areaServed: { '@type': 'Country', name: 'Chile' },
                offers: {
                    '@type': 'AggregateOffer',
                    lowPrice: '200000',
                    highPrice: '400000',
                    priceCurrency: 'CLP',
                    url: `${BASE_URL}/automatizacion`,
                },
            },
            {
                '@type': 'BreadcrumbList',
                '@id': `${BASE_URL}/automatizacion#breadcrumb`,
                itemListElement: [
                    {
                        '@type': 'ListItem',
                        position: 1,
                        name: 'Inicio',
                        item: `${BASE_URL}/`,
                    },
                    {
                        '@type': 'ListItem',
                        position: 2,
                        name: 'Automatización',
                        item: `${BASE_URL}/automatizacion`,
                    },
                ],
            },
        ],
    },
    '/servicios': {
        '@context': 'https://schema.org',
        '@graph': [
            {
                '@type': 'ItemList',
                '@id': `${BASE_URL}/servicios#lines`,
                name: 'Líneas de servicio de Buzzness',
                itemListElement: [
                    {
                        '@type': 'ListItem',
                        position: 1,
                        item: {
                            '@type': 'Service',
                            name: 'Página web',
                            url: `${BASE_URL}/pagina-web`,
                        },
                    },
                    {
                        '@type': 'ListItem',
                        position: 2,
                        item: {
                            '@type': 'Service',
                            name: 'Automatización',
                            url: `${BASE_URL}/automatizacion`,
                        },
                    },
                    {
                        '@type': 'ListItem',
                        position: 3,
                        item: {
                            '@type': 'Service',
                            name: 'Continuidad de infraestructura',
                            url: `${BASE_URL}/infraestructura`,
                        },
                    },
                    {
                        '@type': 'ListItem',
                        position: 4,
                        item: {
                            '@type': 'Service',
                            name: 'CRM Chatwoot',
                            url: `${BASE_URL}/crm-chatwoot`,
                        },
                    },
                    {
                        '@type': 'ListItem',
                        position: 5,
                        item: {
                            '@type': 'Service',
                            name: 'IA acotada',
                            url: `${BASE_URL}/ia-para-pymes`,
                        },
                    },
                ],
            },
            {
                '@type': 'Service',
                '@id': `${BASE_URL}/servicios#service`,
                name: 'Automatización, web y continuidad para pymes en Chile',
                serviceType: 'Página web, automatización, CRM, IA acotada y continuidad',
                provider: { '@id': `${BASE_URL}/#organization` },
                areaServed: { '@type': 'Country', name: 'Chile' },
                url: `${BASE_URL}/servicios`,
            },
            {
                '@type': 'BreadcrumbList',
                '@id': `${BASE_URL}/servicios#breadcrumb`,
                itemListElement: [
                    {
                        '@type': 'ListItem',
                        position: 1,
                        name: 'Inicio',
                        item: `${BASE_URL}/`,
                    },
                    {
                        '@type': 'ListItem',
                        position: 2,
                        name: 'Servicios',
                        item: `${BASE_URL}/servicios`,
                    },
                ],
            },
        ],
    },
    '/crm-chatwoot': {
        '@context': 'https://schema.org',
        '@graph': [
            {
                '@type': 'Service',
                '@id': `${BASE_URL}/crm-chatwoot#service`,
                name: 'CRM Chatwoot open source para pymes en Chile',
                serviceType: 'Implementación de CRM Chatwoot',
                description:
                    'Instalación de Chatwoot en tu servidor con WhatsApp, chat web e Instagram en una sola bandeja, etapas y etiquetas, hasta 5 usuarios, respaldo diario probado y capacitación. Implementación desde $250.000 CLP; Continuidad del CRM · $60.000 CLP/mes.',
                provider: { '@id': `${BASE_URL}/#organization` },
                areaServed: { '@type': 'Country', name: 'Chile' },
                offers: [
                    {
                        '@type': 'Offer',
                        name: 'Implementación Chatwoot',
                        price: '250000',
                        priceCurrency: 'CLP',
                        availability: 'https://schema.org/InStock',
                        url: `${BASE_URL}/crm-chatwoot`,
                    },
                    {
                        '@type': 'Offer',
                        name: 'Continuidad del CRM',
                        price: '60000',
                        priceCurrency: 'CLP',
                        availability: 'https://schema.org/InStock',
                        url: `${BASE_URL}/crm-chatwoot`,
                        priceSpecification: {
                            '@type': 'UnitPriceSpecification',
                            price: '60000',
                            priceCurrency: 'CLP',
                            unitCode: 'MON',
                            unitText: 'mes',
                        },
                    },
                ],
            },
            {
                '@type': 'BreadcrumbList',
                '@id': `${BASE_URL}/crm-chatwoot#breadcrumb`,
                itemListElement: [
                    {
                        '@type': 'ListItem',
                        position: 1,
                        name: 'Inicio',
                        item: `${BASE_URL}/`,
                    },
                    {
                        '@type': 'ListItem',
                        position: 2,
                        name: 'Chatwoot',
                        item: `${BASE_URL}/crm-chatwoot`,
                    },
                ],
            },
        ],
    },
    '/ia-para-pymes': {
        '@context': 'https://schema.org',
        '@graph': [
            {
                '@type': 'Service',
                '@id': `${BASE_URL}/ia-para-pymes#service`,
                name: 'IA para pymes en Chile',
                serviceType: 'Implementación de IA acotada para pymes',
                description:
                    'Diagnóstico (1 sesión) + implementación de 1 caso de uso acotado con tus datos, integración básica, prueba con casos reales, medición, documentación y handover.',
                provider: { '@id': `${BASE_URL}/#organization` },
                areaServed: { '@type': 'Country', name: 'Chile' },
                offers: {
                    '@type': 'Offer',
                    price: '350000',
                    priceCurrency: 'CLP',
                    availability: 'https://schema.org/InStock',
                    url: `${BASE_URL}/ia-para-pymes`,
                },
            },
            {
                '@type': 'BreadcrumbList',
                '@id': `${BASE_URL}/ia-para-pymes#breadcrumb`,
                itemListElement: [
                    {
                        '@type': 'ListItem',
                        position: 1,
                        name: 'Inicio',
                        item: `${BASE_URL}/`,
                    },
                    {
                        '@type': 'ListItem',
                        position: 2,
                        name: 'IA para pymes',
                        item: `${BASE_URL}/ia-para-pymes`,
                    },
                ],
            },
        ],
    },
    '/infraestructura': {
        '@context': 'https://schema.org',
        '@graph': [
            {
                '@type': 'Service',
                '@id': `${BASE_URL}/infraestructura#service`,
                name: 'Infraestructura y continuidad para pymes en Chile',
                serviceType: 'Auditoría, respaldo, monitoreo y accesos documentados',
                description:
                    'Auditamos la infraestructura, dejamos respaldos que se puedan restaurar, monitoreo y accesos documentados. Auditoría y setup desde $250.000 CLP; Continuidad de infraestructura · $80.000 CLP/mes.',
                provider: { '@id': `${BASE_URL}/#organization` },
                areaServed: { '@type': 'Country', name: 'Chile' },
                offers: [
                    {
                        '@type': 'Offer',
                        name: 'Auditoría + setup',
                        price: '250000',
                        priceCurrency: 'CLP',
                        availability: 'https://schema.org/InStock',
                        url: `${BASE_URL}/infraestructura`,
                    },
                    {
                        '@type': 'Offer',
                        name: 'Continuidad de infraestructura',
                        price: '80000',
                        priceCurrency: 'CLP',
                        availability: 'https://schema.org/InStock',
                        url: `${BASE_URL}/infraestructura`,
                        priceSpecification: {
                            '@type': 'UnitPriceSpecification',
                            price: '80000',
                            priceCurrency: 'CLP',
                            unitCode: 'MON',
                            unitText: 'mes',
                        },
                    },
                ],
            },
            {
                '@type': 'BreadcrumbList',
                '@id': `${BASE_URL}/infraestructura#breadcrumb`,
                itemListElement: [
                    {
                        '@type': 'ListItem',
                        position: 1,
                        name: 'Inicio',
                        item: `${BASE_URL}/`,
                    },
                    {
                        '@type': 'ListItem',
                        position: 2,
                        name: 'Infraestructura',
                        item: `${BASE_URL}/infraestructura`,
                    },
                ],
            },
        ],
    },
    '/blog': {
        '@context': 'https://schema.org',
        '@graph': [
            {
                '@type': 'CollectionPage',
                '@id': `${BASE_URL}/blog#page`,
                name: 'Blog — Buzzness',
                url: `${BASE_URL}/blog`,
                isPartOf: { '@id': `${BASE_URL}/#website` },
                inLanguage: 'es-CL',
            },
            {
                '@type': 'BreadcrumbList',
                '@id': `${BASE_URL}/blog#breadcrumb`,
                itemListElement: [
                    {
                        '@type': 'ListItem',
                        position: 1,
                        name: 'Inicio',
                        item: `${BASE_URL}/`,
                    },
                    {
                        '@type': 'ListItem',
                        position: 2,
                        name: 'Blog',
                        item: `${BASE_URL}/blog`,
                    },
                ],
            },
        ],
    },
}

/** Article + BreadcrumbList por post del blog (se genera desde allBlogPosts). */
function blogPostStructuredData(slug: string): unknown | undefined {
    const post = allBlogPosts.find((item) => item.slug === slug)
    if (!post) return undefined
    const pageUrl = `${BASE_URL}/blog/${post.slug}`
    return {
        '@context': 'https://schema.org',
        '@graph': [
            {
                '@type': 'Article',
                '@id': `${pageUrl}#article`,
                headline: post.title,
                description: post.excerpt,
                datePublished: post.publishedAt,
                dateModified: post.updatedAt ?? post.publishedAt,
                author: { '@id': `${BASE_URL}/#person` },
                publisher: { '@id': `${BASE_URL}/#organization` },
                mainEntityOfPage: { '@type': 'WebPage', '@id': pageUrl },
                url: pageUrl,
                image: OG_IMAGE,
                inLanguage: 'es-CL',
            },
            {
                '@type': 'BreadcrumbList',
                '@id': `${pageUrl}#breadcrumb`,
                itemListElement: [
                    {
                        '@type': 'ListItem',
                        position: 1,
                        name: 'Inicio',
                        item: `${BASE_URL}/`,
                    },
                    {
                        '@type': 'ListItem',
                        position: 2,
                        name: 'Blog',
                        item: `${BASE_URL}/blog`,
                    },
                    {
                        '@type': 'ListItem',
                        position: 3,
                        name: post.title,
                        item: pageUrl,
                    },
                ],
            },
        ],
    }
}

/**
 * Serializa JSON para incrustar en un `<script>`: escapa `<` para que un
 * título con `</script>` no pueda cerrar el bloque antes de tiempo.
 */
const serializeJsonLd = (value: unknown): string => JSON.stringify(value).replace(/</g, '\\u003c')

const escapeAttr = (value: string): string =>
    value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

interface StaticSitemapMeta {
    priority: string
    lastmod: string
}

/**
 * Prioridad y fecha de última modificación de cada ruta estática en el
 * sitemap. Ambas son obligatorias: una ruta nueva sin metadata rompe el build.
 */
const STATIC_SITEMAP_META: Record<string, StaticSitemapMeta> = {
    '/': { priority: '1.0', lastmod: '2026-12-15' },
    '/servicios': { priority: '0.9', lastmod: '2026-12-15' },
    '/pagina-web': { priority: '0.9', lastmod: '2026-12-15' },
    '/automatizacion': { priority: '0.9', lastmod: '2026-12-15' },
    '/crm-chatwoot': { priority: '0.9', lastmod: '2026-12-15' },
    '/ia-para-pymes': { priority: '0.9', lastmod: '2026-12-15' },
    '/infraestructura': { priority: '0.9', lastmod: '2026-12-15' },
    '/proyectos': { priority: '0.8', lastmod: '2026-12-15' },
    '/sobre-mi': { priority: '0.8', lastmod: '2026-12-15' },
    '/contacto': { priority: '0.8', lastmod: '2026-12-15' },
    '/blog': { priority: '0.7', lastmod: '2026-12-15' },
    '/privacidad': { priority: '0.3', lastmod: '2026-12-14' },
    '/terminos': { priority: '0.3', lastmod: '2026-12-14' },
}
const BLOG_POST_PRIORITY = '0.6'
const SITEMAP_DATE = /^(\d{4}-\d{2}-\d{2})(?:T|$)/

const postPublishedAt = new Map(
    allBlogPosts.map((post) => [`/blog/${post.slug}`, post.publishedAt]),
)

function parseSitemapDate(path: string, raw: string): string {
    const match = SITEMAP_DATE.exec(raw)
    const date = match?.[1]
    const parsed = date === undefined ? undefined : new Date(`${date}T00:00:00Z`)
    if (
        date === undefined ||
        parsed === undefined ||
        Number.isNaN(parsed.getTime()) ||
        parsed.toISOString().slice(0, 10) !== date
    ) {
        throw new Error(
            `prerender: fecha inválida "${sanitizeLog(raw)}" para "${sanitizeLog(path)}"`,
        )
    }
    return date
}

function sitemapMetaFor(path: string): StaticSitemapMeta {
    if (path.startsWith('/blog/')) {
        const raw = postPublishedAt.get(path)
        if (raw === undefined) {
            throw new Error(`prerender: falta lastmod de sitemap para "${sanitizeLog(path)}"`)
        }
        return { priority: BLOG_POST_PRIORITY, lastmod: parseSitemapDate(path, raw) }
    }

    const meta = STATIC_SITEMAP_META[path]
    // Una ruta estática nueva sin prioridad o sin lastmod explícitos debe romper
    // el build en vez de publicarse con metadata incompleta.
    if (meta === undefined || meta.priority === undefined) {
        throw new Error(`prerender: falta prioridad de sitemap para "${sanitizeLog(path)}"`)
    }
    if (meta.lastmod === undefined) {
        throw new Error(`prerender: falta lastmod de sitemap para "${sanitizeLog(path)}"`)
    }
    return { priority: meta.priority, lastmod: parseSitemapDate(path, meta.lastmod) }
}

function buildSitemap(entries: SeoEntry[]): string {
    const urls = entries.map(({ path }) => {
        const loc = `${BASE_URL}${path === '/' ? '/' : path}`
        const { priority, lastmod } = sitemapMetaFor(path)
        return [
            '  <url>',
            `    <loc>${escapeAttr(loc)}</loc>`,
            `    <lastmod>${lastmod}</lastmod>`,
            `    <priority>${priority}</priority>`,
            '  </url>',
        ].join('\n')
    })
    return [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
        ...urls,
        '</urlset>',
        '',
    ].join('\n')
}

function buildHead({ path, title, description, noindex, type }: SeoEntry) {
    const url = `${BASE_URL}${path === '/' ? '/' : path}`
    const pageData =
        PAGE_STRUCTURED_DATA[path] ??
        (path.startsWith('/blog/')
            ? blogPostStructuredData(path.slice('/blog/'.length))
            : undefined)
    return [
        `<title data-seo="prerender">${escapeAttr(title)}</title>`,
        `<meta name="description" content="${escapeAttr(description)}" data-seo="prerender" />`,
        ...(noindex ? ['<meta name="robots" content="noindex" data-seo="prerender" />'] : []),
        `<meta property="og:type" content="${escapeAttr(type ?? 'website')}" data-seo="prerender" />`,
        `<meta property="og:site_name" content="${SITE_NAME}" data-seo="prerender" />`,
        `<meta property="og:locale" content="es_CL" data-seo="prerender" />`,
        `<meta property="og:title" content="${escapeAttr(title)}" data-seo="prerender" />`,
        `<meta property="og:description" content="${escapeAttr(description)}" data-seo="prerender" />`,
        `<meta property="og:url" content="${escapeAttr(url)}" data-seo="prerender" />`,
        `<meta property="og:image" content="${OG_IMAGE}" data-seo="prerender" />`,
        `<meta property="og:image:width" content="1200" data-seo="prerender" />`,
        `<meta property="og:image:height" content="630" data-seo="prerender" />`,
        '<meta name="twitter:card" content="summary_large_image" data-seo="prerender" />',
        `<meta name="twitter:title" content="${escapeAttr(title)}" data-seo="prerender" />`,
        `<meta name="twitter:description" content="${escapeAttr(description)}" data-seo="prerender" />`,
        `<meta name="twitter:image" content="${OG_IMAGE}" data-seo="prerender" />`,
        `<link rel="canonical" href="${escapeAttr(url)}" data-seo="prerender" />`,
        `<script type="application/ld+json" data-seo="prerender">${serializeJsonLd(structuredData)}</script>`,
        ...(pageData
            ? [
                  `<script type="application/ld+json" data-seo="prerender">${serializeJsonLd(pageData)}</script>`,
              ]
            : []),
    ].join('\n        ')
}

// Pre-validar todas las salidas antes de escribir: si una ruta es inválida,
// `dist/` queda intacto en vez de parcialmente escrito.
const outputs = routes.map((route) => ({ route, outPath: outPathFor(route.path) }))

// Dos entradas que resuelven al mismo archivo se pisan sin aviso: dos posts con
// el mismo slug, o `/blog` y `/blog/`. Fallar antes de escribir cualquier cosa.
const seenOutputs = new Map<string, string>()
for (const { route, outPath } of outputs) {
    const previousPath = seenOutputs.get(outPath)
    if (previousPath !== undefined) {
        throw new Error(
            `prerender: ruta de salida duplicada "${sanitizeLog(outPath)}" — ` +
                `"${sanitizeLog(previousPath)}" y "${sanitizeLog(route.path)}" escriben el mismo archivo`,
        )
    }
    seenOutputs.set(outPath, route.path)
}

assertSafePath(NOT_FOUND_SEO.path)
const notFoundOutPath = join(DIST, '404.html')

// Se arma antes de escribir cualquier HTML para que un error de prioridad o de
// fecha deje `dist/` intacto.
const sitemap = buildSitemap(routes)

const template = stripPrerendered(readFileSync(join(DIST, 'index.html'), 'utf8'))

for (const { route, outPath } of outputs) {
    const html = template.replace('</head>', () => `    ${buildHead(route)}\n    </head>`)
    mkdirSync(dirname(outPath), { recursive: true })
    writeFileSync(outPath, html)
    console.log('prerender', sanitizeLog(route.path), '→', sanitizeLog(outPath))
}

// Copia de respaldo para el rewrite de Vercel: si una ruta no existe como
// archivo, se sirve esta página 404 (no la home) con metas propias y noindex.
// Siempre se sobrescribe para que un 404 viejo no conserve metas obsoletas.
writeFileSync(
    notFoundOutPath,
    template.replace('</head>', () => `    ${buildHead(NOT_FOUND_SEO)}\n    </head>`),
)
console.log('prerender', sanitizeLog(NOT_FOUND_SEO.path), '→', sanitizeLog(notFoundOutPath))

// El sitemap sale de la misma lista que los HTML: si un post entra al blog,
// entra al sitemap sin edición manual. `NOT_FOUND_SEO` queda fuera a propósito.
writeFileSync(join(DIST, 'sitemap.xml'), sitemap)
console.log('prerender sitemap →', join(DIST, 'sitemap.xml'))
