/**
 * Preguntas frecuentes del home.
 *
 * Fuente única para el contenido visible (`Faq.tsx`) y para el `FAQPage`
 * del prerender (`scripts/prerender-meta.ts`): así el schema refleja
 * exactamente las preguntas y respuestas que se ven en la página.
 */
export interface FaqItem {
    question: string
    answer: string
}

export const homeFaq: FaqItem[] = [
    {
        question: '¿Cuánto cuesta una página web?',
        answer: 'Desde $200.000 CLP, con precio cerrado por escrito. El alcance se escribe antes de empezar: una landing o un sitio corto de hasta 5 secciones, 2 jornadas de trabajo y 1 reunión.',
    },
    {
        question: '¿Cuánto cuesta automatizar un proceso?',
        answer: 'Desde $200.000 hasta $400.000, según la cantidad de pasos y los sistemas involucrados. Incluye diagnóstico, 1 a 3 flujos, documentación y handover. No incluye software a medida, pauta publicitaria ni licencias.',
    },
    {
        question: '¿Trabajan con los sistemas que ya uso?',
        answer: 'Sí. Se conectan con tu tienda, boleta electrónica vía proveedor autorizado, bodega, WhatsApp o CRM. No hace falta cambiarlos.',
    },
    {
        question: '¿Qué incluye una implementación de Chatwoot o de IA?',
        answer: 'CRM Chatwoot desde $250.000: hasta 5 usuarios, WhatsApp, chat web e Instagram, respaldo y capacitación. La continuidad es opcional desde $60.000/mes. En IA acotada, desde $350.000 por un diagnóstico más 1 caso con tus datos, en 1 a 2 semanas. Infraestructura desde $250.000 + $80.000/mes.',
    },
    {
        question: '¿El código y los datos son míos?',
        answer: 'Sí. El código, los datos y la infraestructura quedan a tu nombre. No hay suscripciones sorpresa ni dependencia de plataforma.',
    },
    {
        question: '¿Cómo empezamos?',
        answer: 'Escríbeme por WhatsApp o deja tus datos en /contacto. Respondo yo de lunes a viernes, de 10:00 a 18:00. Si no hago falta, te lo digo en el primer mensaje.',
    },
]
