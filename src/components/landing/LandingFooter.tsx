import { Link } from 'react-router-dom'
import { trackWhatsApp } from '@/lib/analytics'
import { ArrowIcon, WhatsAppIcon } from './LandingIcons'
import './landing-chrome.css'

const YEAR = new Date().getFullYear()

interface LandingFooterProps {
    whatsappHref: string
    whatsappSource: string
    serviceSlug?: string
    onWhatsAppClick?: () => void
    ctaLabel?: string
}

const LEGAL_LINKS = [
    { label: 'Privacidad', to: '/privacidad' },
    { label: 'Términos', to: '/terminos' },
    { label: 'Contacto', to: '/contacto' },
]

const SOCIAL_LINKS = [
    { label: 'Instagram', url: 'https://www.instagram.com/buzzness.cl/' },
    { label: 'LinkedIn', url: 'https://www.linkedin.com/in/crisalva1414/' },
    { label: 'GitHub', url: 'https://github.com/CrisAlva1414' },
]

/**
 * Footer compartido de landings: un único CTA grande a WhatsApp y una fila
 * compacta de enlaces. Funciona sin el wrapper de pieles con tokens Buzzness.
 */
export function LandingFooter({
    whatsappHref,
    whatsappSource,
    serviceSlug,
    onWhatsAppClick,
    ctaLabel = 'Quiero mi web',
}: LandingFooterProps) {
    const handleClick = () => {
        trackWhatsApp(whatsappSource, serviceSlug)
        onWhatsAppClick?.()
    }

    return (
        <footer className="lnd-footer">
            <a
                className="lnd-footer__cta"
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                onClick={handleClick}
            >
                <span className="lnd-footer__cta-label">
                    <WhatsAppIcon /> Escribinos por WhatsApp
                </span>
                <span className="lnd-footer__cta-main">
                    {ctaLabel}
                    <span className="lnd-footer__cta-arrow" aria-hidden="true">
                        <ArrowIcon size={152} />
                    </span>
                </span>
            </a>
            <div className="lnd-footer__meta">
                <span>© {YEAR} Buzzness · Chile</span>
                <span className="lnd-footer__mark" aria-hidden="true">
                    ◆
                </span>
                {LEGAL_LINKS.map((link) => (
                    <Link key={link.label} to={link.to}>
                        {link.label}
                    </Link>
                ))}
                {SOCIAL_LINKS.map((link) => (
                    <a key={link.label} href={link.url} target="_blank" rel="noopener noreferrer">
                        {link.label}
                    </a>
                ))}
            </div>
        </footer>
    )
}
