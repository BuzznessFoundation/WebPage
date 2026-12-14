import { useEffect, useRef } from 'react'
import {
    bindPointer,
    clamp,
    pointer,
    smoothstep,
    subscribe,
} from '@/components/sections/Hero/runtime'
import { ArrowIcon } from '@/components/landing/LandingIcons'

const PROMPTS = ['agente-web ›', 'agente-medicion ›', 'agente-diseño ›', 'hero ›']
const AGENT_TEXTS = ['escribe el hero', 'conecta analytics', 'cambia de piel']
const PHRASES = [
    'El estilo cambia. El sistema queda.',
    'Tu próxima web no es una plantilla.',
    'Página web para pymes en Chile.',
]

const CHAR_MS = 34
const LINE_PAUSE_MS = 240
const LOOP_HOLD_MS = 1800
const GLITCH_EVERY_MS = 6400
const GLITCH_MS = 360
const GLITCH_PRESETS = 4
const GLITCH_FIRST_MS = 2600
const NEAR_RADIUS = 200

const fullTextsFor = (cycle: number) => [
    AGENT_TEXTS[0],
    AGENT_TEXTS[1],
    AGENT_TEXTS[2],
    PHRASES[cycle % PHRASES.length],
]

function cycleDuration(full: string[]) {
    return full.reduce((sum, text) => sum + text.length * CHAR_MS + LINE_PAUSE_MS, 0) + LOOP_HOLD_MS
}

function revealAt(time: number, full: string[]) {
    let rem = time
    const counts: number[] = []
    let active = 0

    for (let i = 0; i < full.length; i++) {
        const typeTime = full[i].length * CHAR_MS
        const lineTime = typeTime + LINE_PAUSE_MS
        if (rem < typeTime) {
            counts.push(Math.max(0, Math.floor(rem / CHAR_MS)))
            active = i
            return { counts, active }
        }
        counts.push(full[i].length)
        if (rem < lineTime) {
            active = i
            return { counts, active }
        }
        rem -= lineTime
        active = i
    }

    return { counts, active }
}

/**
 * Panel decorativo "agentes escribiendo el hero". Vive detrás del copy
 * (aria-hidden), pausa fuera de viewport / pestaña oculta y queda estático
 * con prefers-reduced-motion. El texto clave del hero vive en el DOM real.
 */
export function HeroAgents() {
    const rootRef = useRef<HTMLDivElement>(null)
    const panelRef = useRef<HTMLDivElement>(null)
    const lineRefs = useRef<Array<HTMLParagraphElement | null>>([])
    const textRefs = useRef<Array<HTMLSpanElement | null>>([])

    useEffect(() => {
        const root = rootRef.current
        const panel = panelRef.current
        if (!root || !panel) return

        const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
        let reduced = mq.matches
        let inView = true
        let pageVisible = !document.hidden

        const apply = (full: string[], counts: number[], active: number) => {
            for (let i = 0; i < full.length; i++) {
                const node = textRefs.current[i]
                if (node) {
                    const next = full[i].slice(0, counts[i] ?? 0)
                    if (node.textContent !== next) node.textContent = next
                }
                lineRefs.current[i]?.classList.toggle('is-cursor', i === active)
            }
        }

        const setStatic = () => {
            const full = fullTextsFor(0)
            apply(
                full,
                full.map((text) => text.length),
                -1,
            )
            root.dataset.glitch = ''
            delete root.dataset.glitch
            root.style.setProperty('--px', '0')
            root.style.setProperty('--py', '0')
            root.style.setProperty('--near', '0')
        }

        bindPointer()

        let cycle = 0
        let cycleTime = 0
        let clock = 0
        let nextGlitch = GLITCH_FIRST_MS
        let glitchUntil = 0
        let preset = 0

        // Se arranca limpio: los prompts quedan y el texto se escribe.
        if (reduced) setStatic()
        else apply(fullTextsFor(cycle), [0, 0, 0, 0], 0)

        const motion = { x: 0, y: 0, near: 0 }
        const written = { x: NaN, y: NaN, near: NaN }

        let panelRect = panel.getBoundingClientRect()
        const measure = () => {
            panelRect = panel.getBoundingClientRect()
        }
        const resizeObserver = new ResizeObserver(measure)
        resizeObserver.observe(panel)
        window.addEventListener('scroll', measure, { passive: true })

        const intersectionObserver = new IntersectionObserver(([entry]) => {
            inView = entry.isIntersecting
        })
        intersectionObserver.observe(root)

        const onVisibility = () => {
            pageVisible = !document.hidden
        }
        document.addEventListener('visibilitychange', onVisibility)

        const onReducedChange = () => {
            reduced = mq.matches
            if (reduced) {
                setStatic()
            } else {
                cycle = 0
                cycleTime = 0
                clock = 0
                nextGlitch = GLITCH_FIRST_MS
                glitchUntil = 0
                preset = 0
                apply(fullTextsFor(cycle), [0, 0, 0, 0], 0)
            }
        }
        mq.addEventListener('change', onReducedChange)

        const unsubscribe = subscribe((now, dt) => {
            if (reduced || !inView || !pageVisible) return

            // Typewriter loop
            cycleTime += dt
            let full = fullTextsFor(cycle)
            let duration = cycleDuration(full)
            while (cycleTime >= duration) {
                cycleTime -= duration
                cycle += 1
                full = fullTextsFor(cycle)
                duration = cycleDuration(full)
            }
            const { counts, active } = revealAt(cycleTime, full)
            apply(full, counts, active)

            // Glitch ocasional (pausado cuando el hero no está visible)
            clock += dt
            if (clock >= nextGlitch) {
                root.dataset.glitch = String(preset % GLITCH_PRESETS)
                preset += 1
                glitchUntil = clock + GLITCH_MS
                nextGlitch = clock + GLITCH_EVERY_MS
            } else if (root.dataset.glitch && clock >= glitchUntil) {
                delete root.dataset.glitch
            }

            // Reacción sutil al puntero (con deriva ambiental cuando no hay mouse)
            const k = 1 - Math.exp(-dt / 180)
            const halfW = Math.max(1, panelRect.width / 2)
            const halfH = Math.max(1, panelRect.height / 2)
            const dx = pointer.x - (panelRect.left + halfW)
            const dy = pointer.y - (panelRect.top + halfH)

            let targetX: number
            let targetY: number
            if (pointer.active) {
                targetX = clamp(dx / halfW, -1, 1) * 0.55
                targetY = clamp(dy / halfH, -1, 1) * 0.55
            } else {
                const t = now * 0.001
                targetX = Math.sin(t * 0.27) * 0.16
                targetY = Math.sin(t * 0.19 + 0.9) * 0.12
            }

            const outsideX = Math.max(Math.abs(dx) - halfW, 0)
            const outsideY = Math.max(Math.abs(dy) - halfH, 0)
            const distance = Math.hypot(outsideX, outsideY)
            const targetNear = pointer.active ? smoothstep(1 - distance / NEAR_RADIUS) : 0

            motion.x += (targetX - motion.x) * k
            motion.y += (targetY - motion.y) * k
            motion.near += (targetNear - motion.near) * k

            if (
                Math.abs(motion.x - written.x) > 0.001 ||
                Math.abs(motion.y - written.y) > 0.001 ||
                Math.abs(motion.near - written.near) > 0.002
            ) {
                written.x = motion.x
                written.y = motion.y
                written.near = motion.near
                root.style.setProperty('--px', motion.x.toFixed(4))
                root.style.setProperty('--py', motion.y.toFixed(4))
                root.style.setProperty('--near', motion.near.toFixed(4))
            }
        })

        return () => {
            unsubscribe()
            resizeObserver.disconnect()
            intersectionObserver.disconnect()
            window.removeEventListener('scroll', measure)
            document.removeEventListener('visibilitychange', onVisibility)
            mq.removeEventListener('change', onReducedChange)
        }
    }, [])

    const initialFull = fullTextsFor(0)

    return (
        <div ref={rootRef} className="pw-agents" aria-hidden="true">
            <div ref={panelRef} className="pw-agents__panel">
                <div className="pw-agents__head">
                    <span className="pw-agents__title">Mesa de agentes</span>
                    <span className="pw-agents__status">
                        <i /> 3 en línea
                    </span>
                </div>
                <div className="pw-agents__body">
                    {PROMPTS.map((prompt, i) => (
                        <p
                            key={prompt}
                            ref={(node) => {
                                lineRefs.current[i] = node
                            }}
                            className="pw-agents__line"
                        >
                            <span className="pw-agents__prompt">{prompt}</span>
                            <span
                                ref={(node) => {
                                    textRefs.current[i] = node
                                }}
                                className="pw-agents__text"
                            >
                                {initialFull[i]}
                            </span>
                        </p>
                    ))}
                </div>
                <div className="pw-agents__foot">
                    <span>BUZZNESS · WEB $200.000</span>
                    <span className="pw-agents__foot-arrow">
                        <ArrowIcon dir="up-right" size={12} />
                    </span>
                </div>
            </div>
            <span className="pw-agents__ghost" />
            <span className="pw-agents__scan" />
            <span className="pw-agents__frag pw-agents__frag--a" />
            <span className="pw-agents__frag pw-agents__frag--b" />
        </div>
    )
}
