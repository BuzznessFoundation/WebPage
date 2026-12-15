/**
 * Catálogo de /servicios — fuente única del modelo de datos de la página.
 *
 * Los servicios de nivel 01/02 exponen precio de entrada ("desde").
 * Los especializados y las auditorías se coordinan por propuesta.
 */

export interface CatalogService {
    slug: string
    title: string
    hook: string
    includes: string[]
    price?: string
    tag: string
    tier: 'primary' | 'implementation' | 'specialist'
}

export interface AuditService {
    slug: string
    title: string
    hook: string
    includes: string[]
    detail: string
    limitation: string
}

export const primaryServices: CatalogService[] = [
    {
        slug: 'desarrollo-web',
        title: 'Desarrollo web',
        hook: 'Sitios y aplicaciones a medida. Código propio, sin WordPress, sin plugins.',
        includes: [
            'Sitio de conversión',
            'Apps web internas',
            'Migración desde plantilla',
            'Velocidad y accesibilidad AA',
        ],
        price: 'desde $200.000 + IVA',
        tag: 'WEB · PRODUCTO',
        tier: 'primary',
    },
    {
        slug: 'desarrollo-movil',
        title: 'Desarrollo móvil',
        hook: 'Apps iOS y Android sin backend: pantallas, navegación y contenido ya definido.',
        includes: [
            'App nativa o cross-platform',
            'Contenido estático, sin panel ni pagos',
            'Publicación en stores',
        ],
        price: 'desde $800.000 + IVA',
        tag: 'IOS · ANDROID',
        tier: 'primary',
    },
    {
        slug: 'meta-ads',
        title: 'Meta Ads',
        hook: 'Campañas que se miden en conversaciones, no en likes.',
        includes: [
            'Pixel y eventos',
            'Campañas a WhatsApp',
            'Creativos',
            'Reporte de costo por conversación',
        ],
        price: 'desde $120.000 + IVA/mes',
        tag: 'PUBLICIDAD · SOCIAL',
        tier: 'primary',
    },
    {
        slug: 'google-ads',
        title: 'Google Ads',
        hook: 'Búsqueda con intención de compra. Cada peso rastreable.',
        includes: ['Keyword research', 'Search + Performance Max', 'Conversiones', 'Remarketing'],
        price: 'desde $120.000 + IVA/mes',
        tag: 'PUBLICIDAD · SEARCH',
        tier: 'primary',
    },
]

export const implementationServices: CatalogService[] = [
    {
        slug: 'crm-y-conversaciones',
        title: 'CRM y conversaciones',
        hook: 'Deja de buscar clientes entre tu teléfono, el correo y tres hojas de cálculo.',
        includes: ['Chatwoot + WhatsApp Business API', 'Bandeja única', 'Etiquetado y seguimiento'],
        price: 'desde $180.000 + IVA',
        tag: 'CHATWOOT',
        tier: 'implementation',
    },
    {
        slug: 'automatizaciones',
        title: 'Automatizaciones',
        hook: 'Que las tareas repetitivas las haga un robot a las 3 de la mañana.',
        includes: ['Flujos en n8n', 'Scripts a medida', 'Alertas cuando algo falla'],
        price: 'desde $140.000 + IVA',
        tag: 'N8N · SCRIPTS',
        tier: 'implementation',
    },
    {
        slug: 'analytics-y-medicion',
        title: 'Analytics y medición',
        hook: 'Saber qué anuncio trajo clientes, no cuál tuvo más likes.',
        includes: ['GA4 y eventos de contacto', 'Dashboards propios', 'Atribución por canal'],
        price: 'desde $90.000 + IVA',
        tag: 'GA4 · DASHBOARDS',
        tier: 'implementation',
    },
    {
        slug: 'pasarelas-de-pago',
        title: 'Pasarelas de pago',
        hook: 'Cobrar en línea sin que se te escape un pago.',
        includes: ['Webpay / Mercado Pago', 'Cobros recurrentes', 'Conciliación'],
        price: 'desde $120.000 + IVA',
        tag: 'WEBPAY · MERCADO PAGO',
        tier: 'implementation',
    },
    {
        slug: 'integraciones-sii-facturacion-y-banca',
        title: 'Integraciones SII, facturación y banca',
        hook: 'Que las boletas, los pagos y el SII se sincronicen solos.',
        includes: [
            'DTE y boletas',
            'Conciliación bancaria',
            'Exportación de datos para tu contador',
        ],
        price: 'desde $250.000 + IVA',
        tag: 'SII · DTE',
        tier: 'implementation',
    },
    {
        slug: 'correo-transaccional-y-dominio',
        title: 'Correo transaccional y dominio',
        hook: 'Tus correos llegan a la bandeja, no al spam.',
        includes: ['Resend / SMTP propio', 'DNS y entregabilidad', 'Plantillas'],
        price: 'desde $60.000 + IVA',
        tag: 'RESEND · SMTP',
        tier: 'implementation',
    },
    {
        slug: 'optimizacion-para-ia',
        title: 'Optimización para IA (GEO)',
        hook: 'Que Google y los modelos de IA te citen bien.',
        includes: ['Contenido citable', 'Datos estructurados', 'Entidad de marca consistente'],
        price: 'desde $100.000 + IVA',
        tag: 'GEO · SEO',
        tier: 'implementation',
    },
    {
        slug: 'copywriting-web',
        title: 'Copywriting web',
        hook: 'Textos de landing con investigación de audiencia.',
        includes: ['Investigación de audiencia', 'Mensaje y oferta', 'Textos por sección'],
        price: 'desde $80.000 + IVA',
        tag: 'COPY · CONVERSIÓN',
        tier: 'implementation',
    },
]

export const specialistServices: CatalogService[] = [
    {
        slug: 'herramientas-propietarias',
        title: 'Herramientas propietarias',
        hook: 'Software hecho para tu operación y solo para tu operación.',
        includes: ['Módulos a medida', 'Integración con lo existente', 'Código tuyo'],
        tag: 'A MEDIDA',
        tier: 'specialist',
    },
    {
        slug: 'gestion-de-servidores-e-infraestructura',
        title: 'Gestión de servidores e infraestructura',
        hook: 'Monitoreo, backups, actualizaciones y alertas.',
        includes: ['Monitoreo', 'Backups probados', 'Actualizaciones y alertas'],
        tag: 'INFRAESTRUCTURA',
        tier: 'specialist',
    },
    {
        slug: 'nube-privada-y-nas',
        title: 'Nube privada y NAS',
        hook: 'Tus archivos y sistemas en tu propia infraestructura, sin depender de un SaaS.',
        includes: ['NAS propio', 'Accesos y respaldos', 'Sin cuota por usuario'],
        tag: 'SELF-HOSTED',
        tier: 'specialist',
    },
    {
        slug: 'agentes-de-ia-en-tu-infraestructura',
        title: 'Agentes de IA en tu infraestructura',
        hook: 'Un agente conectado a tus datos y sistemas.',
        includes: ['Datos y herramientas propias', 'Permisos acotados', 'Operación monitoreada'],
        tag: 'IA PRIVADA',
        tier: 'specialist',
    },
]

export const allServices: CatalogService[] = [
    ...primaryServices,
    ...implementationServices,
    ...specialistServices,
]

export const auditServices: AuditService[] = [
    {
        slug: 'auditoria-de-proteccion-de-datos',
        title: 'Auditoría de Protección de Datos',
        hook: 'Si guardás nombre, RUT, teléfono o dirección de tus clientes, la ley te aplica. Casi nadie lo tiene documentado.',
        includes: [
            'Inventario de datos y dónde viven',
            'Base de licitud por tratamiento',
            'Política, avisos y consentimientos',
            'Derechos del titular (ARCO)',
            'Encargados y contratos con terceros',
            'Seguridad mínima y accesos',
            'Hallazgos priorizados y hoja de ruta',
        ],
        detail: 'Informe PDF 25–40 páginas + matriz de hallazgos + sesión de 60 min. Plazo: 2–3 semanas.',
        limitation:
            'No es asesoría legal ni reemplaza al abogado. Es el diagnóstico técnico y documental que tu abogado va a necesitar igual.',
    },
    {
        slug: 'auditoria-de-ciberseguridad',
        title: 'Auditoría de Ciberseguridad',
        hook: 'El día que te hackean no perdés la web. Perdés la base de clientes, la facturación y la tranquilidad — en ese orden.',
        includes: [
            'Reconocimiento externo',
            'OWASP Top 10 en web y app',
            'Servidores, TLS y accesos',
            'Respaldos y restauración',
            'Identidades y 2FA',
            'SPF, DKIM y DMARC',
            'Dependencias y secretos expuestos',
            'Plan de remediación priorizado',
        ],
        detail: 'Externa: 5–7 días. Completa con accesos, respaldos e identidades: 2–3 semanas.',
        limitation:
            'Ninguna auditoría garantiza inmunidad. Garantiza que sabés dónde estás parado y qué arreglar primero.',
    },
    {
        slug: 'diagnostico-tecnico-web',
        title: 'Diagnóstico técnico web',
        hook: 'Core Web Vitals, indexación, datos estructurados y accesibilidad AA.',
        includes: [
            'Core Web Vitals',
            'Indexación y metas',
            'Datos estructurados',
            'Accesibilidad AA',
            'Seguridad básica de cabeceras',
        ],
        detail: 'Informe PDF + plan priorizado.',
        limitation: 'Es un diagnóstico, no una implementación.',
    },
]

/**
 * Tier de un servicio por slug, para etiquetar la vista directa (`?servicio=`).
 * Los servicios (primary/implementation/specialist) exponen su `tier`; las
 * auditorías devuelven `'audit'`. Devuelve undefined si el slug no existe.
 */
export function getServiceTier(slug: string): string | undefined {
    const service = allServices.find((item) => item.slug === slug)
    if (service) return service.tier
    if (auditServices.some((item) => item.slug === slug)) return 'audit'
    return undefined
}

/**
 * Líneas con landing propia (`/pagina-web`-style) que se pueden preseleccionar
 * en `/contacto?servicio=`. Se mantienen fuera de `allServices` para no
 * mezclarlas con el catálogo histórico de SKU.
 */
export const landingContactServices: Array<{ slug: string; title: string }> = [
    { slug: 'crm-chatwoot', title: 'Chatwoot · desde $250.000' },
    { slug: 'ia-para-pymes', title: 'IA para pymes · desde $350.000' },
    { slug: 'infraestructura', title: 'Infraestructura · desde $250.000' },
]

/**
 * Servicios + auditorías + líneas con landing como lista plana para el
 * selector de `/contacto`. Solo expone lo mínimo (slug/title) para pintar el
 * chip y prefijar el mensaje.
 */
export const allContactServices: Array<{ slug: string; title: string }> = [
    ...allServices,
    ...auditServices,
    ...landingContactServices,
].map(({ slug, title }) => ({ slug, title }))

export interface ProcessStep {
    title: string
    description: string
}

export const processSteps: ProcessStep[] = [
    {
        title: 'Diagnóstico',
        description:
            '20 minutos para entender cómo entra la plata en tu negocio y qué te está frenando.',
    },
    {
        title: 'Propuesta',
        description: 'Alcance, precio y plazo por escrito. Si no lo necesitás, te lo decimos.',
    },
    {
        title: 'Ejecución',
        description: 'Construimos, medimos y operamos. El código y los datos quedan tuyos.',
    },
]

export interface Faq {
    question: string
    answer: string
}

export const faqs: Faq[] = [
    {
        question: '¿Cuánto cuesta una página web?',
        answer: 'Desde $200.000 + IVA una página de 3 o 4 secciones con botón de WhatsApp, mapa y dominio con SSL. Ese es el piso: una tienda con catálogo, un sitio corporativo con integraciones o un marketplace suben según lo que haya que construir. El precio se cierra por escrito antes de empezar, no después.',
    },
    {
        question: '¿Ese precio es con IVA?',
        answer: 'No. Todos los precios publicados son netos, en pesos chilenos, y el IVA va aparte. Si preferís ver el total, se multiplica por 1,19 y te lo dejamos en la propuesta.',
    },
    {
        question:
            '¿Por qué una app móvil cuesta desde $800.000 y otras agencias cobran varios millones?',
        answer: 'Porque no es lo mismo. Ese precio es una app sin backend: pantallas, navegación y contenido ya definido, sin panel, sin base de datos propia y sin pagos dentro de la app. Cuando el proyecto necesita backend, usuarios, administrador o integración con tus sistemas, cambia de categoría y se cotiza aparte.',
    },
    {
        question: '¿Qué puedo empezar con poco presupuesto?',
        answer: 'El correo transaccional con dominio ($60.000 + IVA) o el copywriting de una landing ($80.000 + IVA). Si el problema es que no sabés qué está fallando, el diagnóstico técnico web es la forma más barata de averiguarlo antes de invertir en desarrollo.',
    },
    {
        question: '¿La gestión de anuncios incluye las fotos, los videos y los textos?',
        answer: 'No. El fee desde $120.000 + IVA/mes es gestión: campañas, segmentación, eventos, optimización y reporte. El contenido (piezas, fotos, video, textos) se cotiza aparte, y la inversión publicitaria va siempre a tu nombre y aparte del fee. Si querés saberlo en dinero real: se mide costo por conversación, no likes.',
    },
    {
        question: '¿Trabajan con WordPress, Shopify u Odoo?',
        answer: 'Sí, cuando esas herramientas ya resuelven el problema. Conectamos, migramos e integramos lo que existe en vez de rehacerlo por moda. Lo que no hacemos es vender una plantilla como si fuera desarrollo a medida.',
    },
    {
        question: '¿El código y los datos quedan míos?',
        answer: 'Sí. El código, la base de datos, el dominio y las cuentas publicitarias quedan a tu nombre. No hay permanencia forzada ni licencia que te ate: si mañana querés seguir con otro proveedor, te llevás todo.',
    },
    {
        question: '¿Cobran mensualidad?',
        answer: 'Solo cuando hay un servicio continuo: gestión de anuncios, infraestructura o soporte. Los proyectos se cobran por entregable, con el alcance y el plazo por escrito antes de partir.',
    },
    {
        question: '¿Y las auditorías y los proyectos grandes?',
        answer: 'Van a propuesta. La auditoría de datos o de ciberseguridad depende de cuántos sistemas y accesos haya, y el software a medida depende de los módulos. En esos casos el precio se arma después de una llamada de 20 minutos, no de una lista.',
    },
    {
        question: '¿Cuánto demora?',
        answer: 'Una landing o una automatización acotada parte en semanas. Un sistema a medida se planifica por etapas con entregas parciales, así ves avance antes de pagar la última cuota. El plazo se declara junto con el precio en la misma propuesta.',
    },
]

export const WHATSAPP_NUMBER = '56937662776'

export function whatsappHref(message: string): string {
    return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`
}

export function serviceContactHref(slug: string): string {
    return `/contacto?servicio=${encodeURIComponent(slug)}`
}
