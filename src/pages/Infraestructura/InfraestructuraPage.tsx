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
import './infraestructura.css'

/*
 * Landing /infraestructura.
 *
 * Money page de continuidad para pymes: respaldo probado, inventario,
 * monitoreo y accesos documentados. Todo el CSS está scopeado bajo
 * `.pagina-infraestructura`. La checklist precarga WhatsApp en el cliente y
 * no envía ni guarda respuestas en el sitio.
 */

const WHATSAPP_NUMBER = '56937662776'
const WA =
    'https://wa.me/56937662776?text=Hola%2C%20quiero%20revisar%20la%20infraestructura%20de%20mi%20pyme%20(auditor%C3%ADa%20desde%20%24250.000)'
const SERVICE_SLUG = 'infraestructura'

const SIGNALS = [
    'Nunca abrimos el respaldo',
    'Las claves las tiene una sola persona',
    'No sabemos qué contestar si se cae',
]

const BEFORE_AFTER = [
    {
        before: 'No sabés qué tenés',
        after: 'Inventario: dominios, hosting, correo, NAS, equipos, pagos y vencimientos en un solo lugar',
    },
    {
        before: 'Backup en un disco',
        after: 'Respaldo configurado + restauración de prueba',
    },
    {
        before: 'Nadie sabe si algo falla',
        after: 'Monitoreo con alertas y un destinatario real',
    },
    {
        before: 'Las claves las tiene uno',
        after: 'Accesos documentados y revocables',
    },
    {
        before: 'Si se cae, improvisamos',
        after: 'Procedimiento de una página',
    },
]

const INCLUDES = [
    'Auditoría',
    'Setup de NAS, respaldo y monitoreo',
    'Prueba de restauración',
    'Documentación',
    'Accesos ordenados',
    'Contrato mensual con reporte',
]

const EXCLUDES = [
    'Hardware',
    'Licencias',
    'Soporte fuera de lunes a viernes 10:00–18:00',
    'Guardia permanente',
    'Desarrollo a medida',
]

const CHECKLIST_QUESTIONS = [
    '¿Sabés dónde están tus respaldos?',
    '¿Alguien los abrió este mes?',
    '¿Sabés qué dominios pagás y cuándo vencen?',
    '¿Hay una cuenta a nombre de alguien que ya no trabaja acá?',
    '¿Si se cae el correo sabés qué hacer?',
    '¿Otra persona además de vos tiene las claves?',
]

type Answer = 'si' | 'no' | ''

/**
 * Respuesta que cuenta como "resuelta" para cada pregunta, en el mismo orden
 * que `CHECKLIST_QUESTIONS`. La pregunta 4 (cuentas de alguien que ya no
 * trabaja acá) se resuelve con "No"; el resto con "Sí".
 */
const RESOLVED_ANSWER: Answer[] = ['si', 'si', 'si', 'no', 'si', 'si']

/* ---------- checklist ---------- */

function Checklist() {
    const [answers, setAnswers] = useState<Answer[]>(() => CHECKLIST_QUESTIONS.map(() => ''))

    const unresolved = answers.filter((answer, index) => answer !== RESOLVED_ANSWER[index]).length

    const lines = CHECKLIST_QUESTIONS.map((question, index) => {
        const answer = answers[index]
        const label = answer === 'si' ? 'Sí' : answer === 'no' ? 'No' : 'Sin responder'
        return `${index + 1}. ${question} ${label}`
    })
    const waHref = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(
        `Hola, hice la checklist de continuidad de mi pyme.\n${lines.join('\n')}`,
    )}`

    const setAnswer = (index: number, value: Answer) => {
        setAnswers((prev) => {
            const next = [...prev]
            next[index] = value
            return next
        })
    }

    return (
        <section
            id="checklist"
            className="infra-section infra-checklist"
            aria-labelledby="infra-checklist-title"
        >
            <div className="infra-wrap">
                <div className="infra-checklist__card offset">
                    <p className="infra-eyebrow">CHECKLIST DE CONTINUIDAD</p>
                    <h2 id="infra-checklist-title">Seis preguntas. Dos minutos.</h2>
                    <p className="infra-checklist__intro">
                        Autoevaluación, no es una auditoría. Respondé con honestidad: no se guarda
                        nada en el sitio. Cada pregunta tiene una respuesta que cuenta como resuelta
                        (en la de cuentas heredadas, «No»).
                    </p>

                    <div className="infra-checklist__list">
                        {CHECKLIST_QUESTIONS.map((question, index) => (
                            <fieldset key={question} className="infra-q">
                                <legend className="infra-q__legend">
                                    <span className="infra-q__num">
                                        {String(index + 1).padStart(2, '0')}
                                    </span>
                                    {question}
                                </legend>
                                <div className="infra-q__options">
                                    <label className="infra-radio">
                                        <input
                                            type="radio"
                                            name={`infra-q${index + 1}`}
                                            value="si"
                                            checked={answers[index] === 'si'}
                                            onChange={() => setAnswer(index, 'si')}
                                        />
                                        <span>Sí</span>
                                    </label>
                                    <label className="infra-radio">
                                        <input
                                            type="radio"
                                            name={`infra-q${index + 1}`}
                                            value="no"
                                            checked={answers[index] === 'no'}
                                            onChange={() => setAnswer(index, 'no')}
                                        />
                                        <span>No</span>
                                    </label>
                                </div>
                            </fieldset>
                        ))}
                    </div>

                    <div className="infra-checklist__foot">
                        <p className="infra-checklist__count">
                            <strong>{unresolved} de 6</strong> sin resolver
                        </p>
                        <a
                            className="infra-btn infra-btn--primary"
                            href={waHref}
                            target="_blank"
                            rel="noopener noreferrer"
                        >
                            <WhatsAppIcon /> Mandar mis respuestas por WhatsApp
                        </a>
                    </div>
                </div>
            </div>
        </section>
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

        trackFormSubmit(servicio)
        setSent(true)
    }

    if (sent) {
        return (
            <div className="infra-form-success" role="status">
                <strong>Listo. Recibimos tu mensaje.</strong>
                <p>Te respondo a la brevedad. Si preferís, seguimos por WhatsApp.</p>
                <a
                    className="infra-btn infra-btn--primary"
                    href={WA}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => trackWhatsApp('infraestructura-cierre', SERVICE_SLUG)}
                >
                    <WhatsAppIcon /> Escribir por WhatsApp
                </a>
            </div>
        )
    }

    return (
        <>
            <form className="infra-form" onSubmit={handleSubmit} noValidate>
                <div className="infra-hp" aria-hidden="true">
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

                <label className="infra-field">
                    <span>Nombre</span>
                    <input
                        name="nombre"
                        required
                        maxLength={120}
                        autoComplete="name"
                        placeholder="¿Cómo te llamás?"
                    />
                </label>

                <label className="infra-field">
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

                <label className="infra-field">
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

                <label className="infra-field">
                    <span>Servicio</span>
                    <select name="servicio" defaultValue={SERVICE_SLUG}>
                        <option value="infraestructura">Infraestructura · desde $250.000</option>
                        <option value="otra-consulta">Otra cosa (se cotiza)</option>
                    </select>
                </label>

                <label className="infra-field infra-full">
                    <span>Mensaje</span>
                    <textarea
                        name="mensaje"
                        rows={4}
                        required
                        maxLength={5000}
                        placeholder="¿Tienen NAS, correo propio, respaldos? ¿Dónde están las claves?"
                    />
                </label>

                <div className="infra-check infra-full">
                    <input id="infra-consent" name="consentimiento" type="checkbox" required />
                    <label htmlFor="infra-consent">
                        Acepto la <Link to="/privacidad">política de privacidad</Link> (versión{' '}
                        {PRIVACY_VERSION}) y el tratamiento de mis datos para responder esta
                        consulta.
                    </label>
                </div>

                {error && (
                    <div className="infra-form-error infra-full" role="alert">
                        <p>{error}</p>
                        <a
                            href={WA}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => trackWhatsApp('infraestructura-cierre', SERVICE_SLUG)}
                        >
                            Escribime por WhatsApp
                        </a>
                    </div>
                )}

                <div className="infra-full infra-form-foot">
                    <button
                        className="infra-btn infra-btn--primary"
                        type="submit"
                        disabled={sending}
                        aria-busy={sending}
                    >
                        {sending ? (
                            'Enviando…'
                        ) : (
                            <>
                                Revisar mi infraestructura <ArrowIcon dir="right" />
                            </>
                        )}
                    </button>
                </div>
            </form>
            <p className="infra-micro">
                Tus datos se guardan para responderte; podés pedir borrarlos.
            </p>
            <p className="infra-form-fallback">
                ¿Preferís el formulario general?{' '}
                <Link to="/contacto?servicio=infraestructura">Ir a contacto</Link>
            </p>
        </>
    )
}

/* ---------- page ---------- */

export default function InfraestructuraPage() {
    usePageTracking()
    useScrollToTop()

    return (
        <div className="pagina-infraestructura">
            <SeoMeta path="/infraestructura" />

            <a className="infra-skip-link" href="#contenido">
                Saltar al contenido
            </a>

            <LandingHeader
                whatsappHref={WA}
                whatsappSource="infraestructura-header"
                serviceSlug={SERVICE_SLUG}
                homeHref="#inicio"
            />

            <main id="contenido" tabIndex={-1}>
                <section id="inicio" className="infra-hero" aria-labelledby="infra-hero-title">
                    <div className="infra-wrap infra-hero__inner">
                        <p className="infra-hero__eyebrow">NAS · BACKUPS · MONITOREO · ACCESOS</p>
                        <h1 id="infra-hero-title" className="infra-hero__title">
                            Infraestructura y continuidad para pymes en Chile: orden, respaldo
                            probado y alguien que mira.
                        </h1>
                        <p className="infra-hero__sub">
                            Auditamos tu infraestructura (NAS, correo, backups), dejamos respaldos
                            que se puedan restaurar, monitoreo y accesos documentados. Desde
                            $250.000 CLP, alcance por escrito.
                        </p>
                        <div className="infra-hero__actions">
                            <a
                                className="infra-btn infra-btn--primary"
                                href={WA}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={() => trackWhatsApp('infraestructura-hero', SERVICE_SLUG)}
                            >
                                <WhatsAppIcon /> Revisar mi infraestructura
                            </a>
                            <a className="infra-btn infra-btn--secondary" href="#checklist">
                                Hacer la checklist <ArrowIcon dir="down" />
                            </a>
                        </div>
                        <p className="infra-hero__price">
                            Desde $250.000 · Continuidad de infraestructura · $80.000/mes
                        </p>
                        <p className="infra-hero__micro">
                            n=1 · infraestructura propia · precio y alcance por escrito
                        </p>
                    </div>
                </section>

                {/* Bloque 1 */}
                <section
                    id="respaldo"
                    className="infra-section"
                    aria-labelledby="infra-respaldo-title"
                >
                    <div className="infra-wrap">
                        <p className="infra-eyebrow">01 · EL RESPALDO</p>
                        <h2 id="infra-respaldo-title" className="infra-h2">
                            El respaldo que nunca probaste no es un respaldo.
                        </h2>
                        <p className="infra-lead">
                            Tener una copia no es lo mismo que poder volver atrás. Si el disco se
                            muere, alguien borra una carpeta o se cae el correo, la pregunta no es
                            “¿había backup?”, sino “¿lo probamos alguna vez?”.
                        </p>
                        <ul className="infra-signals">
                            {SIGNALS.map((signal, index) => (
                                <li key={signal} className="infra-signal offset">
                                    <span className="infra-signal__num">
                                        {String(index + 1).padStart(2, '0')}
                                    </span>
                                    <p>{signal}</p>
                                </li>
                            ))}
                        </ul>
                    </div>
                </section>

                <Checklist />

                {/* Bloque 2 */}
                <section
                    id="despues"
                    className="infra-section"
                    aria-labelledby="infra-despues-title"
                >
                    <div className="infra-wrap">
                        <p className="infra-eyebrow">02 · ANTES → DESPUÉS</p>
                        <h2 id="infra-despues-title" className="infra-h2">
                            Qué queda distinto cuando terminamos.
                        </h2>
                        <ul className="infra-compare">
                            {BEFORE_AFTER.map((row) => (
                                <li key={row.before} className="infra-compare__row">
                                    <p className="infra-compare__before">{row.before}</p>
                                    <span className="infra-compare__arrow" aria-hidden="true">
                                        →
                                    </span>
                                    <p className="infra-compare__after">{row.after}</p>
                                </li>
                            ))}
                        </ul>
                    </div>
                </section>

                {/* Bloque 3 */}
                <section
                    id="precio"
                    className="infra-section infra-price-section"
                    aria-labelledby="infra-precio-title"
                >
                    <div className="infra-wrap">
                        <div className="infra-price offset">
                            <p className="infra-eyebrow">03 · ALCANCE Y PRECIO</p>
                            <h2 id="infra-precio-title" className="infra-h2">
                                Qué incluye, qué no y cuánto cuesta.
                            </h2>

                            <div className="infra-scope">
                                <div className="infra-scope__col">
                                    <h3 className="infra-scope__title">Incluye</h3>
                                    <ul className="infra-list infra-list--yes">
                                        {INCLUDES.map((item) => (
                                            <li key={item}>{item}</li>
                                        ))}
                                    </ul>
                                </div>
                                <div className="infra-scope__col">
                                    <h3 className="infra-scope__title">No incluye</h3>
                                    <ul className="infra-list infra-list--no">
                                        {EXCLUDES.map((item) => (
                                            <li key={item}>{item}</li>
                                        ))}
                                    </ul>
                                </div>
                            </div>

                            <div className="infra-price__block">
                                <p className="infra-price__headline">
                                    Desde $250.000 CLP la auditoría + setup (pago único).
                                    Continuidad de infraestructura · $80.000 CLP/mes (contrato
                                    mensual): revisión y reporte. El valor final depende de cuántos
                                    equipos y servicios tengas; se cotiza antes de empezar y no
                                    cambia sin tu aprobación.
                                </p>
                                <a
                                    className="infra-btn infra-btn--primary"
                                    href={WA}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    onClick={() =>
                                        trackWhatsApp('infraestructura-precio', SERVICE_SLUG)
                                    }
                                >
                                    <WhatsAppIcon /> Revisar mi infraestructura
                                </a>
                            </div>

                            <p className="infra-price__note">
                                Esto no es una mesa de ayuda: es revisión, respaldo y monitoreo con
                                un responsable con nombre y horario acordado (lunes a viernes
                                10:00–18:00).
                            </p>
                            <p className="infra-price__note">
                                Usamos el NAS que ya tenés; si no tenés, te decimos qué sirve y lo
                                comprás vos, sin comisión.
                            </p>
                        </div>
                    </div>
                </section>

                {/* Bloque 4 */}
                <section
                    id="n1"
                    className="infra-section infra-n1"
                    aria-labelledby="infra-n1-title"
                >
                    <div className="infra-wrap">
                        <p className="infra-eyebrow infra-eyebrow--light">04 · LA PRUEBA</p>
                        <h2 id="infra-n1-title" className="infra-h2">
                            La prueba es n=1. Y es mi propia infraestructura.
                        </h2>
                        <p className="infra-n1__text">
                            No tengo cincuenta clientes que mostrar: tengo n=1 y mi propia
                            infraestructura. Buzzness corre sobre un NAS sin puertos abiertos a
                            internet, accesos por Tailscale, monitoreo y respaldos. Un caso; no es
                            un promedio.
                        </p>
                        <p className="infra-n1__links">
                            <Link to="/proyectos">
                                Ver proyectos <ArrowIcon dir="right" />
                            </Link>
                        </p>
                        <p className="infra-n1__claim">
                            No prometemos que no se caiga. Prometemos orden, respaldo probado y
                            alguien que mira.
                        </p>
                    </div>
                </section>

                {/* Cierre 2 columnas */}
                <section
                    id="contacto"
                    className="infra-section infra-contact"
                    aria-labelledby="infra-contact-title"
                >
                    <div className="infra-wrap">
                        <p className="infra-eyebrow">CIERRE</p>
                        <div className="infra-contact__grid">
                            <div className="infra-contact__form offset">
                                <h2 id="infra-contact-title">Contame qué tenés hoy.</h2>
                                <p className="infra-contact__sub">
                                    Con eso te digo si la auditoría tiene sentido o si no es para
                                    vos.
                                </p>
                                <LeadForm />
                            </div>

                            <aside className="infra-contact__aside">
                                <h2>¿Todavía con dudas?</h2>
                                <p>
                                    Escribinos directo o mirá cómo trabajamos. Si no es para vos,
                                    mejor saberlo ahora.
                                </p>
                                <nav className="infra-aside__links" aria-label="Otros canales">
                                    <a
                                        className="is-wa"
                                        href={WA}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        onClick={() =>
                                            trackWhatsApp('infraestructura-cierre', SERVICE_SLUG)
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
                                    <Link to="/crm-chatwoot">
                                        <span>Chatwoot para ordenar conversaciones</span>
                                        <ArrowIcon dir="right" />
                                    </Link>
                                    <Link to="/servicios">
                                        <span>Ver servicios</span>
                                        <ArrowIcon dir="right" />
                                    </Link>
                                    <Link to="/automatizacion">
                                        <span>Automatización para pymes</span>
                                        <ArrowIcon dir="right" />
                                    </Link>
                                    <Link to="/proyectos">
                                        <span>Ver proyectos</span>
                                        <ArrowIcon dir="right" />
                                    </Link>
                                    <Link to="/blog">
                                        <span>Leer el blog</span>
                                        <ArrowIcon dir="right" />
                                    </Link>
                                </nav>
                                <p className="infra-contact__micro">
                                    Sin llamadas sorpresa. Si no es para vos, te lo digo.
                                </p>
                            </aside>
                        </div>
                    </div>
                </section>
            </main>

            <LandingFooter
                whatsappHref={WA}
                whatsappSource="infraestructura-footer"
                serviceSlug={SERVICE_SLUG}
                ctaLabel="Revisar mi infraestructura"
            />

            <ConsentBanner />
        </div>
    )
}
