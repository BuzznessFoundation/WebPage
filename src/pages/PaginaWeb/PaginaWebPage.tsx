import {
    useEffect,
    useRef,
    useState,
    type CSSProperties,
    type FormEvent,
    type PointerEvent,
    type ReactNode,
} from 'react'
import { Link } from 'react-router-dom'
import { ConsentBanner } from '@/components/ui/ConsentBanner'
import { SeoMeta } from '@/components/ui/SeoMeta'
import { trackFormSubmit, trackWhatsApp, usePageTracking } from '@/lib/analytics'
import { submitLead } from '@/lib/leads'
import { PRIVACY_VERSION } from '@/lib/privacy'
import { getUtms } from '@/lib/utm'
import { useScrollToTop } from '@/lib/useScrollToTop'
import './landing.css'

/*
 * Landing /pagina-web.
 *
 * Cinco pieles sobre una misma estructura. La piel activa vive en
 * `.pagina-web[data-skin]`; el CSS está scopeado a ese contenedor para no
 * filtrar :root/body ni clases genéricas al resto del sitio.
 */

const WHATSAPP_NUMBER = '56937662776'
const WA_MESSAGE = 'Hola, quiero una web de $200.000'
const WA = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(WA_MESSAGE)}`
const YEAR = new Date().getFullYear()

type Skin = 'buzz' | 'glass' | 'anime' | 'saas' | 'return'

const CHAPTERS: { id: string; skin: Skin; num: string; name: string }[] = [
    { id: 'inicio', skin: 'buzz', num: '00', name: 'Buzzness' },
    { id: 'capitulo-01', skin: 'glass', num: '01', name: 'Glass' },
    { id: 'capitulo-02', skin: 'anime', num: '02', name: 'Anime' },
    { id: 'capitulo-03', skin: 'saas', num: '03', name: 'SaaS' },
    { id: 'contacto', skin: 'return', num: '04', name: 'Contacto' },
]

/* ---------- hooks ---------- */

function useReducedMotion() {
    const [reduced, setReduced] = useState(
        () =>
            typeof window !== 'undefined' &&
            window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    )

    useEffect(() => {
        const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
        const sync = () => setReduced(mq.matches)
        mq.addEventListener('change', sync)
        return () => mq.removeEventListener('change', sync)
    }, [])

    return reduced
}

function useInView<T extends Element>(threshold = 0.35) {
    const ref = useRef<T>(null)
    const [seen, setSeen] = useState(false)

    useEffect(() => {
        const el = ref.current
        if (!el) return
        const io = new IntersectionObserver(
            ([entry]) => {
                if (entry.isIntersecting) {
                    setSeen(true)
                    io.disconnect()
                }
            },
            { threshold },
        )
        io.observe(el)
        return () => io.disconnect()
    }, [threshold])

    return [ref, seen] as const
}

function useCountUp(target: number, run: boolean, duration = 1400) {
    const reduced = useReducedMotion()
    const [value, setValue] = useState(0)

    useEffect(() => {
        if (!run) return

        if (reduced) {
            const frame = requestAnimationFrame(() => setValue(target))
            return () => cancelAnimationFrame(frame)
        }

        let raf = 0
        const start = performance.now()
        const tick = (now: number) => {
            const p = Math.min(1, (now - start) / duration)
            setValue(Math.round(target * (1 - Math.pow(1 - p, 3))))
            if (p < 1) raf = requestAnimationFrame(tick)
        }
        raf = requestAnimationFrame(tick)
        return () => cancelAnimationFrame(raf)
    }, [run, target, duration, reduced])

    return value
}

/* ---------- icons ---------- */

function IconWhatsApp() {
    return (
        <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
            <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3Z" />
        </svg>
    )
}

function IconArrow({ dir = 'up-right' }: { dir?: 'up-right' | 'down' | 'right' }) {
    const d = {
        'up-right': 'M7 17 17 7M9 7h8v8',
        down: 'M12 5v14M6 13l6 6 6-6',
        right: 'M5 12h14M13 6l6 6-6 6',
    }[dir]

    return (
        <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            width="18"
            height="18"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="square"
        >
            <path d={d} />
        </svg>
    )
}

/* ---------- pieces ---------- */

function Mantra() {
    return <p className="chapter-mantra">El estilo cambia. El sistema queda.</p>
}

function TiltCard({ children, className }: { children: ReactNode; className: string }) {
    const ref = useRef<HTMLDivElement>(null)

    const onMove = (e: PointerEvent<HTMLDivElement>) => {
        const el = ref.current
        if (!el || e.pointerType !== 'mouse') return
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
        const r = el.getBoundingClientRect()
        const x = (e.clientX - r.left) / r.width - 0.5
        const y = (e.clientY - r.top) / r.height - 0.5
        el.style.setProperty('--ry', `${(x * 8).toFixed(2)}deg`)
        el.style.setProperty('--rx', `${(-y * 8).toFixed(2)}deg`)
    }

    const reset = () => {
        ref.current?.style.setProperty('--rx', '0deg')
        ref.current?.style.setProperty('--ry', '0deg')
    }

    return (
        <div ref={ref} className={className} onPointerMove={onMove} onPointerLeave={reset}>
            {children}
        </div>
    )
}

function AnimeStats() {
    const [ref, seen] = useInView<HTMLDivElement>(0.4)
    const hype = useCountUp(99, seen, 1600)

    return (
        <div ref={ref} className="stats">
            <div className="stats-head">
                <span>Ficha de personaje</span>
                <strong>El Hype</strong>
                <em>Lv.99</em>
            </div>
            <div className="stat">
                <div className="stat-label">
                    <span>HYPE</span>
                    <strong aria-label="Hype 99 por ciento">{hype}%</strong>
                </div>
                <div className="stat-bar">
                    <i style={{ width: `${hype}%` }} />
                </div>
            </div>
            <div className="stat is-zero">
                <div className="stat-label">
                    <span>RESULTADOS</span>
                    <strong>0%</strong>
                </div>
                <div className="stat-bar">
                    <i style={{ width: '0%' }} />
                </div>
            </div>
        </div>
    )
}

/* ---------- formulario real ---------- */

function readField(form: HTMLFormElement, name: string): string {
    const field = form.elements.namedItem(name)
    if (field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) {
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
    // Se fija en el primer intento y se reusa en reintentos: submitLead
    // deriva la idempotencia del payload, que debe ser estable.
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
        const servicio = readField(form, 'servicio') || 'pagina-web'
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
        trackFormSubmit('pagina-web')
        setSent(true)
    }

    if (sent) {
        return (
            <div className="form-success" role="status">
                <strong>Listo. Recibimos tu mensaje.</strong>
                <p>Te respondo a la brevedad. Si preferís, seguimos por WhatsApp.</p>
                <a
                    className="btn btn-primary"
                    href={WA}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => trackWhatsApp('pagina-web-form-success')}
                >
                    <IconWhatsApp /> Escribir por WhatsApp
                </a>
            </div>
        )
    }

    return (
        <>
            <form className="bz-form" onSubmit={handleSubmit} noValidate>
                <div className="pw-hp" aria-hidden="true">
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

                <label className="field">
                    <span>Nombre</span>
                    <input
                        name="nombre"
                        required
                        maxLength={120}
                        autoComplete="name"
                        placeholder="¿Cómo te llamás?"
                    />
                </label>

                <label className="field">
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

                <label className="field">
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

                <label className="field">
                    <span>Servicio</span>
                    <select name="servicio" defaultValue="pagina-web">
                        <option value="pagina-web">Web $200.000 · landing o sitio corto</option>
                        <option value="otra-consulta">Otra cosa (se cotiza)</option>
                    </select>
                </label>

                <label className="field full">
                    <span>Mensaje</span>
                    <textarea
                        name="mensaje"
                        rows={4}
                        required
                        maxLength={5000}
                        placeholder="Qué hace tu pyme y qué necesitás de la web."
                    />
                </label>

                <div className="check full">
                    <input id="pw-consent" name="consentimiento" type="checkbox" required />
                    <label htmlFor="pw-consent">
                        Acepto la <Link to="/privacidad">política de privacidad</Link> (versión{' '}
                        {PRIVACY_VERSION}) y el tratamiento de mis datos para responder esta
                        consulta.
                    </label>
                </div>

                {error && (
                    <div className="form-error full" role="alert">
                        <p>{error}</p>
                        <a
                            href={WA}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => trackWhatsApp('pagina-web-form-error')}
                        >
                            Escríbeme por WhatsApp
                        </a>
                    </div>
                )}

                <div className="full form-foot">
                    <button
                        className="btn btn-primary"
                        type="submit"
                        disabled={sending}
                        aria-busy={sending}
                    >
                        {sending ? (
                            'Enviando…'
                        ) : (
                            <>
                                Quiero mi web <IconArrow dir="right" />
                            </>
                        )}
                    </button>
                </div>
            </form>
            <p className="micro">Tus datos se guardan para responderte; podés pedir borrarlos.</p>
        </>
    )
}

/* ---------- app ---------- */

export default function PaginaWebPage() {
    const [active, setActive] = useState(0)
    const [stickyOn, setStickyOn] = useState(false)
    const rootRef = useRef<HTMLDivElement>(null)

    usePageTracking()
    useScrollToTop()

    // Scroll-driven skin: el capítulo cuya parte superior cruzó el 45% del
    // viewport define la piel. Todo se calcula dentro de `.pagina-web`.
    useEffect(() => {
        const root = rootRef.current
        if (!root) return

        let raf = 0
        const update = () => {
            raf = 0
            const vh = window.innerHeight
            const line = vh * 0.45
            const sections = root.querySelectorAll<HTMLElement>('[data-chapter]')

            let idx = 0
            for (const section of sections) {
                if (section.getBoundingClientRect().top <= line) {
                    idx = Number(section.dataset.chapter)
                }
            }
            setActive(idx)

            const hero = root.querySelector<HTMLElement>('#inicio')
            const contact = root.querySelector<HTMLElement>('#contacto')
            const pastHero = hero ? hero.getBoundingClientRect().bottom < vh * 0.35 : false
            const atContact = contact ? contact.getBoundingClientRect().top < vh * 0.85 : false
            setStickyOn(pastHero && !atContact)

            const max = root.scrollHeight - vh
            const progress = max > 0 ? window.scrollY / max : 0
            root.style.setProperty('--progress', String(Math.min(1, Math.max(0, progress))))
        }

        const onScroll = () => {
            if (!raf) raf = requestAnimationFrame(update)
        }

        const initialFrame = requestAnimationFrame(update)
        window.addEventListener('scroll', onScroll, { passive: true })
        window.addEventListener('resize', onScroll)

        return () => {
            cancelAnimationFrame(raf)
            cancelAnimationFrame(initialFrame)
            window.removeEventListener('scroll', onScroll)
            window.removeEventListener('resize', onScroll)
        }
    }, [])

    // Reveal on enter, solo dentro de la landing.
    useEffect(() => {
        const root = rootRef.current
        if (!root) return

        const els = root.querySelectorAll<HTMLElement>('[data-reveal]')
        const io = new IntersectionObserver(
            (entries) => {
                entries.forEach((entry) => {
                    if (entry.isIntersecting) {
                        entry.target.classList.add('is-in')
                        io.unobserve(entry.target)
                    }
                })
            },
            { threshold: 0.15, rootMargin: '0px 0px -8% 0px' },
        )

        els.forEach((el) => io.observe(el))
        return () => io.disconnect()
    }, [])

    const sec = (idx: number, cls: string) => `${cls} ${active === idx ? 'is-active' : ''}`

    return (
        <div ref={rootRef} className="pagina-web" data-skin={CHAPTERS[active].skin}>
            <SeoMeta path="/pagina-web" />

            <div className="stage" aria-hidden="true">
                <div className="stage-layer layer-buzz" />
                <div className="stage-layer layer-glass">
                    <span className="orb orb-a" />
                    <span className="orb orb-b" />
                </div>
                <div className="stage-layer layer-anime" />
                <div className="stage-layer layer-saas" />
            </div>

            <a className="skip-link" href="#contenido">
                Saltar al contenido
            </a>

            <header className="site-header">
                <a className="logo" href="#inicio" aria-label="Buzzness, volver al inicio">
                    Buzzness
                </a>
                <span className="page-label">Página web</span>
                <span className="hdr-counter" aria-label={`Capítulo ${active} de 4`}>
                    {String(active).padStart(2, '0')}/04
                </span>
                <a
                    className="hdr-cta"
                    href={WA}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => trackWhatsApp('pagina-web-header')}
                >
                    <IconWhatsApp />
                    Hablemos
                </a>
            </header>

            <main id="contenido" tabIndex={-1}>
                {/* 1 · HERO — Buzzness */}
                <section id="inicio" data-chapter="0" className={sec(0, 'chapter s-buzz hero')}>
                    <div className="chapter-inner">
                        <div className="hero-top">
                            <p className="bz-eyebrow">PÁGINA WEB · PYME CHILENA</p>
                            <p className="price-tag offset">
                                <strong>$200.000</strong>
                                <span>CLP · precio cerrado</span>
                            </p>
                        </div>
                        <h1>
                            Página web para pymes en Chile: tu próxima web{' '}
                            <mark>no es una plantilla.</mark>
                        </h1>
                        <div className="hero-copy" data-reveal>
                            <p className="lead">
                                Landing de una página o sitio corto de hasta 5 secciones. La
                                construimos en 2 jornadas + 1 reunión. Con medición, WhatsApp y el
                                código en tus manos.
                            </p>
                            <div className="actions">
                                <a
                                    className="btn btn-primary"
                                    href={WA}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    onClick={() => trackWhatsApp('pagina-web-hero')}
                                >
                                    <IconWhatsApp /> Quiero mi web
                                </a>
                                <a className="btn btn-secondary" href="#contacto">
                                    Dejar mis datos <IconArrow dir="down" />
                                </a>
                            </div>
                        </div>
                        <a className="scroll-cue" href="#capitulo-01">
                            Seguí scrolleando. La página va a cambiar de piel.
                            <span aria-hidden="true">
                                <IconArrow dir="down" />
                            </span>
                        </a>
                    </div>
                </section>

                {/* 2 · CAPÍTULO 01 — Glassmorphism */}
                <section id="capitulo-01" data-chapter="1" className={sec(1, 'chapter s-glass')}>
                    <div className="chapter-inner split">
                        <div className="copy" data-reveal>
                            <p className="glass-eyebrow">CAPÍTULO 01 · EL ESTILO DE MODA</p>
                            <h2>Se ve increíble. Pero no te dice si funciona.</h2>
                            <p className="body">
                                Cristal, blur, degradados. Es el look de todas las startups. El
                                problema no es el estilo: es que si tu web se ve como todas, tu
                                negocio se lee como todas.
                            </p>
                            <p className="glass-line">El estilo no es la estrategia.</p>
                            <a className="glass-btn" href="#capitulo-02">
                                Quiero una web que mida <IconArrow dir="down" />
                            </a>
                        </div>
                        <div
                            className="glass-stage"
                            data-reveal
                            style={{ '--d': '120ms' } as CSSProperties}
                        >
                            <span className="glass-blob" aria-hidden="true" />
                            <TiltCard className="glass-card">
                                <div className="gc-head">
                                    <span>Panel de resultados</span>
                                    <span className="gc-chip">
                                        <i /> En vivo
                                    </span>
                                </div>
                                <dl>
                                    <div>
                                        <dt>Leads:</dt>
                                        <dd>—</dd>
                                    </div>
                                    <div>
                                        <dt>Conversión:</dt>
                                        <dd>—</dd>
                                    </div>
                                    <div>
                                        <dt>CAC:</dt>
                                        <dd>—</dd>
                                    </div>
                                </dl>
                                <svg
                                    className="gc-spark"
                                    viewBox="0 0 300 60"
                                    preserveAspectRatio="none"
                                    aria-hidden="true"
                                >
                                    <path d="M0 40 H300" />
                                </svg>
                            </TiltCard>
                            <p className="glass-caption">Bonito. Sin números.</p>
                        </div>
                    </div>
                    <Mantra />
                </section>

                {/* 3 · CAPÍTULO 02 — Anime / manga */}
                <section id="capitulo-02" data-chapter="2" className={sec(2, 'chapter s-anime')}>
                    <div className="chapter-inner manga-page">
                        <div className="panel panel-title" data-reveal>
                            <span className="speedlines" aria-hidden="true" />
                            <p className="anime-eyebrow">CAPÍTULO 02 · LA PROMESA FUTURISTA</p>
                            <h2>
                                IA, agentes, automatización. <span>¿O otra capa de humo?</span>
                            </h2>
                            <span className="sfx sfx-hype" aria-hidden="true">
                                ハイプ
                            </span>
                        </div>
                        <figure
                            className="panel panel-art"
                            data-reveal
                            style={{ '--d': '80ms' } as CSSProperties}
                        >
                            <img
                                src="/assets/manga-hype.webp"
                                alt="Ilustración estilo manga: una persona en su local se tapa los ojos frente a una pantalla gigante llena de humo y promesas de IA."
                                width={800}
                                height={1000}
                                loading="lazy"
                                decoding="async"
                            />
                            <span className="sfx sfx-don" aria-hidden="true">
                                ドン!
                            </span>
                        </figure>
                        <div
                            className="panel panel-body"
                            data-reveal
                            style={{ '--d': '120ms' } as CSSProperties}
                        >
                            <p className="body">
                                La tecnología no arregla un embudo roto. Primero el problema,
                                después la herramienta. No vendemos futuro: construimos sistemas que
                                se pueden medir.
                            </p>
                            <a className="anime-btn" href="#capitulo-03">
                                Bajemos el humo <IconArrow dir="down" />
                            </a>
                        </div>
                        <div
                            className="panel panel-stats"
                            data-reveal
                            style={{ '--d': '180ms' } as CSSProperties}
                        >
                            <AnimeStats />
                            <p className="bubble">Sin datos = sin decisión.</p>
                        </div>
                    </div>
                    <Mantra />
                </section>

                {/* 4 · CAPÍTULO 03 — SaaS genérico */}
                <section id="capitulo-03" data-chapter="3" className={sec(3, 'chapter s-saas')}>
                    <div className="chapter-inner">
                        <div className="saas-fakenav" aria-hidden="true">
                            <span className="saas-logo">
                                <i /> Synerflow
                            </span>
                            <span className="saas-links">Producto · Soluciones · Precios</span>
                            <span className="saas-try">Empezar gratis</span>
                        </div>
                        <div className="saas-hero" data-reveal>
                            <p className="saas-badge">CAPÍTULO 03 · EL SAAS GENÉRICO</p>
                            <h2>Tu pyme no es un template.</h2>
                            <p className="body">
                                Mismo hero. Mismas cards. Mismo “potenciá tu negocio”. Si tu web se
                                ve como todas, tu negocio se lee como todos. Plantilla ≠ sistema.
                            </p>
                            <a className="saas-btn" href="#contacto">
                                Quiero algo mío <IconArrow dir="right" />
                            </a>
                        </div>
                        <div className="saas-grid">
                            {['Escalable', 'Innovador', 'Sinergia'].map((w, i) => (
                                <article
                                    className="saas-card"
                                    key={w}
                                    data-reveal
                                    style={{ '--d': `${i * 60}ms` } as CSSProperties}
                                >
                                    <span className="saas-icon" aria-hidden="true" />
                                    <h3>{w}</h3>
                                    <p>
                                        Soluciones de próxima generación para potenciar tu negocio.
                                    </p>
                                    <span className="saas-note">esto no te diferencia</span>
                                </article>
                            ))}
                            <article
                                className="saas-card saas-price"
                                data-reveal
                                style={{ '--d': '180ms' } as CSSProperties}
                            >
                                <span className="saas-plan">Plan Pro</span>
                                <del>$99/mes</del>
                                <p>¿De qué? Si no sabés qué mide, no sabés qué pagás.</p>
                            </article>
                        </div>
                    </div>
                    <Mantra />
                </section>

                {/* 5 · CIERRE */}
                <section id="contacto" data-chapter="4" className={sec(4, 'block s-buzz contact')}>
                    <div className="chapter-inner contact-inner">
                        <div className="scope" data-reveal>
                            <div className="scope-col">
                                <p className="scope-label">Qué incluye</p>
                                <p className="scope-text">
                                    Landing de una página o sitio corto de hasta 5 secciones
                                    (Inicio, Nosotros, Servicios, Blog, Contacto), responsive, SEO
                                    on-page, analytics, CTA de WhatsApp y formulario.
                                </p>
                            </div>
                            <div className="scope-col">
                                <p className="scope-label">Qué no incluye</p>
                                <p className="scope-text">
                                    E-commerce, área de clientes, multi-idioma, integraciones
                                    complejas, panel admin. Conexión a un LLM: se cotiza aparte.
                                </p>
                            </div>
                        </div>
                        <div className="contact-grid">
                            <div className="contact-form offset" data-reveal>
                                <h2>Contame qué necesitás.</h2>
                                <p className="contact-sub">
                                    Te respondo a la brevedad. Sin formularios eternos.
                                </p>
                                <LeadForm />
                            </div>
                            <aside
                                className="contact-aside"
                                data-reveal
                                style={{ '--d': '120ms' } as CSSProperties}
                            >
                                <h2>¿Todavía con dudas?</h2>
                                <p>
                                    Mirá lo que hacemos o escribinos directo. Si no es para vos,
                                    mejor saberlo ahora.
                                </p>
                                <nav className="aside-links" aria-label="Otros canales">
                                    <a
                                        className="is-wa"
                                        href={WA}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        onClick={() => trackWhatsApp('pagina-web-aside')}
                                    >
                                        <span>
                                            <IconWhatsApp /> WhatsApp
                                        </span>
                                        <IconArrow />
                                    </a>
                                    <a
                                        href="https://instagram.com/buzzness.cl"
                                        target="_blank"
                                        rel="noopener noreferrer"
                                    >
                                        <span>Instagram</span>
                                        <small>buzzness.cl</small>
                                    </a>
                                    <a
                                        href="https://www.linkedin.com/in/crisalva1414"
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
                                    <Link to="/servicios">
                                        <span>Ver servicios</span>
                                        <IconArrow dir="right" />
                                    </Link>
                                    <Link to="/proyectos">
                                        <span>Ver proyectos</span>
                                        <IconArrow dir="right" />
                                    </Link>
                                    <Link to="/blog">
                                        <span>Leer el blog</span>
                                        <IconArrow dir="right" />
                                    </Link>
                                </nav>
                                <p className="micro">Sin compromiso. Sin llamadas sorpresa.</p>
                            </aside>
                        </div>
                    </div>
                </section>
            </main>

            <footer className="site-footer">
                <a
                    className="footer-cta"
                    href={WA}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => trackWhatsApp('pagina-web-footer')}
                >
                    <span className="footer-cta-label">
                        <IconWhatsApp /> Escribinos por WhatsApp
                    </span>
                    <span className="footer-cta-main">
                        Quiero mi web
                        <span className="footer-cta-arrow" aria-hidden="true">
                            <IconArrow />
                        </span>
                    </span>
                </a>
                <div className="footer-meta">
                    <span>© {YEAR} Buzzness · Chile</span>
                    <span aria-hidden="true">◆</span>
                    <Link to="/privacidad">Privacidad</Link>
                    <Link to="/terminos">Términos</Link>
                    <Link to="/contacto">Contacto</Link>
                    <a
                        href="https://instagram.com/buzzness.cl"
                        target="_blank"
                        rel="noopener noreferrer"
                    >
                        Instagram
                    </a>
                    <a
                        href="https://www.linkedin.com/in/crisalva1414"
                        target="_blank"
                        rel="noopener noreferrer"
                    >
                        LinkedIn
                    </a>
                    <a
                        href="https://github.com/CrisAlva1414"
                        target="_blank"
                        rel="noopener noreferrer"
                    >
                        GitHub
                    </a>
                </div>
            </footer>

            <a
                className={`sticky-cta ${stickyOn ? 'is-on' : ''}`}
                href={WA}
                target="_blank"
                rel="noopener noreferrer"
                aria-hidden={!stickyOn}
                tabIndex={stickyOn ? 0 : -1}
                onClick={() => trackWhatsApp('pagina-web-sticky')}
            >
                <IconWhatsApp /> Quiero mi web · $200.000
            </a>

            <ConsentBanner />
        </div>
    )
}
