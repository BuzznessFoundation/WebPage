import { useEffect, useRef } from 'react'
import { Button } from '@/components/ui/Button'
import { GridField } from '@/components/sections/Hero/GridField'
import { makeGrain } from '@/components/sections/Hero/textures'
import { ArrowIcon, WhatsAppIcon } from '@/components/landing/LandingIcons'
import { trackWhatsApp } from '@/lib/analytics'
import { HeroAgents } from './HeroAgents'
import '@/components/sections/Hero/hero.css'
import './hero-buzz.css'

interface HeroSectionProps {
    whatsappHref: string
    active: boolean
}

/** Capítulo 0 de /pagina-web: hero Buzzness con collage, agentes y precio. */
export function HeroSection({ whatsappHref, active }: HeroSectionProps) {
    const rootRef = useRef<HTMLElement>(null)

    // Texturas de impresión generadas una vez y scopeadas al hero.
    useEffect(() => {
        const root = rootRef.current
        if (!root) return
        root.style.setProperty('--grain-dark', `url(${makeGrain('dark')})`)
        root.style.setProperty('--grain-light', `url(${makeGrain('light', 140, 29)})`)
    }, [])

    return (
        <section
            ref={rootRef}
            id="inicio"
            data-chapter="0"
            className={`chapter s-buzz pw-hero${active ? ' is-active' : ''}`}
            aria-labelledby="pw-hero-title"
        >
            <div className="pw-hero__bg" aria-hidden="true">
                <GridField />
            </div>

            <div className="chapter-inner pw-hero__inner">
                <div className="pw-hero__copy">
                    <p className="bz-eyebrow">PÁGINA WEB · PYME CHILENA</p>
                    <h1 id="pw-hero-title" className="pw-hero__title">
                        Página web en Chile para pymes: tu próxima web{' '}
                        <mark>no es una plantilla.</mark>
                    </h1>
                    <p className="pw-hero__lead">
                        Si buscás una página web en Chile con precio claro: landing o sitio corto de
                        hasta 5 secciones. La construimos en 2 jornadas + 1 reunión. Con medición,
                        WhatsApp y el código en tus manos.
                    </p>
                    <div className="pw-hero__actions">
                        <Button
                            href={whatsappHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            variant="primary"
                            className="pw-hero__btn gap-2"
                            onClick={() => trackWhatsApp('pagina-web-hero')}
                        >
                            <WhatsAppIcon /> Quiero mi web
                        </Button>
                        <Button href="#contacto" variant="crema" className="pw-hero__btn gap-2">
                            Dejar mis datos <ArrowIcon dir="down" />
                        </Button>
                    </div>
                </div>

                <div className="pw-hero__stage">
                    <div className="pw-hero__collage" aria-hidden="true">
                        <span className="pw-block pw-block--black pw-block--tall" />
                        <span className="pw-block pw-block--amber pw-block--tower" />
                        <span className="pw-block pw-block--amber pw-block--band" />
                        <span className="pw-block pw-block--grid" />
                        <span className="pw-block pw-block--hatch" />
                        <span className="pw-block pw-block--dots" />
                        <span className="pw-block pw-block--halftone" />
                        <span className="pw-block pw-block--amber pw-block--marker" />
                    </div>

                    <HeroAgents />

                    <p className="price-tag offset pw-hero__price">
                        <strong>$200.000</strong>
                        <span>CLP · precio cerrado</span>
                    </p>
                </div>

                <a className="scroll-cue pw-hero__cue" href="#capitulo-01">
                    Seguí scrolleando. La página va a cambiar de piel.
                    <span aria-hidden="true">
                        <ArrowIcon dir="down" />
                    </span>
                </a>
            </div>
        </section>
    )
}
