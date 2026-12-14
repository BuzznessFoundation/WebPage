import { trackWhatsApp } from '@/lib/analytics'
import { WhatsAppIcon } from './LandingIcons'
import './landing-chrome.css'

interface LandingHeaderProps {
    whatsappHref: string
    whatsappSource: string
    serviceSlug?: string
    onWhatsAppClick?: () => void
    homeHref?: string
}

/**
 * Navbar compartido de landings: lockup Buzzness centrado + CTA WhatsApp.
 * Sin links de navegación ni contador. Usa las variables --hdr-* / --cta-*
 * de la piel activa cuando existe; sin piel cae a los colores Buzzness.
 */
export function LandingHeader({
    whatsappHref,
    whatsappSource,
    serviceSlug,
    onWhatsAppClick,
    homeHref = '#inicio',
}: LandingHeaderProps) {
    const handleClick = () => {
        trackWhatsApp(whatsappSource, serviceSlug)
        onWhatsAppClick?.()
    }

    return (
        <header className="lnd-header">
            <nav className="lnd-header__nav" aria-label="Principal">
                <a
                    className="lnd-header__logo"
                    href={homeHref}
                    aria-label="Buzzness, volver al inicio"
                >
                    <img
                        className="lnd-header__logo-icon lnd-header__logo-icon--light"
                        src="/icons/logo-black.svg"
                        alt=""
                        width={40}
                        height={40}
                    />
                    <img
                        className="lnd-header__logo-icon lnd-header__logo-icon--dark"
                        src="/icons/logo-amber.svg"
                        alt=""
                        width={40}
                        height={40}
                    />
                    <span className="lnd-header__wordmark">Buzzness</span>
                </a>
                <a
                    className="lnd-header__cta"
                    href={whatsappHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="WhatsApp"
                    onClick={handleClick}
                >
                    <WhatsAppIcon />
                    <span className="lnd-header__cta-label">WhatsApp</span>
                </a>
            </nav>
        </header>
    )
}
