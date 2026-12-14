import {
    useCallback,
    useEffect,
    useRef,
    useState,
    type FormEvent,
    type ReactNode,
    type Ref,
} from 'react'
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
import { SystemTimeline } from './SystemTimeline'
import './automatizacion.css'

/*
 * Landing /automatizacion.
 *
 * Identidad única Buzzness. La página abre con la historia (#inicio): un
 * video-scroll en desktop (≥1024px, sin reduced-motion, sin saveData) y una
 * secuencia de bloques estáticos con poster en mobile/reduced-motion/sin JS.
 * El acto 01 es la portada; el resto de secciones va debajo. El CSS está
 * scopeado bajo `.pagina-automatizacion`.
 */

const WHATSAPP_NUMBER = '56937662776'
const WA_MESSAGE = 'Hola, quiero automatizar un proceso'
const WA = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(WA_MESSAGE)}`
const SERVICE_SLUG = 'automatizacion'

interface Act {
    id: string
    num: string
    time: string
    copy: string
    extra?: string
    poster: string
    video: string
    duration: number
}

const ACTS: Act[] = [
    {
        id: 'acto-01',
        num: '01',
        time: '23:40',
        copy: 'Compra confirmada en la tienda. El pedido entra solo.',
        poster: '/video/automatizacion/poster-1.webp',
        video: '/video/automatizacion/p1-compra.mp4',
        duration: 6,
    },
    {
        id: 'acto-02',
        num: '02',
        time: '23:41',
        copy: 'El aviso llega al taller en segundos. Una unidad menos en bodega.',
        poster: '/video/automatizacion/poster-2.webp',
        video: '/video/automatizacion/p2-aviso.mp4',
        duration: 5.5,
    },
    {
        id: 'acto-03',
        num: '03',
        time: '23:41',
        copy: 'Boleta electrónica emitida (vía proveedor autorizado) y la orden arranca.',
        poster: '/video/automatizacion/poster-3.webp',
        video: '/video/automatizacion/p3-madera.mp4',
        duration: 4.5,
    },
    {
        id: 'acto-04',
        num: '04',
        time: '07:30',
        copy: 'Orden de salida, embalaje y aviso al cliente. La caja sale.',
        poster: '/video/automatizacion/poster-4.webp',
        video: '/video/automatizacion/p4-envio.mp4',
        duration: 4,
    },
    {
        id: 'acto-05',
        num: '05',
        time: '16:30',
        copy: 'La caja llega. Boleta, stock y envío cuadrados.',
        extra: 'Mientras tanto, vos hacés lo tuyo.',
        poster: '/video/automatizacion/poster-5.webp',
        video: '/video/automatizacion/p5-apertura.mp4',
        duration: 4,
    },
]

const TIME_CARDS = [
    { icon: 'person', text: 'Atender al cliente que sí está frente a vos.' },
    { icon: 'sell', text: 'Salir a vender en vez de armar planillas.' },
    { icon: 'clock', text: 'Cerrar el local a horario.' },
    { icon: 'next', text: 'Emprender lo próximo.' },
] as const

const INCLUDES = [
    'Diagnóstico del proceso actual.',
    'De 1 a 3 flujos automatizados.',
    'Integración con los sistemas que ya usás (tienda, boleta, bodega, WhatsApp, CRM).',
    'Documentación, entrega y handover.',
    '1 ronda de ajustes.',
]

const EXCLUDES = [
    'Software a medida ni SaaS.',
    'Soporte fuera de horario.',
    'Pauta o publicidad.',
    'Licencias de terceros.',
    'Desarrollo ilimitado.',
    'Conexión a un LLM (se cotiza aparte).',
]

/* ---------- utils / hooks ---------- */

function canUseVideoScrub(): boolean {
    if (typeof window === 'undefined') return false
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false
    if (!window.matchMedia('(min-width: 1024px)').matches) return false
    const navigatorWithConnection = navigator as Navigator & {
        connection?: { saveData?: boolean }
    }
    if (navigatorWithConnection.connection?.saveData === true) return false
    return true
}

function useVideoScrubMode() {
    const [scrub, setScrub] = useState(canUseVideoScrub)

    useEffect(() => {
        const widthQuery = window.matchMedia('(min-width: 1024px)')
        const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
        const sync = () => setScrub(canUseVideoScrub())
        widthQuery.addEventListener('change', sync)
        motionQuery.addEventListener('change', sync)
        return () => {
            widthQuery.removeEventListener('change', sync)
            motionQuery.removeEventListener('change', sync)
        }
    }, [])

    return scrub
}

/* ---------- icons ---------- */

const CARD_ICON_PATHS: Record<(typeof TIME_CARDS)[number]['icon'], ReactNode> = {
    person: (
        <>
            <circle cx="12" cy="8" r="4" />
            <path d="M5 20c0-3.3 3.1-6 7-6s7 2.7 7 6" />
        </>
    ),
    sell: (
        <>
            <path d="M4 9h16l-2-5H6L4 9Z" />
            <path d="M6 9v10h12V9M9 13h6" />
        </>
    ),
    clock: (
        <>
            <circle cx="12" cy="12" r="9" />
            <path d="M12 7v5l3 2" />
        </>
    ),
    next: (
        <>
            <path d="M12 3v4M12 17v4M4.9 6.3l2.8 2.8M16.3 14.9l2.8 2.8" />
            <path d="M3 12h4M17 12h4M4.9 17.7l2.8-2.8M16.3 9.1l2.8-2.8" />
            <circle cx="12" cy="12" r="3" />
        </>
    ),
}

function CardIcon({ name }: { name: (typeof TIME_CARDS)[number]['icon'] }) {
    return (
        <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            width="24"
            height="24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="square"
            focusable="false"
        >
            {CARD_ICON_PATHS[name]}
        </svg>
    )
}

/* ---------- story: portada + overlay + static + scrub ---------- */

type PlayState = 'idle' | 'playing' | 'paused'

interface ScrollLockState {
    htmlOverflow: string
    bodyOverflow: string
    bodyPaddingRight: string
}

function lockPageScroll(stateRef: { current: ScrollLockState | null }) {
    if (stateRef.current) return
    const html = document.documentElement
    const body = document.body
    const scrollbarWidth = window.innerWidth - html.clientWidth
    stateRef.current = {
        htmlOverflow: html.style.overflow,
        bodyOverflow: body.style.overflow,
        bodyPaddingRight: body.style.paddingRight,
    }
    html.style.overflow = 'hidden'
    body.style.overflow = 'hidden'
    if (scrollbarWidth > 0) body.style.paddingRight = `${scrollbarWidth}px`
}

function unlockPageScroll(stateRef: { current: ScrollLockState | null }) {
    const saved = stateRef.current
    if (!saved) return
    document.documentElement.style.overflow = saved.htmlOverflow
    document.body.style.overflow = saved.bodyOverflow
    document.body.style.paddingRight = saved.bodyPaddingRight
    stateRef.current = null
}

function PlayIcon() {
    return (
        <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            width="16"
            height="16"
            fill="currentColor"
            focusable="false"
        >
            <path d="M8 5v14l11-7z" />
        </svg>
    )
}

function CoverPanel({
    canPlay = false,
    playState = 'idle',
    onStartPlay,
    playButtonRef,
}: {
    canPlay?: boolean
    playState?: PlayState
    onStartPlay?: () => void
    playButtonRef?: Ref<HTMLButtonElement>
}) {
    const act = ACTS[0]

    return (
        <div className="auto-panel auto-panel--cover">
            <div className="auto-panel__top">
                <span className="auto-panel__num">
                    {act.num}
                    <span>/{String(ACTS.length).padStart(2, '0')}</span>
                </span>
                <span className="auto-panel__time">{act.time}</span>
            </div>
            <p className="auto-cover__eyebrow">AUTOMATIZACIÓN · PYME CHILENA</p>
            <h1 id="auto-cover-title" className="auto-cover__title">
                Automatización para pymes en Chile: <mark>tu próxima compra se resuelve sola.</mark>
            </h1>
            <p className="auto-cover__lead">
                Conectamos los sistemas que ya usás —tienda, boleta, bodega, WhatsApp— en un solo
                flujo. Desde $200.000, precio cerrado por escrito.
            </p>
            <p className="auto-cover__price">Desde $200.000 · precio cerrado por escrito</p>
            <div className="auto-cover__actions">
                <a
                    className="auto-btn auto-btn--primary"
                    href={WA}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => trackWhatsApp('automatizacion-hero', SERVICE_SLUG)}
                >
                    <WhatsAppIcon /> Quiero automatizar un proceso
                </a>
                {canPlay && playState === 'idle' && (
                    <button
                        ref={playButtonRef}
                        type="button"
                        className="auto-btn auto-btn--secondary auto-play-start"
                        onClick={onStartPlay}
                        aria-label="Reproducir la historia"
                        aria-pressed={false}
                    >
                        <PlayIcon /> Ver la historia
                    </button>
                )}
            </div>
            <p className="auto-cover__micro">
                Seguí scrolleando: así se ve una compra de punta a punta.
            </p>
            <p className="auto-cover__storyline">{act.copy}</p>
            <SystemTimeline actIndex={0} />
            <p className="auto-cover__note">
                Ejemplo ilustrativo: cada integración depende de los sistemas que ya usás y se
                define en el diagnóstico.
            </p>
        </div>
    )
}

function ActPanel({
    act,
    actIndex,
    total,
    ctaTabIndex = 0,
}: {
    act: Act
    actIndex: number
    total: number
    ctaTabIndex?: number
}) {
    return (
        <div className="auto-panel">
            <div className="auto-panel__top">
                <span className="auto-panel__num">
                    {act.num}
                    <span>/{String(total).padStart(2, '0')}</span>
                </span>
                <span className="auto-panel__time">{act.time}</span>
            </div>
            <p className="auto-panel__copy">{act.copy}</p>
            {act.extra && <p className="auto-panel__extra">{act.extra}</p>}
            <SystemTimeline actIndex={actIndex} />
            <p className="auto-panel__counter">pasos automáticos: 5 · intervenciones tuyas: 0</p>
            {act.extra && (
                <a
                    className="auto-btn auto-btn--primary auto-panel__cta"
                    href={WA}
                    target="_blank"
                    rel="noopener noreferrer"
                    tabIndex={ctaTabIndex}
                    onClick={() => trackWhatsApp('automatizacion-historia', SERVICE_SLUG)}
                >
                    <WhatsAppIcon /> Quiero automatizar un proceso
                </a>
            )}
        </div>
    )
}

function StoryStatic() {
    return (
        <section
            id="inicio"
            className="auto-story auto-story--static"
            aria-label="Historia de una compra automatizada"
        >
            <span id="historia" className="auto-anchor" aria-hidden="true" />
            {ACTS.map((act, index) => (
                <article key={act.id} id={act.id} data-act={act.id} className="auto-act">
                    <img
                        className="auto-act__poster"
                        src={act.poster}
                        alt=""
                        aria-hidden="true"
                        width={1280}
                        height={720}
                        loading={index === 0 ? 'eager' : 'lazy'}
                        decoding="async"
                    />
                    <div className="auto-act__scrim" aria-hidden="true" />
                    <div className="auto-act__overlay">
                        {index === 0 ? (
                            <CoverPanel />
                        ) : (
                            <ActPanel act={act} actIndex={index} total={ACTS.length} />
                        )}
                    </div>
                </article>
            ))}
        </section>
    )
}

function StoryScrub() {
    const sectionRef = useRef<HTMLElement>(null)
    const videoRefs = useRef<Array<HTMLVideoElement | null>>([])
    const lastRequestedRef = useRef<number[]>(ACTS.map(() => -1))
    const requestedRef = useRef<boolean[]>(ACTS.map(() => false))
    const activeRef = useRef(0)
    const playStateRef = useRef<PlayState>('idle')
    const scrollLockRef = useRef<ScrollLockState | null>(null)
    const playButtonRef = useRef<HTMLButtonElement>(null)
    const pauseButtonRef = useRef<HTMLButtonElement>(null)
    const pendingFocusRef = useRef<'pause' | 'play' | 'cta' | null>(null)
    const [near, setNear] = useState(false)
    const [requested, setRequested] = useState<boolean[]>(() => ACTS.map(() => false))
    const [ready, setReady] = useState<boolean[]>(() => ACTS.map(() => false))
    const [inView, setInView] = useState(false)
    const [active, setActive] = useState(0)
    const [videoFailed, setVideoFailed] = useState(false)
    const [playState, setPlayState] = useState<PlayState>('idle')

    const requestAct = useCallback((index: number) => {
        if (index < 0 || index >= ACTS.length) return
        if (requestedRef.current[index]) return
        requestedRef.current[index] = true
        setRequested(requestedRef.current.slice())
    }, [])

    // Pide el video recién cuando la sección entra al viewport. El hero ya no
    // existe: la historia abre la página y el acto 01 pide solo su plano.
    useEffect(() => {
        const el = sectionRef.current
        if (!el) return

        const nearObserver = new IntersectionObserver(
            (entries) => {
                if (entries.some((entry) => entry.isIntersecting)) {
                    setNear(true)
                    nearObserver.disconnect()
                }
            },
            // -1px en el borde inferior: si un bloque previo midiera exacto
            // 100svh, la sección no debe disparar por tocar el borde.
            { rootMargin: '0px 0px -1px 0px' },
        )
        nearObserver.observe(el)

        const viewObserver = new IntersectionObserver(
            (entries) => {
                setInView(entries[0]?.isIntersecting === true)
            },
            { threshold: 0, rootMargin: '0px 0px -1px 0px' },
        )
        viewObserver.observe(el)

        return () => {
            nearObserver.disconnect()
            viewObserver.disconnect()
        }
    }, [])

    const leavePlayback = useCallback((finish: boolean) => {
        if (playStateRef.current === 'idle') return
        pendingFocusRef.current = finish ? 'cta' : 'play'
        const index = activeRef.current
        const video = videoRefs.current[index]
        const duration =
            video && Number.isFinite(video.duration) && video.duration > 0
                ? video.duration
                : ACTS[index].duration
        const local = video ? Math.min(1, Math.max(0, video.currentTime / duration)) : 0

        playStateRef.current = 'idle'
        setPlayState('idle')
        videoRefs.current.forEach((item) => {
            if (!item) return
            try {
                item.pause()
            } catch {
                // el video pudo haberse desmontado
            }
        })
        lastRequestedRef.current = ACTS.map(() => -1)
        unlockPageScroll(scrollLockRef)

        const el = sectionRef.current
        if (el) {
            const storyTop = el.getBoundingClientRect().top + window.scrollY
            const scrollable = el.offsetHeight - window.innerHeight
            const progress = finish
                ? (ACTS.length - 1 + 0.2) / ACTS.length
                : (index + Math.min(0.99, local)) / ACTS.length
            window.scrollTo({
                top: storyTop + scrollable * progress,
                behavior: 'instant',
            })
        }
    }, [])

    const startPlayback = useCallback(() => {
        if (playStateRef.current !== 'idle') return
        const el = sectionRef.current
        if (el) {
            const storyTop = el.getBoundingClientRect().top + window.scrollY
            window.scrollTo({ top: storyTop, behavior: 'instant' })
        }
        activeRef.current = 0
        setActive(0)
        requestAct(0)
        requestAct(1)
        videoRefs.current.forEach((item, index) => {
            if (!item) return
            try {
                item.pause()
            } catch {
                // sin video cargado
            }
            if (index === 0 && item.readyState >= 1) {
                try {
                    item.currentTime = 0
                } catch {
                    // seek no disponible todavía
                }
            }
        })
        lockPageScroll(scrollLockRef)
        pendingFocusRef.current = 'pause'
        playStateRef.current = 'playing'
        setPlayState('playing')
    }, [requestAct])

    const togglePlayPause = useCallback(() => {
        const current = playStateRef.current
        if (current === 'idle') return
        if (current === 'playing') {
            const video = videoRefs.current[activeRef.current]
            try {
                video?.pause()
            } catch {
                // ignorar
            }
            playStateRef.current = 'paused'
            setPlayState('paused')
        } else {
            playStateRef.current = 'playing'
            setPlayState('playing')
        }
    }, [])

    const handleVideoEnded = (index: number) => {
        if (playStateRef.current === 'idle' || index !== activeRef.current) return
        if (index >= ACTS.length - 1) {
            leavePlayback(true)
            return
        }
        const nextIndex = index + 1
        activeRef.current = nextIndex
        setActive(nextIndex)
        requestAct(nextIndex)
        if (nextIndex + 1 < ACTS.length) requestAct(nextIndex + 1)
        videoRefs.current.forEach((item, itemIndex) => {
            if (!item) return
            if (itemIndex !== nextIndex) {
                try {
                    item.pause()
                } catch {
                    // ignorar
                }
            } else if (item.readyState >= 1) {
                try {
                    item.currentTime = 0
                } catch {
                    // el nuevo video aún no tiene metadata
                }
            }
        })
    }

    // Reproducción secuencial: espera el src/ready del acto activo y llama
    // play(). Si falla o lo rechazan, vuelve al modo scroll sin romper.
    useEffect(() => {
        if (playState !== 'playing') return
        const index = active
        const video = videoRefs.current[index]
        if (!video) {
            const timeout = window.setTimeout(() => leavePlayback(false), 0)
            return () => window.clearTimeout(timeout)
        }
        let cancelled = false
        let cancelWait: (() => void) | null = null

        const run = async () => {
            if (!video.getAttribute('src')) {
                const gotSrc = await new Promise<boolean>((resolve) => {
                    let done = false
                    const started = performance.now()
                    let raf = 0
                    const check = () => {
                        if (done) return
                        if (video.getAttribute('src')) {
                            done = true
                            resolve(true)
                            return
                        }
                        if (performance.now() - started > 1500) {
                            done = true
                            resolve(false)
                            return
                        }
                        raf = requestAnimationFrame(check)
                    }
                    cancelWait = () => {
                        if (done) return
                        done = true
                        cancelAnimationFrame(raf)
                        resolve(false)
                    }
                    check()
                })
                if (!gotSrc || cancelled) return
            }

            if (video.readyState < 2) {
                const isReady = await new Promise<boolean>((resolve) => {
                    let done = false
                    const finish = (value: boolean) => {
                        if (done) return
                        done = true
                        window.clearTimeout(timer)
                        video.removeEventListener('loadeddata', onReady)
                        video.removeEventListener('canplay', onReady)
                        video.removeEventListener('error', onError)
                        resolve(value)
                    }
                    const onReady = () => finish(true)
                    const onError = () => finish(false)
                    const timer = window.setTimeout(() => finish(false), 6000)
                    cancelWait = () => finish(false)
                    video.addEventListener('loadeddata', onReady)
                    video.addEventListener('canplay', onReady)
                    video.addEventListener('error', onError)
                    if (video.readyState >= 2) finish(true)
                })
                if (!isReady) {
                    if (!cancelled) leavePlayback(false)
                    return
                }
            }

            if (cancelled) return
            try {
                await video.play()
            } catch {
                if (!cancelled) leavePlayback(false)
            }
        }

        run()
        return () => {
            cancelled = true
            cancelWait?.()
            try {
                video.pause()
            } catch {
                // ignorar
            }
        }
    }, [playState, active, leavePlayback])

    // Teclado: Space pausa/reanuda solo con foco fuera de controles/campos;
    // Esc sale del modo play salvo que el foco esté en un campo editable.
    useEffect(() => {
        const onKeyDown = (event: KeyboardEvent) => {
            if (playStateRef.current === 'idle') return
            const target = event.target
            const element = target instanceof Element ? target : null
            const inEditable = element instanceof HTMLElement && element.isContentEditable
            const interactive =
                inEditable ||
                Boolean(
                    element?.closest(
                        'button, a, input, select, textarea, [role="button"], [contenteditable]',
                    ),
                )
            const inField =
                inEditable ||
                Boolean(element?.closest('input, select, textarea, [contenteditable]'))

            if (event.code === 'Space') {
                if (interactive) return
                event.preventDefault()
                togglePlayPause()
                return
            }
            if (event.key === 'Escape') {
                if (inField) return
                event.preventDefault()
                leavePlayback(false)
            }
        }
        window.addEventListener('keydown', onKeyDown)
        return () => window.removeEventListener('keydown', onKeyDown)
    }, [togglePlayPause, leavePlayback])

    // Gestión de foco al entrar/salir de Play (después del commit de DOM).
    useEffect(() => {
        if (!pendingFocusRef.current) return
        const frame = requestAnimationFrame(() => {
            const target = pendingFocusRef.current
            pendingFocusRef.current = null
            if (target === 'pause') {
                pauseButtonRef.current?.focus()
                return
            }
            const currentActive = activeRef.current
            if (target === 'cta' || currentActive === ACTS.length - 1) {
                const cta = sectionRef.current?.querySelector<HTMLElement>(
                    '.auto-story__step.is-active a.auto-panel__cta',
                )
                if (cta) {
                    cta.focus()
                    return
                }
            }
            if (currentActive === 0) {
                playButtonRef.current?.focus()
                if (document.activeElement !== document.body) return
            }
            const step = sectionRef.current?.querySelector<HTMLElement>(
                '.auto-story__step.is-active',
            )
            step?.focus()
        })
        return () => cancelAnimationFrame(frame)
    }, [playState, active])

    useEffect(() => () => unlockPageScroll(scrollLockRef), [])

    // Anchors #acto-0X: llevar el scroll al tramo del acto (centro de su ventana).
    useEffect(() => {
        const scrollToHashAct = () => {
            const match = /^#acto-0([1-5])$/.exec(window.location.hash)
            if (!match) return
            const el = sectionRef.current
            if (!el) return
            const index = Number(match[1]) - 1
            const storyTop = el.getBoundingClientRect().top + window.scrollY
            const scrollable = Math.max(0, el.offsetHeight - window.innerHeight)
            const progress = (index + 0.5) / ACTS.length
            window.scrollTo({
                top: storyTop + scrollable * progress,
                behavior: 'instant',
            })
        }
        let frame = requestAnimationFrame(scrollToHashAct)
        const onHashChange = () => {
            cancelAnimationFrame(frame)
            frame = requestAnimationFrame(scrollToHashAct)
        }
        window.addEventListener('hashchange', onHashChange)
        return () => {
            cancelAnimationFrame(frame)
            window.removeEventListener('hashchange', onHashChange)
        }
    }, [])

    // rAF solo mientras la sección está en viewport. En scroll, mapea el
    // progreso 0→1 a los 5 actos; en play, usa el currentTime del video.
    useEffect(() => {
        if (!inView || !near) return
        let alive = true
        let raf = 0

        const tick = () => {
            if (!alive) return

            const el = sectionRef.current
            if (el) {
                if (playStateRef.current !== 'idle') {
                    const actIndex = activeRef.current
                    requestAct(actIndex)
                    if (actIndex + 1 < ACTS.length) requestAct(actIndex + 1)
                    const video = videoRefs.current[actIndex]
                    let local = 0
                    if (video) {
                        const duration =
                            Number.isFinite(video.duration) && video.duration > 0
                                ? video.duration
                                : ACTS[actIndex].duration
                        local = Math.min(1, Math.max(0, video.currentTime / duration))
                    }
                    el.style.setProperty('--act-progress', local.toFixed(3))
                } else {
                    const rect = el.getBoundingClientRect()
                    const scrollable = el.offsetHeight - window.innerHeight
                    const progress =
                        scrollable > 0 ? Math.min(1, Math.max(0, -rect.top / scrollable)) : 0
                    const raw = progress * ACTS.length
                    const actIndex = Math.min(ACTS.length - 1, Math.floor(raw))
                    const local = Math.min(1, Math.max(0, raw - actIndex))

                    if (actIndex !== activeRef.current) {
                        activeRef.current = actIndex
                        setActive(actIndex)
                    }

                    // Carga incremental: el acto activo y, recién cerca del
                    // final de su ventana (> 0.75), el siguiente.
                    requestAct(actIndex)
                    if (local > 0.75) requestAct(actIndex + 1)
                    el.style.setProperty('--act-progress', local.toFixed(3))

                    if (!videoFailed) {
                        const video = videoRefs.current[actIndex]
                        if (video && video.readyState >= 1 && !video.seeking) {
                            const target = local * ACTS[actIndex].duration
                            const current = Number.isFinite(video.currentTime)
                                ? video.currentTime
                                : 0
                            const lastRequested = lastRequestedRef.current[actIndex]
                            // Evita reescribir currentTime cada frame: mientras el
                            // browser hace seek, el próximo tick espera a `seeked`.
                            if (
                                Math.abs(current - target) > 1 / 48 &&
                                Math.abs(lastRequested - target) > 1 / 48
                            ) {
                                try {
                                    video.currentTime = target
                                    lastRequestedRef.current[actIndex] = target
                                } catch {
                                    setVideoFailed(true)
                                }
                            }
                        }
                    }
                }
            }

            raf = requestAnimationFrame(tick)
        }

        raf = requestAnimationFrame(tick)
        return () => {
            alive = false
            cancelAnimationFrame(raf)
        }
    }, [inView, near, videoFailed, requestAct])

    return (
        <section
            ref={sectionRef}
            id="inicio"
            className="auto-story auto-story--scrub"
            aria-label="Historia de una compra automatizada"
        >
            <span id="historia" className="auto-anchor" aria-hidden="true" />
            <div className="auto-story__sticky">
                <div className="auto-story__media" aria-hidden="true">
                    {ACTS.map((act, index) => (
                        <img
                            key={`poster-${act.id}`}
                            data-act={act.id}
                            className={`auto-story__poster${index === active ? ' is-active' : ''}`}
                            src={act.poster}
                            alt=""
                        />
                    ))}
                    {!videoFailed &&
                        ACTS.map((act, index) => (
                            <video
                                key={act.id}
                                data-act={act.id}
                                ref={(el) => {
                                    videoRefs.current[index] = el
                                }}
                                className={`auto-story__video${
                                    index === active ? ' is-active' : ''
                                }${ready[index] ? ' is-ready' : ''}`}
                                muted
                                playsInline
                                preload="metadata"
                                poster={act.poster}
                                src={near && requested[index] ? act.video : undefined}
                                aria-hidden="true"
                                tabIndex={-1}
                                onError={() => {
                                    setVideoFailed(true)
                                    if (playStateRef.current !== 'idle') leavePlayback(false)
                                }}
                                onLoadedMetadata={(event) => event.currentTarget.pause()}
                                onLoadedData={() =>
                                    setReady((prev) => {
                                        if (prev[index]) return prev
                                        const next = [...prev]
                                        next[index] = true
                                        return next
                                    })
                                }
                                onEnded={() => handleVideoEnded(index)}
                            />
                        ))}
                </div>

                <div className="auto-story__scrim" aria-hidden="true" />

                <div className="auto-story__overlay">
                    <div className="auto-story__steps">
                        {ACTS.map((act, index) => {
                            const isActive = index === active
                            return (
                                <article
                                    key={act.id}
                                    id={act.id}
                                    className={`auto-story__step${isActive ? ' is-active' : ''}`}
                                    aria-current={isActive ? 'step' : undefined}
                                    aria-hidden={!isActive}
                                    inert={!isActive}
                                    tabIndex={-1}
                                >
                                    {index === 0 ? (
                                        <CoverPanel
                                            canPlay={!videoFailed}
                                            playState={playState}
                                            onStartPlay={startPlayback}
                                            playButtonRef={playButtonRef}
                                        />
                                    ) : (
                                        <ActPanel
                                            act={act}
                                            actIndex={index}
                                            total={ACTS.length}
                                            ctaTabIndex={isActive ? 0 : -1}
                                        />
                                    )}
                                </article>
                            )
                        })}
                    </div>
                </div>
            </div>

            {playState !== 'idle' && (
                <div
                    className="auto-play-controls"
                    role="group"
                    aria-label="Controles de reproducción"
                >
                    <button
                        ref={pauseButtonRef}
                        type="button"
                        className="auto-btn auto-btn--secondary auto-play-toggle"
                        onClick={togglePlayPause}
                        aria-pressed={playState === 'playing'}
                        aria-label={
                            playState === 'playing' ? 'Pausar historia' : 'Reanudar historia'
                        }
                    >
                        {playState === 'playing' ? 'Pausar' : 'Reanudar'}
                    </button>
                    <button
                        type="button"
                        className="auto-btn auto-btn--secondary auto-play-exit"
                        onClick={() => leavePlayback(false)}
                    >
                        Salir
                    </button>
                </div>
            )}
        </section>
    )
}

function StorySection() {
    const scrub = useVideoScrubMode()
    return scrub ? <StoryScrub /> : <StoryStatic />
}

/* ---------- form ---------- */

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
        trackFormSubmit(SERVICE_SLUG)
        setSent(true)
    }

    if (sent) {
        return (
            <div className="auto-form-success" role="status">
                <strong>Listo. Recibimos tu mensaje.</strong>
                <p>Te respondo a la brevedad. Si preferís, seguimos por WhatsApp.</p>
                <a
                    className="auto-btn auto-btn--primary"
                    href={WA}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => trackWhatsApp('automatizacion-form-success', SERVICE_SLUG)}
                >
                    <WhatsAppIcon /> Escribir por WhatsApp
                </a>
            </div>
        )
    }

    return (
        <>
            <form className="auto-form" onSubmit={handleSubmit} noValidate>
                <div className="auto-hp" aria-hidden="true">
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

                <label className="auto-field">
                    <span>Nombre</span>
                    <input
                        name="nombre"
                        required
                        maxLength={120}
                        autoComplete="name"
                        placeholder="¿Cómo te llamás?"
                    />
                </label>

                <label className="auto-field">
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

                <label className="auto-field">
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

                <label className="auto-field">
                    <span>Servicio</span>
                    <select name="servicio" defaultValue={SERVICE_SLUG}>
                        <option value="automatizacion">Automatización · desde $200.000</option>
                        <option value="otra-consulta">Otra cosa (se cotiza)</option>
                    </select>
                </label>

                <label className="auto-field auto-full">
                    <span>Mensaje</span>
                    <textarea
                        name="mensaje"
                        rows={4}
                        required
                        maxLength={5000}
                        placeholder="Qué proceso querés automatizar y qué sistemas usás hoy."
                    />
                </label>

                <div className="auto-check auto-full">
                    <input id="auto-consent" name="consentimiento" type="checkbox" required />
                    <label htmlFor="auto-consent">
                        Acepto la <Link to="/privacidad">política de privacidad</Link> (versión{' '}
                        {PRIVACY_VERSION}) y el tratamiento de mis datos para responder esta
                        consulta.
                    </label>
                </div>

                {error && (
                    <div className="auto-form-error auto-full" role="alert">
                        <p>{error}</p>
                        <a
                            href={WA}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => trackWhatsApp('automatizacion-form-error', SERVICE_SLUG)}
                        >
                            Escribime por WhatsApp
                        </a>
                    </div>
                )}

                <div className="auto-full auto-form-foot">
                    <button
                        className="auto-btn auto-btn--primary"
                        type="submit"
                        disabled={sending}
                        aria-busy={sending}
                    >
                        {sending ? (
                            'Enviando…'
                        ) : (
                            <>
                                Quiero automatizar un proceso <ArrowIcon dir="right" />
                            </>
                        )}
                    </button>
                </div>
            </form>
            <p className="auto-micro">
                Tus datos se guardan para responderte; podés pedir borrarlos.
            </p>
            <p className="auto-form-fallback">
                ¿Preferís el formulario general?{' '}
                <Link to="/contacto?servicio=automatizacion">Ir a contacto</Link>
            </p>
        </>
    )
}

/* ---------- page ---------- */

export default function AutomatizacionPage() {
    usePageTracking()
    useScrollToTop()

    return (
        <div className="pagina-automatizacion">
            <SeoMeta path="/automatizacion" />

            <a className="auto-skip-link" href="#contenido">
                Saltar al contenido
            </a>

            <LandingHeader
                whatsappHref={WA}
                whatsappSource="automatizacion-header"
                serviceSlug={SERVICE_SLUG}
                homeHref="#inicio"
            />

            <main id="contenido" tabIndex={-1}>
                <StorySection />

                <section
                    id="antes-despues"
                    className="auto-section auto-compare"
                    aria-labelledby="auto-compare-title"
                >
                    <div className="auto-wrap">
                        <p className="auto-eyebrow">02 · ANTES / DESPUÉS</p>
                        <h2 id="auto-compare-title" className="auto-h2">
                            La misma compra, dos formas de resolverla.
                        </h2>

                        <div className="auto-compare__grid">
                            <article className="auto-compare__col offset">
                                <h3 className="auto-compare__label">Antes · a mano</h3>
                                <ul className="auto-compare__list">
                                    <li>Copiar el pedido a una planilla.</li>
                                    <li>Entrar al sistema de boletas y tipear de nuevo.</li>
                                    <li>Avisar a bodega por WhatsApp.</li>
                                    <li>Acordarte de descontar el stock.</li>
                                    <li>Reenviar el comprobante.</li>
                                </ul>
                                <p className="auto-compare__quote">
                                    Cinco tareas. Cero ventas nuevas.
                                </p>
                            </article>

                            <article className="auto-compare__col auto-compare__col--after">
                                <h3 className="auto-compare__label">Después · con el flujo</h3>
                                <ul className="auto-compare__list">
                                    <li>La compra entra una vez.</li>
                                    <li>La boleta, el stock y el aviso salen solos.</li>
                                    <li>Vos recibís el resumen.</li>
                                </ul>
                                <p className="auto-compare__quote">
                                    Cinco pasos. Una sola compra que ya estaba hecha.
                                </p>
                                <p className="auto-compare__line">
                                    No es magia: es que tus sistemas se hablan entre sí.
                                </p>
                            </article>
                        </div>
                    </div>
                </section>

                <section
                    id="como-funciona"
                    className="auto-section auto-how"
                    aria-labelledby="auto-how-title"
                >
                    <div className="auto-wrap">
                        <p className="auto-eyebrow">03 · CÓMO FUNCIONA</p>
                        <h2 id="auto-how-title" className="auto-h2">
                            Un flujo simple entre sistemas que ya usás.
                        </h2>

                        <div className="auto-flow">
                            <div className="auto-flow__diagram">
                                <span className="auto-node auto-node--input">
                                    Tienda · Formulario · WhatsApp
                                </span>
                                <span className="auto-flow__arrow" aria-hidden="true">
                                    <span className="auto-flow__arrow-h">→</span>
                                    <span className="auto-flow__arrow-v">↓</span>
                                </span>
                                <span className="auto-node auto-node--hub">
                                    n8n · el que ordena
                                </span>
                                <span className="auto-flow__arrow" aria-hidden="true">
                                    <span className="auto-flow__arrow-h">→</span>
                                    <span className="auto-flow__arrow-v">↓</span>
                                </span>
                                <span className="auto-flow__outputs">
                                    <span className="auto-node">Boleta</span>
                                    <span className="auto-node">Bodega</span>
                                    <span className="auto-node">WhatsApp</span>
                                    <span className="auto-node">CRM</span>
                                </span>
                            </div>
                        </div>

                        <ul className="auto-how__rules">
                            {[
                                'Cada paso queda registrado. Si uno falla, se reintenta y te avisa.',
                                'Sin suscripciones nuevas: usamos lo que ya tenés o software open source.',
                                'No hace falta cambiar tus sistemas: se conectan.',
                            ].map((rule, index) => (
                                <li key={rule} className="auto-rule">
                                    <span className="auto-rule__num" aria-hidden="true">
                                        {String(index + 1).padStart(2, '0')}
                                    </span>
                                    <p>{rule}</p>
                                </li>
                            ))}
                        </ul>
                    </div>
                </section>

                <section
                    id="tiempo"
                    className="auto-section auto-time"
                    aria-labelledby="auto-time-title"
                >
                    <div className="auto-wrap">
                        <p className="auto-eyebrow">04 · LO QUE PODÉS HACER CON ESE TIEMPO</p>
                        <h2 id="auto-time-title" className="auto-h2">
                            Lo que podés hacer con ese tiempo.
                        </h2>

                        <div className="auto-time__grid">
                            {TIME_CARDS.map((card) => (
                                <article key={card.text} className="auto-time__card">
                                    <span className="auto-time__icon" aria-hidden="true">
                                        <CardIcon name={card.icon} />
                                    </span>
                                    <p>{card.text}</p>
                                </article>
                            ))}
                        </div>

                        <p className="auto-time__closing">
                            El sistema hace el copiar-y-pegar.{' '}
                            <span>Vos hacés lo que importa.</span>
                        </p>
                    </div>
                </section>

                <section
                    id="precio"
                    className="auto-section auto-scope"
                    aria-labelledby="auto-scope-title"
                >
                    <div className="auto-wrap">
                        <p className="auto-eyebrow">05 · QUÉ INCLUYE, QUÉ NO Y PRECIO</p>
                        <h2 id="auto-scope-title" className="auto-h2">
                            Alcance claro, precio por escrito.
                        </h2>

                        <div className="auto-scope__grid">
                            <article className="auto-scope__col offset">
                                <h3>Incluye</h3>
                                <ul className="auto-scope__list">
                                    {INCLUDES.map((item) => (
                                        <li key={item}>
                                            <span
                                                className="auto-mark auto-mark--yes"
                                                aria-hidden="true"
                                            >
                                                ✓
                                            </span>
                                            <span>{item}</span>
                                        </li>
                                    ))}
                                </ul>
                            </article>

                            <article className="auto-scope__col offset">
                                <h3>No incluye</h3>
                                <ul className="auto-scope__list">
                                    {EXCLUDES.map((item) => (
                                        <li key={item}>
                                            <span
                                                className="auto-mark auto-mark--no"
                                                aria-hidden="true"
                                            >
                                                ×
                                            </span>
                                            <span>{item}</span>
                                        </li>
                                    ))}
                                </ul>
                            </article>
                        </div>

                        <div className="auto-price">
                            <p className="auto-price__label">Precio</p>
                            <p className="auto-price__line">
                                Desde $200.000 CLP · hasta $400.000 según pasos y sistemas · alcance
                                por escrito.
                            </p>
                        </div>

                        <div className="auto-scope__bottom">
                            <div className="auto-no-do">
                                <p className="auto-no-do__label">Qué no hago</p>
                                <ul>
                                    <li>No vendo IA por vender.</li>
                                    <li>No armo chatbots que después nadie mantiene.</li>
                                    <li>No te cambio los sistemas si no hace falta.</li>
                                </ul>
                            </div>
                            <p className="auto-note">
                                Ejemplo ilustrativo: cada integración depende de los sistemas que ya
                                usás y se define en el diagnóstico.
                            </p>
                        </div>
                    </div>
                </section>

                <section
                    id="contacto"
                    className="auto-section auto-contact"
                    aria-labelledby="auto-contact-title"
                >
                    <div className="auto-wrap">
                        <p className="auto-eyebrow">06 · CIERRE</p>
                        <div className="auto-contact__grid">
                            <div className="auto-contact__form offset">
                                <h2 id="auto-contact-title">
                                    Contame qué proceso querés automatizar.
                                </h2>
                                <p className="auto-contact__sub">
                                    Te respondo a la brevedad. Sin formularios eternos.
                                </p>
                                <LeadForm />
                            </div>

                            <aside className="auto-contact__aside">
                                <h2>¿Todavía con dudas?</h2>
                                <p>
                                    Escribinos directo o mirá cómo trabajamos. Si no es para vos,
                                    mejor saberlo ahora.
                                </p>
                                <nav className="auto-aside__links" aria-label="Otros canales">
                                    <a
                                        className="is-wa"
                                        href={WA}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        onClick={() =>
                                            trackWhatsApp('automatizacion-aside', SERVICE_SLUG)
                                        }
                                    >
                                        <span>
                                            <WhatsAppIcon /> WhatsApp
                                        </span>
                                        <ArrowIcon />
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
                                        <span>Ver cómo trabajamos</span>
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
                                    <Link to="/pagina-web">
                                        <span>Páginas web para pymes</span>
                                        <ArrowIcon dir="right" />
                                    </Link>
                                </nav>
                                <p className="auto-contact__micro">
                                    Sin compromiso. Sin llamadas sorpresa.
                                </p>
                            </aside>
                        </div>
                    </div>
                </section>
            </main>

            <LandingFooter
                whatsappHref={WA}
                whatsappSource="automatizacion-footer"
                serviceSlug={SERVICE_SLUG}
                ctaLabel="Quiero automatizar un proceso"
            />

            <ConsentBanner />
        </div>
    )
}
