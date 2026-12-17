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
import './crm-chatwoot.css'

/*
 * Landing /crm-chatwoot.
 *
 * Identidad única Buzzness. Portada oscura con copy + demo interactiva
 * ("Hoy / Con Chatwoot"), bloques de problema/solución/alcance y cierre en
 * dos columnas con formulario real. Todo el CSS está scopeado bajo
 * `.pagina-crm-chatwoot`.
 */

const WHATSAPP_NUMBER = '56937662776'
const WA_MESSAGE = 'Hola, quiero ver Chatwoot para ordenar mis chats'
const WA = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(WA_MESSAGE)}`
const SERVICE_SLUG = 'crm-chatwoot'

interface DemoConversation {
    id: string
    name: string
    message: string
    time: string
    channel: 'WhatsApp' | 'Chat web' | 'Instagram'
    stage: 'Nuevo' | 'En conversación' | 'Cotizado' | 'Cerrado'
    owner: string
    /** Dónde vive la conversación en el modo "Hoy". */
    today: 'mostrador' | 'ventas' | 'planilla'
}

const CONVERSATIONS: DemoConversation[] = [
    {
        id: 'c1',
        name: 'Camila R.',
        message: '¿Tienen el modelo verde disponible?',
        time: '09:12',
        channel: 'WhatsApp',
        stage: 'Nuevo',
        owner: 'Cristián',
        today: 'mostrador',
    },
    {
        id: 'c2',
        name: 'Pedro M.',
        message: 'Necesito cotización por 12 unidades.',
        time: '09:40',
        channel: 'Chat web',
        stage: 'Cotizado',
        owner: 'Cristián',
        today: 'ventas',
    },
    {
        id: 'c3',
        name: 'Sofía L.',
        message: '¿Hacen envío a Concepción?',
        time: '10:05',
        channel: 'Instagram',
        stage: 'En conversación',
        owner: 'Ventas',
        today: 'mostrador',
    },
    {
        id: 'c4',
        name: 'Rodrigo P.',
        message: 'Ya transferí, te mando el comprobante.',
        time: '10:22',
        channel: 'WhatsApp',
        stage: 'Cerrado',
        owner: 'Cristián',
        today: 'planilla',
    },
    {
        id: 'c5',
        name: 'Valentina A.',
        message: '¿Cuál es el precio del pack x6?',
        time: '11:03',
        channel: 'Chat web',
        stage: 'Nuevo',
        owner: 'Ventas',
        today: 'planilla',
    },
    {
        id: 'c6',
        name: 'Marco T.',
        message: '¿Puedo pasar a verlo hoy?',
        time: '11:27',
        channel: 'WhatsApp',
        stage: 'En conversación',
        owner: 'Cristián',
        today: 'ventas',
    },
]

function DemoThread({ item, detail = false }: { item: DemoConversation; detail?: boolean }) {
    return (
        <li className="crm-thread">
            <div className="crm-thread__head">
                <span className="crm-thread__name">{item.name}</span>
                <span className="crm-thread__time">{item.time}</span>
            </div>
            <p className="crm-thread__msg">{item.message}</p>
            {detail && (
                <div className="crm-thread__meta">
                    <span className="crm-chip crm-chip--channel">{item.channel}</span>
                    <span className="crm-chip crm-chip--stage">{item.stage}</span>
                    <span className="crm-chip crm-chip--owner">{item.owner}</span>
                </div>
            )}
        </li>
    )
}

function DemoInbox() {
    const [mode, setMode] = useState<'hoy' | 'chatwoot'>('hoy')

    const mostrador = CONVERSATIONS.filter((c) => c.today === 'mostrador')
    const ventas = CONVERSATIONS.filter((c) => c.today === 'ventas')
    const planilla = CONVERSATIONS.filter((c) => c.today === 'planilla')

    return (
        <div className="crm-demo">
            <div className="crm-demo__head">
                <h2 className="crm-demo__title">La misma semana, en dos lugares.</h2>
                <span className="crm-demo__tag">Datos de ejemplo</span>
            </div>

            <div className="crm-demo__toggle" role="group" aria-label="Comparar hoy con Chatwoot">
                <button
                    type="button"
                    className="crm-toggle-btn"
                    aria-pressed={mode === 'hoy'}
                    onClick={() => setMode('hoy')}
                >
                    Hoy
                </button>
                <button
                    type="button"
                    className="crm-toggle-btn"
                    aria-pressed={mode === 'chatwoot'}
                    onClick={() => setMode('chatwoot')}
                >
                    Con Chatwoot
                </button>
            </div>

            {mode === 'hoy' ? (
                <div className="crm-demo__today">
                    <div className="crm-silo">
                        <h3 className="crm-silo__title">Teléfono de mostrador</h3>
                        <ul className="crm-silo__list">
                            {mostrador.map((item) => (
                                <DemoThread key={item.id} item={item} />
                            ))}
                        </ul>
                    </div>
                    <div className="crm-silo">
                        <h3 className="crm-silo__title">Teléfono de ventas</h3>
                        <ul className="crm-silo__list">
                            {ventas.map((item) => (
                                <DemoThread key={item.id} item={item} />
                            ))}
                        </ul>
                    </div>
                    <div className="crm-silo crm-silo--sheet">
                        <h3 className="crm-silo__title">Planilla</h3>
                        <ul className="crm-silo__list">
                            {planilla.map((item) => (
                                <DemoThread key={item.id} item={item} />
                            ))}
                        </ul>
                    </div>
                </div>
            ) : (
                <div className="crm-demo__inbox">
                    <div className="crm-inbox__bar" aria-hidden="true">
                        <span>Bandeja · Todas</span>
                        <span>6 conversaciones</span>
                    </div>
                    <ul className="crm-inbox__list">
                        {CONVERSATIONS.map((item) => (
                            <DemoThread key={item.id} item={item} detail />
                        ))}
                    </ul>
                </div>
            )}
            <p className="crm-demo__note">Datos de ejemplo. Ninguna conversación es real.</p>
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
            <div className="crm-form-success" role="status">
                <strong>Listo. Recibimos tu mensaje.</strong>
                <p>Te respondo a la brevedad. Si preferís, seguimos por WhatsApp.</p>
                <a
                    className="crm-btn crm-btn--primary"
                    href={WA}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => trackWhatsApp('crm-chatwoot-form-success', SERVICE_SLUG)}
                >
                    <WhatsAppIcon /> Escribir por WhatsApp
                </a>
            </div>
        )
    }

    return (
        <>
            <form className="crm-form" onSubmit={handleSubmit} noValidate>
                <div className="crm-hp" aria-hidden="true">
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

                <label className="crm-field">
                    <span>Nombre</span>
                    <input
                        name="nombre"
                        required
                        maxLength={120}
                        autoComplete="name"
                        placeholder="¿Cómo te llamás?"
                    />
                </label>

                <label className="crm-field">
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

                <label className="crm-field">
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

                <label className="crm-field">
                    <span>Servicio</span>
                    <select name="servicio" defaultValue={SERVICE_SLUG}>
                        <option value="crm-chatwoot">Chatwoot · desde $250.000</option>
                        <option value="otra-consulta">Otra cosa (se cotiza)</option>
                    </select>
                </label>

                <label className="crm-field crm-full">
                    <span>Mensaje</span>
                    <textarea
                        name="mensaje"
                        rows={4}
                        required
                        maxLength={5000}
                        placeholder="Por dónde llegan tus consultas hoy y quién las atiende."
                    />
                </label>

                <div className="crm-check crm-full">
                    <input id="crm-consent" name="consentimiento" type="checkbox" required />
                    <label htmlFor="crm-consent">
                        Acepto la <Link to="/privacidad">política de privacidad</Link> (versión{' '}
                        {PRIVACY_VERSION}) y el tratamiento de mis datos para responder esta
                        consulta.
                    </label>
                </div>

                {error && (
                    <div className="crm-form-error crm-full" role="alert">
                        <p>{error}</p>
                        <a
                            href={WA}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => trackWhatsApp('crm-chatwoot-form-error', SERVICE_SLUG)}
                        >
                            Escribime por WhatsApp
                        </a>
                    </div>
                )}

                <div className="crm-full crm-form-foot">
                    <button
                        className="crm-btn crm-btn--primary"
                        type="submit"
                        disabled={sending}
                        aria-busy={sending}
                    >
                        {sending ? (
                            'Enviando…'
                        ) : (
                            <>
                                Quiero ordenar mis chats <ArrowIcon dir="right" />
                            </>
                        )}
                    </button>
                </div>
            </form>
            <p className="crm-micro">
                Tus datos se guardan para responderte; podés pedir borrarlos.
            </p>
            <p className="crm-form-fallback">
                ¿Preferís el formulario general?{' '}
                <Link to="/contacto?servicio=crm-chatwoot">Ir a contacto</Link>
            </p>
        </>
    )
}

/* ---------- page ---------- */

export default function CrmChatwootPage() {
    usePageTracking()
    useScrollToTop()

    return (
        <div className="pagina-crm-chatwoot">
            <SeoMeta path="/crm-chatwoot" />

            <a className="crm-skip-link" href="#contenido">
                Saltar al contenido
            </a>

            <LandingHeader
                whatsappHref={WA}
                whatsappSource="crm-chatwoot-header"
                serviceSlug={SERVICE_SLUG}
            />

            <main id="contenido" tabIndex={-1}>
                <section id="inicio" className="crm-hero" aria-labelledby="crm-hero-title">
                    <div className="crm-wrap crm-hero__grid">
                        <div className="crm-hero__copy">
                            <p className="crm-eyebrow crm-eyebrow--light">
                                CRM OPEN SOURCE · PYME CHILENA
                            </p>
                            <h1 id="crm-hero-title" className="crm-hero__title">
                                Chatwoot en Chile:{' '}
                                <mark>
                                    un CRM open source con tu WhatsApp, chat web e Instagram en una
                                    sola bandeja.
                                </mark>
                            </h1>
                            <p className="crm-hero__lead">
                                CRM para pymes en Chile: lo instalo en tu servidor, conecto
                                WhatsApp, chat web e Instagram, y dejo cada conversación con etapa y
                                responsable. Hasta 5 usuarios. Desde $250.000 CLP, alcance por
                                escrito.
                            </p>
                            <p className="crm-hero__price">
                                Desde $250.000 · pago único · hasta 5 usuarios · Instagram incluido
                            </p>
                            <div className="crm-hero__actions">
                                <a
                                    className="crm-btn crm-btn--primary"
                                    href={WA}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    onClick={() => trackWhatsApp('crm-chatwoot-hero', SERVICE_SLUG)}
                                >
                                    <WhatsAppIcon /> Quiero ordenar mis chats
                                </a>
                            </div>
                            <p className="crm-hero__micro">
                                n=1 · La misma instalación que opero para atender las consultas de
                                Buzzness.
                            </p>
                        </div>

                        <DemoInbox />
                    </div>
                </section>

                <section className="crm-section" aria-labelledby="crm-problema-title">
                    <div className="crm-wrap crm-problem">
                        <p className="crm-eyebrow">01 · HOY</p>
                        <h2 id="crm-problema-title" className="crm-h2">
                            Hoy: tres teléfonos y una planilla. El lunes: una bandeja.
                        </h2>
                        <p className="crm-body">
                            Si una consulta entra por el chat de la web, llega al correo de alguien.
                            Si entra por WhatsApp, al celular del que está en el mostrador. Cuando
                            querés saber en qué quedó la cotización del martes, buscás en tres
                            lugares distintos.
                        </p>
                    </div>
                </section>

                <section
                    className="crm-section crm-section--alt"
                    aria-labelledby="crm-solucion-title"
                >
                    <div className="crm-wrap crm-solution">
                        <p className="crm-eyebrow">02 · EL LUNES</p>
                        <h2 id="crm-solucion-title" className="crm-h2">
                            El lunes no cambia cómo vendés. Cambia dónde lo ves.
                        </h2>
                        <p className="crm-body">
                            Cada conversación deja de vivir en un celular. Entra a una bandeja, con
                            nombre, etapa y etiqueta. Filtrás “cotizado sin respuesta” y ves quién
                            quedó sin seguimiento antes de que se enfríe.
                        </p>
                        <ul className="crm-bullets">
                            <li>Una bandeja para WhatsApp, chat web e Instagram</li>
                            <li>
                                Etapas y etiquetas con tus palabras: Nuevo, En conversación,
                                Cotizado, Cerrado
                            </li>
                            <li>Respaldo diario configurado y probado delante de vos</li>
                        </ul>
                    </div>
                </section>

                <section className="crm-section" aria-labelledby="crm-alcance-title">
                    <div className="crm-wrap">
                        <p className="crm-eyebrow">03 · ALCANCE Y PRECIO</p>
                        <h2 id="crm-alcance-title" className="crm-h2">
                            Qué incluye, qué no incluye y cuánto cuesta.
                        </h2>

                        <div className="crm-scope">
                            <div className="crm-scope__col offset">
                                <h3 className="crm-scope__title">Incluye</h3>
                                <ul className="crm-list crm-list--yes">
                                    <li>Instalación en tu servidor</li>
                                    <li>WhatsApp, chat web e Instagram</li>
                                    <li>Hasta 5 usuarios</li>
                                    <li>Etapas y etiquetas</li>
                                    <li>Respaldo diario probado</li>
                                    <li>Capacitación y documento de accesos</li>
                                </ul>
                            </div>
                            <div className="crm-scope__col crm-scope__col--no offset">
                                <h3 className="crm-scope__title">No incluye</h3>
                                <ul className="crm-list crm-list--no">
                                    <li>Más de 5 usuarios</li>
                                    <li>Otros canales (se cotizan)</li>
                                    <li>Migrar historial</li>
                                    <li>Desarrollo a medida</li>
                                    <li>Soporte fuera de lunes a viernes 10:00–18:00</li>
                                    <li>Licencias y costos de terceros</li>
                                    <li>Conexión con IA</li>
                                </ul>
                            </div>
                        </div>

                        <div className="crm-price offset">
                            <p className="crm-price__main">
                                Desde $250.000 CLP · pago único · hasta 5 usuarios
                            </p>
                            <p className="crm-price__note">
                                Servidor, dominio y proveedor de WhatsApp se pagan aparte, directo a
                                tu proveedor. La infraestructura se conversa: free tier, versión
                                cloud, VPS o NAS; no la revendemos, te decimos qué conviene.
                                Continuidad del CRM · $60.000/mes (actualizaciones, revisión de
                                respaldo, soporte de lunes a viernes 10:00–18:00).
                            </p>
                            <p className="crm-price__frame">
                                No es una mensualidad por asiento: es una implementación acotada.
                                Chatwoot Cloud cuesta USD 19–39 por agente al mes; una
                                implementación de CRM en la región parte en USD 1.500.
                            </p>
                            <div className="crm-price__actions">
                                <a
                                    className="crm-btn crm-btn--primary"
                                    href={WA}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    onClick={() =>
                                        trackWhatsApp('crm-chatwoot-precio', SERVICE_SLUG)
                                    }
                                >
                                    <WhatsAppIcon /> Quiero ordenar mis chats
                                </a>
                            </div>
                        </div>
                    </div>
                </section>

                <section
                    className="crm-section crm-section--alt"
                    aria-labelledby="crm-prueba-title"
                >
                    <div className="crm-wrap crm-proof">
                        <p className="crm-eyebrow">04 · LA PRUEBA</p>
                        <h2 id="crm-prueba-title" className="crm-h2">
                            La prueba es n=1. Te la muestro igual.
                        </h2>
                        <p className="crm-body">
                            Chatwoot es software libre y lo opero en producción para las consultas
                            de Buzzness. Es un solo caso: el mío. No tengo promedios ni casos de
                            terceros. Si querés verlo, te muestro la bandeja por videollamada con
                            los datos tapados.
                        </p>
                        <p className="crm-proof__no">
                            No es para vos si necesitás que alguien conteste por vos, atención fuera
                            de horario o un CRM que venda solo.
                        </p>
                    </div>
                </section>

                <section
                    id="contacto"
                    className="crm-section crm-contact"
                    aria-labelledby="crm-contact-title"
                >
                    <div className="crm-wrap">
                        <p className="crm-eyebrow">CIERRE</p>
                        <div className="crm-contact__grid">
                            <div className="crm-contact__form offset">
                                <h2 id="crm-contact-title">Contame cómo atiendes hoy.</h2>
                                <p className="crm-contact__sub">
                                    Respondo yo, de lunes a viernes. Si no hago falta, te lo digo en
                                    el primer mensaje.
                                </p>
                                <LeadForm />
                            </div>

                            <aside className="crm-contact__aside">
                                <h2>¿Todavía con dudas?</h2>
                                <p>
                                    Escribime directo o mirá cómo trabajamos. Si no es para vos,
                                    mejor saberlo ahora.
                                </p>
                                <nav className="crm-aside__links" aria-label="Otros canales">
                                    <a
                                        className="is-wa"
                                        href={WA}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        onClick={() =>
                                            trackWhatsApp('crm-chatwoot-cierre', SERVICE_SLUG)
                                        }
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
                                        <span>Continuidad de infraestructura</span>
                                        <ArrowIcon dir="right" />
                                    </Link>
                                    <Link to="/pagina-web">
                                        <span>Páginas web para pymes</span>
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
                            </aside>
                        </div>
                    </div>
                </section>
            </main>

            <LandingFooter
                whatsappHref={WA}
                whatsappSource="crm-chatwoot-footer"
                serviceSlug={SERVICE_SLUG}
                ctaLabel="Quiero ordenar mis chats"
            />

            <ConsentBanner />
        </div>
    )
}
