import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { ConsentBanner } from '@/components/ui/ConsentBanner'
import { SeoMeta } from '@/components/ui/SeoMeta'
import { LandingFooter } from '@/components/landing/LandingFooter'
import { LandingHeader } from '@/components/landing/LandingHeader'
import { ArrowIcon, WhatsAppIcon } from '@/components/landing/LandingIcons'
import { trackFormSubmit, trackWhatsApp, usePageTracking } from '@/lib/analytics'
import { submitLead } from '@/lib/leads'
import { PRIVACY_VERSION } from '@/lib/privacy'
import { getUtms } from '@/lib/utm'
import { useScrollToTop } from '@/lib/useScrollToTop'
import './ia-pymes.css'

/*
 * Landing /ia-para-pymes.
 *
 * Money page de implementación de IA acotada para pymes chilenas. Copy
 * honesto (n=1, sin promesas de ahorro), dos interacciones estáticas
 * (toggle puede/no puede + conversación de ejemplo) y formulario real.
 * Todo el CSS está scopeado bajo `.pagina-ia-pymes`.
 */

const WHATSAPP_NUMBER = '56937662776'
const WA_MESSAGE = 'Hola, quiero evaluar un caso de IA'
const WA = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(WA_MESSAGE)}`
const SERVICE_SLUG = 'ia-para-pymes'

const WA_HEADER = 'ia-para-pymes-header'
const WA_HERO = 'ia-para-pymes-hero'
const WA_PRECIO = 'ia-para-pymes-precio'
const WA_CIERRE = 'ia-para-pymes-cierre'
const WA_FOOTER = 'ia-para-pymes-footer'

const CAN_DO = [
    'Responde preguntas sobre tus documentos y cita la fuente',
    'Clasifica y etiqueta mensajes de WhatsApp o correo',
    'Resume conversaciones o reuniones y saca pendientes',
    'Contesta consultas repetidas usando tus propios precios y condiciones',
]

const CANNOT_DO = [
    'Inventar datos que no tiene',
    'Reemplazar a tu equipo',
    'Arreglar datos que nadie ordenó',
    'Adivinar cuánto vas a ahorrar',
]

const STEPS = [
    {
        num: '01',
        title: 'Diagnóstico (1 sesión)',
        text: 'elegimos 1 caso, revisamos los datos y definimos cómo se mide.',
    },
    {
        num: '02',
        title: 'Implementación acotada',
        text: 'armamos el asistente o flujo con tus datos y lo probamos con casos reales.',
    },
    {
        num: '03',
        title: 'Entrega y handover',
        text: 'documentación simple; tu equipo lo usa y los accesos quedan contigo.',
    },
]

const INCLUDES = [
    'Diagnóstico',
    '1 caso de uso',
    'Limpieza acotada de la fuente elegida',
    'Integración básica (WhatsApp, formulario, web o CRM según el caso)',
    'Prueba con casos reales',
    'Medición',
    'Documentación y handover',
]

const EXCLUDES = [
    'Modelos entrenados desde cero',
    'Desarrollo ilimitado',
    'Más de 1 caso',
    'Soporte fuera de lunes a viernes 10:00–18:00',
    'Licencias',
    'Consumo de API',
    'Garantía de resultados',
    '“Estrategia de IA” sin entregable',
]

/* ---------- interacciones propias ---------- */

function ExampleConversation() {
    return (
        <figure className="iap-conv" aria-label="Ejemplo ilustrativo de conversación">
            <figcaption className="iap-conv__head">
                <span className="iap-conv__tag">Ejemplo ilustrativo</span>
                <span className="iap-conv__meta">Asistente con tus documentos</span>
            </figcaption>
            <ol className="iap-conv__turns">
                <li className="iap-msg iap-msg--owner">
                    <span className="iap-msg__who">Dueño</span>
                    <p>¿Cuánto dura la garantía de la bomba?</p>
                </li>
                <li className="iap-msg iap-msg--bot">
                    <span className="iap-msg__who">Asistente</span>
                    <p>
                        La garantía cubre 12 meses desde la boleta. Si la bomba falla por uso
                        normal, se cambia sin costo.
                    </p>
                </li>
                <li className="iap-msg iap-msg--cite">
                    <span className="iap-msg__who">Cita</span>
                    <p>Fuente: Manual de garantía, pág. 4</p>
                </li>
            </ol>
            <p className="iap-conv__note">
                Conversación ficticia para mostrar el formato. Sin datos reales.
            </p>
        </figure>
    )
}

function CanToggle() {
    const [can, setCan] = useState(true)
    const items = can ? CAN_DO : CANNOT_DO

    return (
        <div className="iap-can">
            <div
                className="iap-switch"
                role="group"
                aria-label="Ejemplos de lo que la IA puede y no puede hacer"
            >
                <button
                    type="button"
                    className={`iap-switch__btn${can ? ' is-active' : ''}`}
                    aria-pressed={can}
                    aria-controls="iap-can-panel"
                    onClick={() => setCan(true)}
                >
                    Puede
                </button>
                <button
                    type="button"
                    className={`iap-switch__btn${!can ? ' is-active' : ''}`}
                    aria-pressed={!can}
                    aria-controls="iap-can-panel"
                    onClick={() => setCan(false)}
                >
                    No puede
                </button>
            </div>
            <div
                id="iap-can-panel"
                className={`iap-can__panel ${can ? 'is-yes' : 'is-no'}`}
                aria-live="polite"
            >
                <p className="iap-can__label">{can ? 'Sí, con tus datos' : 'No lo esperes'}</p>
                <ul className="iap-can__list">
                    {items.map((item) => (
                        <li key={item}>
                            <span className="iap-can__mark" aria-hidden="true">
                                {can ? '✓' : '✕'}
                            </span>
                            <span>{item}</span>
                        </li>
                    ))}
                </ul>
            </div>
        </div>
    )
}

/* ---------- form ---------- */

function readField(form: HTMLFormElement, name: string): string {
    const field = form.elements.namedItem(name)
    if (
        field instanceof HTMLInputElement ||
        field instanceof HTMLTextAreaElement ||
        field instanceof HTMLSelectElement
    ) {
        return field.value.trim()
    }
    return ''
}

function LeadForm() {
    const [sent, setSent] = useState(false)
    const [sending, setSending] = useState(false)
    const [error, setError] = useState('')

    const submittingRef = useRef(false)
    const startedAtRef = useRef(0)
    const startedAtFieldRef = useRef<HTMLInputElement>(null)
    // Estable entre reintentos: submitLead deriva la idempotencia del payload.
    const consentAtRef = useRef<string | null>(null)

    useEffect(() => {
        startedAtRef.current = Date.now()
        if (startedAtFieldRef.current) {
            startedAtFieldRef.current.value = String(startedAtRef.current)
        }
    }, [])

    const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault()
        if (submittingRef.current) return
        setError('')

        const form = e.currentTarget
        const nombre = readField(form, 'nombre')
        const correo = readField(form, 'correo')
        const whatsapp = readField(form, 'whatsapp')
        const servicio = readField(form, 'servicio') || SERVICE_SLUG
        const mensaje = readField(form, 'mensaje')
        const website = readField(form, 'website')
        const consentimiento =
            (form.elements.namedItem('consentimiento') as HTMLInputElement | null)?.checked === true

        const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(correo)
        if (!nombre || !emailOk || !mensaje) {
            setError('Completá nombre, un correo válido y el mensaje.')
            return
        }
        if (!consentimiento) {
            setError('Necesitamos tu consentimiento para responderte.')
            return
        }

        setSending(true)
        submittingRef.current = true

        const consentAt = consentAtRef.current ?? new Date().toISOString()
        consentAtRef.current = consentAt

        const result = await submitLead({
            nombre,
            correo,
            whatsapp: whatsapp || undefined,
            servicio,
            mensaje,
            consentimiento,
            consentVersion: PRIVACY_VERSION,
            consentAt,
            ...getUtms(),
            startedAt: startedAtRef.current,
            website,
        })

        setSending(false)
        submittingRef.current = false

        if (!result.ok) {
            setError(result.error ?? 'No pudimos enviar el mensaje. Intentá de nuevo.')
            return
        }

        // Sin PII: solo el slug del servicio y la superficie del formulario.
        trackFormSubmit(servicio)
        setSent(true)
    }

    if (sent) {
        return (
            <div className="iap-form-success" role="status">
                <strong>Listo. Recibimos tu mensaje.</strong>
                <p>Te respondo a la brevedad. Si preferís, seguimos por WhatsApp.</p>
                <a
                    className="iap-btn iap-btn--primary"
                    href={WA}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => trackWhatsApp(WA_CIERRE, SERVICE_SLUG)}
                >
                    <WhatsAppIcon /> Escribir por WhatsApp
                </a>
            </div>
        )
    }

    return (
        <>
            <form className="iap-form" onSubmit={handleSubmit} noValidate>
                <div className="iap-hp" aria-hidden="true">
                    <label>
                        No completar este campo
                        <input
                            name="website"
                            type="text"
                            tabIndex={-1}
                            autoComplete="new-password"
                        />
                    </label>
                </div>

                <input type="hidden" name="startedAt" ref={startedAtFieldRef} readOnly />

                <label className="iap-field">
                    <span>Nombre</span>
                    <input
                        name="nombre"
                        required
                        maxLength={120}
                        autoComplete="name"
                        placeholder="¿Cómo te llamás?"
                    />
                </label>

                <label className="iap-field">
                    <span>Correo</span>
                    <input
                        name="correo"
                        type="email"
                        required
                        maxLength={254}
                        autoComplete="email"
                        placeholder="tu@correo.com"
                    />
                </label>

                <label className="iap-field">
                    <span>WhatsApp (opcional)</span>
                    <input
                        name="whatsapp"
                        type="tel"
                        maxLength={40}
                        autoComplete="tel"
                        inputMode="tel"
                        placeholder="+56 9 1234 5678"
                    />
                </label>

                <label className="iap-field">
                    <span>Servicio</span>
                    <select name="servicio" defaultValue={SERVICE_SLUG}>
                        <option value="ia-para-pymes">IA para pymes · desde $350.000</option>
                        <option value="otra-consulta">Otra cosa (se cotiza)</option>
                    </select>
                </label>

                <label className="iap-field iap-full">
                    <span>Mensaje</span>
                    <textarea
                        name="mensaje"
                        rows={4}
                        required
                        maxLength={5000}
                        placeholder="Qué querés resolver, qué datos tenés y cómo lo hacés hoy."
                    />
                </label>

                <div className="iap-check iap-full">
                    <input id="iap-consent" name="consentimiento" type="checkbox" required />
                    <label htmlFor="iap-consent">
                        Acepto la <Link to="/privacidad">política de privacidad</Link> (versión{' '}
                        {PRIVACY_VERSION}) y el tratamiento de mis datos para responder esta
                        consulta.
                    </label>
                </div>

                {error && (
                    <div className="iap-form-error iap-full" role="alert">
                        <p>{error}</p>
                        <a
                            href={WA}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => trackWhatsApp(WA_CIERRE, SERVICE_SLUG)}
                        >
                            Escribime por WhatsApp
                        </a>
                    </div>
                )}

                <div className="iap-full iap-form-foot">
                    <button
                        className="iap-btn iap-btn--primary"
                        type="submit"
                        disabled={sending}
                        aria-busy={sending}
                    >
                        {sending ? (
                            'Enviando…'
                        ) : (
                            <>
                                Quiero evaluar un caso de IA <ArrowIcon dir="right" />
                            </>
                        )}
                    </button>
                </div>
            </form>
            <p className="iap-micro">
                Tus datos se guardan para responderte; podés pedir borrarlos.
            </p>
            <p className="iap-form-fallback">
                ¿Preferís el formulario general?{' '}
                <Link to="/contacto?servicio=ia-para-pymes">Ir a contacto</Link>
            </p>
        </>
    )
}

/* ---------- page ---------- */

export default function IaPymesPage() {
    usePageTracking()
    useScrollToTop()

    return (
        <div className="pagina-ia-pymes">
            <SeoMeta path="/ia-para-pymes" />

            <a className="iap-skip-link" href="#contenido">
                Saltar al contenido
            </a>

            <LandingHeader
                whatsappHref={WA}
                whatsappSource={WA_HEADER}
                serviceSlug={SERVICE_SLUG}
                homeHref="#inicio"
            />

            <main id="contenido" tabIndex={-1}>
                <section id="inicio" className="iap-hero" aria-labelledby="iap-hero-title">
                    <div className="iap-wrap iap-hero__grid">
                        <div className="iap-hero__copy">
                            <p className="iap-eyebrow iap-eyebrow--light">IA PARA PYMES · CHILE</p>
                            <h1 id="iap-hero-title" className="iap-hero__title">
                                Cómo implementar IA en una pyme chilena{' '}
                                <mark>(sin humo y con precio)</mark>
                            </h1>
                            <p className="iap-hero__sub">
                                Diagnóstico + un caso de uso acotado con tus datos. En 1–2 semanas,
                                desde $350.000 CLP, con alcance por escrito.
                            </p>
                            <p className="iap-hero__price">
                                Desde $350.000 · diagnóstico + 1 caso acotado · alcance por escrito
                            </p>
                            <div className="iap-hero__actions">
                                <a
                                    className="iap-btn iap-btn--primary"
                                    href={WA}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    onClick={() => trackWhatsApp(WA_HERO, SERVICE_SLUG)}
                                >
                                    <WhatsAppIcon /> Quiero evaluar un caso de IA
                                </a>
                            </div>
                            <p className="iap-hero__micro">
                                n=1 · proyectos propios · si tu caso no califica, te lo digo en la
                                primera conversación.
                            </p>
                        </div>
                        <div className="iap-hero__demo">
                            <ExampleConversation />
                        </div>
                    </div>
                </section>

                <section id="que-puede" className="iap-section" aria-labelledby="iap-puede-title">
                    <div className="iap-wrap">
                        <p className="iap-eyebrow">01 · QUÉ PUEDE HACER</p>
                        <h2 id="iap-puede-title" className="iap-h2">
                            Qué puede hacer la IA con tus datos (y qué no)
                        </h2>
                        <CanToggle />
                    </div>
                </section>

                <section
                    id="como-trabajamos"
                    className="iap-section iap-section--alt"
                    aria-labelledby="iap-trabajo-title"
                >
                    <div className="iap-wrap">
                        <p className="iap-eyebrow">02 · CÓMO TRABAJAMOS</p>
                        <h2 id="iap-trabajo-title" className="iap-h2">
                            Cómo trabajamos
                        </h2>
                        <ol className="iap-steps">
                            {STEPS.map((step) => (
                                <li key={step.num} className="iap-step">
                                    <span className="iap-step__num" aria-hidden="true">
                                        {step.num}
                                    </span>
                                    <p>
                                        <strong>{step.title}:</strong> {step.text}
                                    </p>
                                </li>
                            ))}
                        </ol>
                        <div className="iap-scope">
                            <article className="iap-scope__card offset">
                                <h3>Incluye</h3>
                                <ul className="iap-list iap-list--yes">
                                    {INCLUDES.map((item) => (
                                        <li key={item}>
                                            <span aria-hidden="true">✓</span>
                                            {item}
                                        </li>
                                    ))}
                                </ul>
                            </article>
                            <article className="iap-scope__card iap-scope__card--dark">
                                <h3>No incluye</h3>
                                <ul className="iap-list iap-list--no">
                                    {EXCLUDES.map((item) => (
                                        <li key={item}>
                                            <span aria-hidden="true">✕</span>
                                            {item}
                                        </li>
                                    ))}
                                </ul>
                            </article>
                        </div>
                    </div>
                </section>

                <section id="precio" className="iap-section" aria-labelledby="iap-precio-title">
                    <div className="iap-wrap">
                        <p className="iap-eyebrow">03 · PRECIO</p>
                        <h2 id="iap-precio-title" className="iap-h2">
                            Cuánto cuesta y por qué es acotado
                        </h2>
                        <div className="iap-price">
                            <div className="iap-price__main offset">
                                <p className="iap-price__line">
                                    Desde $350.000 CLP · diagnóstico (1 sesión) + implementación de
                                    1 caso de uso acotado, con tus datos y medición · alcance por
                                    escrito antes de empezar.
                                </p>
                                <p className="iap-price__compare">
                                    Un RAG en Chile se cotiza entre $800.000 y $1.800.000; una
                                    auditoría, cerca de $1.400.000. Acá empezás con un caso, no con
                                    un proyecto de seis meses.
                                </p>
                                <p className="iap-price__gloss">
                                    RAG, en simple: un asistente que responde usando tus propios
                                    documentos.
                                </p>
                                <a
                                    className="iap-btn iap-btn--primary"
                                    href={WA}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    onClick={() => trackWhatsApp(WA_PRECIO, SERVICE_SLUG)}
                                >
                                    <WhatsAppIcon /> Quiero evaluar un caso de IA
                                </a>
                            </div>
                            <aside className="iap-price__side">
                                <h3>Consumo aparte</h3>
                                <p>
                                    El modelo tiene un consumo aparte: se estima en el diagnóstico y
                                    lo contratás vos (plan de ~USD 20 o API). Te explicamos qué plan
                                    conviene, los límites y el consumo estimado; no lo revendemos.
                                </p>
                                <div className="iap-proof">
                                    <h3>Prueba</h3>
                                    <p>
                                        n=1. No tengo 40 casos de IA en pymes ni promedios; tengo{' '}
                                        <Link to="/proyectos">proyectos propios</Link>: agente con
                                        memoria persistente vía MCP, servidor MCP de conocimiento en
                                        NAS y un curador de música self-hosted.
                                    </p>
                                    <Link className="iap-link" to="/proyectos">
                                        Ver proyectos <ArrowIcon dir="right" />
                                    </Link>
                                </div>
                            </aside>
                        </div>
                    </div>
                </section>

                <section
                    id="contacto"
                    className="iap-section iap-section--alt iap-contact"
                    aria-labelledby="iap-contact-title"
                >
                    <div className="iap-wrap">
                        <p className="iap-eyebrow">CIERRE</p>
                        <div className="iap-contact__grid">
                            <div className="iap-contact__form offset">
                                <h2 id="iap-contact-title" className="iap-contact__title">
                                    Contame qué querés resolver.
                                </h2>
                                <p className="iap-contact__sub">
                                    Respondo yo, de lunes a viernes. Si tu caso no califica, te lo
                                    digo en la primera conversación.
                                </p>
                                <LeadForm />
                            </div>

                            <aside className="iap-contact__aside">
                                <h2>¿Todavía con dudas?</h2>
                                <p>
                                    Escribinos directo o mirá cómo trabajamos. Si no es para vos,
                                    mejor saberlo ahora.
                                </p>
                                <nav className="iap-aside__links" aria-label="Otros canales">
                                    <a
                                        className="is-wa"
                                        href={WA}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        onClick={() => trackWhatsApp(WA_CIERRE, SERVICE_SLUG)}
                                    >
                                        <span>
                                            <WhatsAppIcon /> WhatsApp
                                        </span>
                                        <ArrowIcon />
                                    </a>
                                    <a
                                        href="https://www.instagram.com/buzzness.cl/"
                                        target="_blank"
                                        rel="noopener noreferrer"
                                    >
                                        <span>Instagram</span>
                                        <small>buzzness.cl</small>
                                    </a>
                                    <a
                                        href="https://www.linkedin.com/in/crisalva1414/"
                                        target="_blank"
                                        rel="noopener noreferrer"
                                    >
                                        <span>LinkedIn</span>
                                        <small>crisalva1414</small>
                                    </a>
                                    <a
                                        href="https://github.com/CrisAlva1414"
                                        target="_blank"
                                        rel="noopener noreferrer"
                                    >
                                        <span>GitHub</span>
                                        <small>CrisAlva1414</small>
                                    </a>
                                    <Link to="/automatizacion">
                                        <span>Automatización para pymes</span>
                                        <ArrowIcon dir="right" />
                                    </Link>
                                    <Link to="/infraestructura">
                                        <span>Infraestructura y continuidad</span>
                                        <ArrowIcon dir="right" />
                                    </Link>
                                    <Link to="/proyectos">
                                        <span>Ver proyectos</span>
                                        <ArrowIcon dir="right" />
                                    </Link>
                                    <Link to="/servicios">
                                        <span>Ver servicios</span>
                                        <ArrowIcon dir="right" />
                                    </Link>
                                    <Link to="/blog">
                                        <span>Leer el blog</span>
                                        <ArrowIcon dir="right" />
                                    </Link>
                                </nav>
                                <p className="iap-contact__micro">
                                    Sin compromiso. Sin llamadas sorpresa.
                                </p>
                            </aside>
                        </div>
                    </div>
                </section>
            </main>

            <LandingFooter
                whatsappHref={WA}
                whatsappSource={WA_FOOTER}
                serviceSlug={SERVICE_SLUG}
                ctaLabel="Quiero evaluar un caso de IA"
            />

            <ConsentBanner />
        </div>
    )
}
