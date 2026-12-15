import { Link } from 'react-router-dom'
import { Container } from '@/components/layout/Container'
import { Button } from '@/components/ui/Button'
import { SectionLabel } from '@/components/ui/SectionLabel'
import {
    implementationServices,
    primaryServices,
    specialistServices,
    whatsappHref,
} from '@/data/serviceCatalog'
import type { CatalogService } from '@/data/serviceCatalog'
import { cn } from '@/lib/utils'
import { trackWhatsApp } from '@/lib/analytics'

function Arrow({ className }: { className?: string }) {
    return (
        <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            className={cn('h-4 w-4 shrink-0', className)}
        >
            <path d="M5 12h14M13 6l6 6-6 6" />
        </svg>
    )
}

interface LineCard {
    name: string
    price: string
    summary: string
    href: string
    tag: string
}

const PRIMARY_LINES: LineCard[] = [
    {
        name: 'Página web',
        price: 'desde $200.000',
        summary: 'Landing o sitio corto con medición, WhatsApp y el código en tus manos.',
        href: '/pagina-web',
        tag: 'WEB',
    },
    {
        name: 'Automatización',
        price: 'desde $200.000 a $400.000',
        summary: 'Flujos entre tienda, boleta, bodega y WhatsApp, con alcance por escrito.',
        href: '/automatizacion',
        tag: 'PROCESOS',
    },
    {
        name: 'Continuidad de infraestructura',
        price: 'desde $250.000 + $80.000/mes',
        summary:
            'Continuidad de infraestructura · $80.000/mes: backups probados, monitoreo y accesos documentados.',
        href: '/infraestructura',
        tag: 'INFRAESTRUCTURA',
    },
]

const SECONDARY_LINES: LineCard[] = [
    {
        name: 'CRM Chatwoot',
        price: 'desde $250.000',
        summary: 'WhatsApp, chat web e Instagram en una bandeja, instalado en tu servidor.',
        href: '/crm-chatwoot',
        tag: 'CRM',
    },
    {
        name: 'IA acotada',
        price: 'desde $350.000',
        summary: 'Diagnóstico y un caso de uso concreto con tus datos, medido y documentado.',
        href: '/ia-para-pymes',
        tag: 'IA',
    },
]

function PrimaryLineCard({ line, dark }: { line: LineCard; dark?: boolean }) {
    return (
        <div className="relative h-full min-w-0">
            <span
                aria-hidden="true"
                className="absolute top-bz-shadow left-bz-shadow h-full w-full rounded-bz bg-bz-negro"
            />
            <Link
                to={line.href}
                className={cn(
                    'group relative z-[1] flex h-full flex-col justify-between rounded-bz border-bz p-bz-md transition-transform',
                    'hover:-translate-y-[2px] hover:scale-[1.01] motion-reduce:transition-none motion-reduce:hover:translate-y-0 motion-reduce:hover:scale-100',
                    dark
                        ? 'border-bz-beige bg-bz-negro text-bz-beige'
                        : 'border-bz-negro bg-bz-crema text-bz-negro',
                )}
            >
                <div>
                    <div
                        className={cn(
                            'flex items-center justify-between gap-bz-xs border-b pb-bz-xs font-mono text-bz-meta uppercase',
                            dark ? 'border-bz-beige/30' : 'border-bz-negro/20',
                        )}
                    >
                        <span>{line.tag}</span>
                        <span>LÍNEA</span>
                    </div>
                    <h2 className="mt-bz-sm font-display text-bz-lg uppercase leading-tight">
                        {line.name}
                    </h2>
                    <p
                        className={cn(
                            'mt-bz-xs max-w-[420px] font-body text-bz-sm',
                            dark ? 'text-bz-beige' : 'text-bz-grafito',
                        )}
                    >
                        {line.summary}
                    </p>
                </div>
                <div
                    className={cn(
                        'mt-bz-md flex flex-wrap items-center justify-between gap-bz-xs border-t pt-bz-xs',
                        dark ? 'border-bz-beige/30' : 'border-bz-negro/20',
                    )}
                >
                    <span className="font-mono text-bz-xs">{line.price}</span>
                    <span className="flex items-center gap-bz-xs font-mono text-bz-meta uppercase">
                        Ver línea
                        <Arrow className="transition-transform group-hover:translate-x-1 motion-reduce:transition-none motion-reduce:group-hover:translate-x-0" />
                    </span>
                </div>
            </Link>
        </div>
    )
}

function SecondaryLineCard({ line }: { line: LineCard }) {
    return (
        <div className="relative h-full min-w-0">
            <span
                aria-hidden="true"
                className="absolute top-bz-shadow left-bz-shadow h-full w-full rounded-bz bg-bz-negro"
            />
            <Link
                to={line.href}
                className="group relative z-[1] flex h-full flex-col justify-between rounded-bz border-bz border-bz-negro bg-bz-beige p-bz-md transition-transform hover:-translate-y-[2px] motion-reduce:transition-none motion-reduce:hover:translate-y-0"
            >
                <div>
                    <div className="flex items-center justify-between gap-bz-xs border-b border-bz-negro/20 pb-bz-xs font-mono text-bz-meta uppercase">
                        <span>{line.tag}</span>
                        <span>{line.price}</span>
                    </div>
                    <h3 className="mt-bz-sm font-display text-bz-md uppercase leading-tight">
                        {line.name}
                    </h3>
                    <p className="mt-bz-xs font-body text-bz-sm text-bz-grafito">{line.summary}</p>
                </div>
                <span className="mt-bz-sm flex items-center gap-bz-xs border-t border-bz-negro/20 pt-bz-xs font-mono text-bz-meta uppercase">
                    Ver línea
                    <Arrow className="transition-transform group-hover:translate-x-1 motion-reduce:transition-none motion-reduce:group-hover:translate-x-0" />
                </span>
            </Link>
        </div>
    )
}

interface SkuGroup {
    label: string
    items: Array<Pick<CatalogService, 'slug' | 'title'>>
}

// Fuera del hub: Ads y auditorías siguen en el catálogo para /contacto,
// pero no se listan acá.
const HIDDEN_HUB_SLUGS = new Set(['meta-ads', 'google-ads'])

const SKU_GROUPS: SkuGroup[] = [
    {
        label: 'Web y apps',
        items: primaryServices.filter((item) => !HIDDEN_HUB_SLUGS.has(item.slug)),
    },
    { label: 'Implementación y sistemas', items: implementationServices },
    { label: 'Infraestructura y software propio', items: specialistServices },
]

const HUB_STEPS = [
    {
        title: 'Diagnóstico',
        description: 'Una conversación corta para entender la operación y el problema real.',
    },
    {
        title: 'Alcance por escrito',
        description: 'Qué entra, qué no, precio cerrado y plazo antes de empezar.',
    },
    {
        title: 'Entrega y handover',
        description:
            'Lo construido queda operativo, documentado y con el código y los datos tuyos.',
    },
]

export function ServicesBento() {
    const whatsapp = whatsappHref(
        'Hola, vengo de /servicios. Quiero cotizar una implementación puntual.',
    )

    return (
        <>
            <section className="pb-bz-md pt-bz-2xl" aria-labelledby="servicios-title">
                <Container size="wide">
                    <SectionLabel>Servicios — Chile</SectionLabel>

                    <h1
                        id="servicios-title"
                        className="max-w-[900px] font-display text-[36px] uppercase leading-[1.1] tracking-[-1px] sm:text-bz-xl md:text-[52px]"
                    >
                        Automatización, web y continuidad para pymes en Chile
                    </h1>

                    <p className="mt-bz-sm max-w-[720px] font-body text-bz-sm text-bz-grafito">
                        Buzzness construye y opera página web, automatización, CRM, IA acotada e
                        infraestructura para pymes chilenas. Trabajamos con precio cerrado, alcance
                        por escrito y el código y los datos siempre del cliente.
                    </p>

                    <div className="mt-bz-md grid gap-bz-section-gap">
                        <div>
                            <h2 className="sr-only">Líneas operadas</h2>
                            <div className="grid grid-cols-1 gap-bz-cards-gap md:grid-cols-2 lg:grid-cols-3">
                                {PRIMARY_LINES.map((line, index) => (
                                    <PrimaryLineCard
                                        key={line.href}
                                        line={line}
                                        dark={index === 0}
                                    />
                                ))}
                            </div>
                        </div>

                        <div>
                            <h2 className="sr-only">Líneas complementarias</h2>
                            <div className="grid grid-cols-1 gap-bz-cards-gap md:grid-cols-2">
                                {SECONDARY_LINES.map((line) => (
                                    <SecondaryLineCard key={line.href} line={line} />
                                ))}
                            </div>
                        </div>
                    </div>
                </Container>
            </section>

            <section
                className="border-y border-bz-negro/15 bg-bz-crema py-bz-2xl"
                aria-labelledby="otras-title"
            >
                <Container size="wide">
                    <SectionLabel>Catálogo</SectionLabel>
                    <div className="grid grid-cols-1 items-end gap-bz-sm lg:grid-cols-12">
                        <div className="lg:col-span-8">
                            <h2
                                id="otras-title"
                                className="max-w-[760px] font-display text-bz-xl uppercase leading-[1.02] tracking-[-1px]"
                            >
                                Otras implementaciones, a cotizar.
                            </h2>
                        </div>
                        <p className="max-w-[420px] font-body text-bz-sm text-bz-grafito lg:col-span-4">
                            Implementaciones puntuales sin precio de lista. El alcance y el valor se
                            cierran por escrito después del diagnóstico.
                        </p>
                    </div>

                    <div className="mt-bz-md grid grid-cols-1 gap-bz-md md:grid-cols-2">
                        {SKU_GROUPS.map((group) => (
                            <div
                                key={group.label}
                                className="min-w-0 rounded-bz border-bz border-bz-negro/20 bg-bz-beige p-bz-md"
                            >
                                <h3 className="font-mono text-bz-meta uppercase tracking-[2px] text-bz-negro">
                                    {group.label}
                                </h3>
                                <ul className="mt-bz-sm space-y-[6px]">
                                    {group.items.map((item) => (
                                        <li
                                            key={item.slug}
                                            className="font-body text-bz-sm text-bz-grafito"
                                        >
                                            <span
                                                aria-hidden="true"
                                                className="mr-bz-xs text-bz-negro"
                                            >
                                                ▸
                                            </span>
                                            {item.title}
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        ))}
                    </div>

                    <div className="mt-bz-md">
                        <Button
                            href={whatsapp}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => trackWhatsApp('servicios-catalogo')}
                        >
                            Cotizar por WhatsApp
                        </Button>
                    </div>
                </Container>
            </section>

            <section className="py-bz-2xl" aria-labelledby="proceso-title">
                <Container size="wide">
                    <SectionLabel>Cómo trabajamos</SectionLabel>
                    <h2
                        id="proceso-title"
                        className="max-w-[760px] font-display text-bz-xl uppercase leading-[1.02] tracking-[-1px]"
                    >
                        Diagnóstico, alcance por escrito y handover.
                    </h2>

                    <div className="mt-bz-lg grid grid-cols-1 gap-bz-cards-gap md:grid-cols-3">
                        {HUB_STEPS.map((step, index) => (
                            <div key={step.title} className="relative h-full min-w-0">
                                <span
                                    aria-hidden="true"
                                    className="absolute top-bz-shadow left-bz-shadow h-full w-full rounded-bz bg-bz-negro"
                                />
                                <div className="relative z-[1] h-full rounded-bz border-bz border-bz-negro bg-bz-crema p-bz-md">
                                    <span className="font-mono text-bz-md text-bz-negro">
                                        {String(index + 1).padStart(2, '0')}
                                    </span>
                                    <h3 className="mt-bz-sm font-body text-bz-md font-bold text-bz-negro">
                                        {step.title}
                                    </h3>
                                    <p className="mt-bz-xs font-body text-bz-sm text-bz-grafito">
                                        {step.description}
                                    </p>
                                </div>
                            </div>
                        ))}
                    </div>
                </Container>
            </section>

            <section className="border-t border-bz-negro/15 bg-bz-crema py-bz-2xl">
                <Container size="narrow">
                    <div className="text-center">
                        <h2 className="font-display text-bz-xl uppercase leading-[1.02] tracking-[-1px]">
                            Contame qué necesitás.
                        </h2>
                        <p className="mx-auto mt-bz-sm max-w-[520px] font-body text-bz-sm text-bz-grafito">
                            Respondo directo con un diagnóstico concreto y una propuesta de alcance
                            por escrito.
                        </p>
                        <div className="mt-bz-md flex flex-wrap justify-center gap-bz-sm">
                            <Button
                                href={whatsapp}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={() => trackWhatsApp('servicios-cierre')}
                            >
                                Contame qué necesitás
                            </Button>
                            <Button variant="ghost" href="/contacto">
                                Ir a contacto
                            </Button>
                        </div>
                    </div>
                </Container>
            </section>
        </>
    )
}
