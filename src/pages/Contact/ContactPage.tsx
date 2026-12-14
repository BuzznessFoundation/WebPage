import { type FormEvent, useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Container } from '@/components/layout/Container'
import { SectionLabel } from '@/components/ui/SectionLabel'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { SeoMeta } from '@/components/ui/SeoMeta'
import { trackFormSubmit, trackViewService, trackWhatsApp } from '@/lib/analytics'
import { submitLead } from '@/lib/leads'
import { PRIVACY_VERSION } from '@/lib/privacy'
import { getUtms } from '@/lib/utm'
import { allContactServices, getServiceTier, whatsappHref } from '@/data/serviceCatalog'
import { cn } from '@/lib/utils'

function readField(form: HTMLFormElement, name: string): string {
    const field = form.elements.namedItem(name)
    if (field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) {
        return field.value.trim()
    }
    return ''
}

function FormField({
    label,
    name,
    type = 'text',
    placeholder,
    isTextarea = false,
    required = true,
    error,
    defaultValue,
}: {
    label: string
    name: string
    type?: string
    placeholder: string
    isTextarea?: boolean
    required?: boolean
    error?: string
    defaultValue?: string
}) {
    const baseClasses = cn(
        'w-full font-body text-bz-sm text-bz-negro bg-bz-crema',
        'border-bz rounded-bz px-bz-md py-[14px]',
        'placeholder:text-bz-muted/60 focus:outline-none focus:border-bz-ambar transition-colors',
        error ? 'border-red-500' : 'border-bz-negro',
    )

    return (
        <div>
            <div className="flex items-center gap-[10px] mb-[8px]">
                <span className="block w-[2px] h-[14px] shrink-0 bg-bz-negro" />
                <label className="font-body text-bz-label text-bz-negro font-bold uppercase tracking-[3px]">
                    {label}
                </label>
            </div>
            <div className="relative">
                <div className="absolute top-bz-shadow left-bz-shadow w-full h-full bg-bz-negro rounded-bz" />
                {isTextarea ? (
                    <textarea
                        name={name}
                        required={required}
                        rows={4}
                        placeholder={placeholder}
                        defaultValue={defaultValue}
                        className={cn(baseClasses, 'relative resize-none')}
                    />
                ) : (
                    <input
                        name={name}
                        type={type}
                        required={required}
                        placeholder={placeholder}
                        className={cn(baseClasses, 'relative')}
                    />
                )}
            </div>
        </div>
    )
}

export default function ContactPage() {
    const [sent, setSent] = useState(false)
    const [sending, setSending] = useState(false)
    const [error, setError] = useState('')
    const [searchParams] = useSearchParams()
    const submittingRef = useRef(false)
    const startedAtRef = useRef(0)
    // Se fija en el primer intento y se reusa en reintentos: `submitLead`
    // deriva la idempotencia del payload, que debe ser estable.
    const consentAtRef = useRef<string | null>(null)

    // El inicio del formulario se marca al montar, en efecto: leer el reloj
    // durante el render sería impuro y el lint de React lo rechaza.
    useEffect(() => {
        if (!startedAtRef.current) startedAtRef.current = Date.now()
    }, [])

    const requestedSlug = searchParams.get('servicio')
    const service = requestedSlug
        ? allContactServices.find((item) => item.slug === requestedSlug)
        : undefined

    const serviceSlug = service?.slug
    const serviceTitle = service?.title

    // Vista del servicio cuando se llega por `?servicio=` (p. ej. desde una
    // tarjeta de /servicios). `once` evita el doble evento del clic + montaje.
    useEffect(() => {
        if (!serviceSlug || !serviceTitle) return
        trackViewService(serviceSlug, serviceTitle, getServiceTier(serviceSlug), { once: true })
    }, [serviceSlug, serviceTitle])

    const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault()
        if (submittingRef.current) return
        setError('')

        const form = e.currentTarget
        const nombre = readField(form, 'nombre')
        const correo = readField(form, 'correo')
        const whatsapp = readField(form, 'whatsapp')
        const mensaje = readField(form, 'mensaje')
        const website = readField(form, 'website')
        const consentimiento =
            (form.elements.namedItem('consentimiento') as HTMLInputElement | null)?.checked === true

        const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)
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
            servicio: service?.slug,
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

        trackFormSubmit(service?.slug)
        setSent(true)
    }

    return (
        <>
            <SeoMeta path="/contacto" />
            <section className="pt-bz-2xl pb-bz-md">
                <Container size="narrow">
                    <SectionLabel>Contacto</SectionLabel>
                    <h1 className="font-display uppercase text-bz-negro leading-[0.95] text-[12vw] sm:text-bz-hero tracking-[-2px] mb-bz-md">
                        Escríbeme.
                    </h1>
                    <p className="font-body text-bz-lead text-bz-grafito max-w-[480px]">
                        Cuéntame qué proceso te está quitando tiempo, o qué sistema necesitas que
                        exista. Respondo directo, sin formularios de relleno.
                    </p>
                </Container>
            </section>

            <section className="pb-bz-2xl">
                <Container size="narrow">
                    {sent ? (
                        <Card variant="ambar">
                            <i
                                aria-hidden="true"
                                className="fa-solid fa-paper-plane text-3xl text-bz-negro block mb-bz-xs"
                            />
                            <p className="font-body text-bz-md font-bold text-bz-negro">
                                Mensaje enviado.
                            </p>
                            <p className="font-body text-bz-sm text-bz-negro/70 mt-[6px]">
                                Lo recibí. Te respondo dentro de 24 horas hábiles. Si prefieres algo
                                más directo,{' '}
                                <a
                                    href={whatsappHref(
                                        'Hola, te escribí por el formulario de buzzness.cl.',
                                    )}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    onClick={() => trackWhatsApp('contacto')}
                                    className="text-bz-negro font-bold underline hover:text-bz-negro/70 transition-colors"
                                >
                                    escríbeme por WhatsApp
                                </a>
                                .
                            </p>
                        </Card>
                    ) : (
                        <>
                            {service && (
                                <div className="mb-bz-md inline-flex flex-wrap items-center gap-bz-xs rounded-bz border-bz border-bz-negro bg-bz-ambar px-bz-sm py-bz-xs">
                                    <span className="font-mono text-bz-meta uppercase tracking-[2px] text-bz-negro">
                                        Consulta sobre:
                                    </span>{' '}
                                    <span className="font-body text-bz-sm font-bold text-bz-negro">
                                        {service.title}
                                    </span>
                                </div>
                            )}
                            <div className="relative max-w-[480px] mb-bz-md">
                                <div className="absolute top-bz-shadow left-bz-shadow w-full h-full bg-bz-negro rounded-bz" />
                                <div className="relative bg-bz-crema border-bz border-bz-negro rounded-bz px-bz-md py-bz-md">
                                    <p className="font-mono text-bz-meta uppercase tracking-[2px] text-bz-muted mb-[6px]">
                                        Vía rápida
                                    </p>
                                    <p className="font-body text-bz-md font-bold text-bz-negro">
                                        Escríbeme por WhatsApp y te respondo hoy.
                                    </p>
                                    <p className="font-body text-bz-xs text-bz-grafito mt-[6px] mb-bz-sm">
                                        Sin formularios: cuéntame en un mensaje o audio qué
                                        necesitás.
                                    </p>
                                    <Button
                                        href={whatsappHref(
                                            'Hola, vi buzzness.cl y quiero contarte qué necesito.',
                                        )}
                                        variant="primary"
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        onClick={() => trackWhatsApp('contacto')}
                                    >
                                        <i
                                            aria-hidden="true"
                                            className="fa-brands fa-whatsapp mr-[8px]"
                                        />
                                        Escribir por WhatsApp
                                    </Button>
                                </div>
                            </div>

                            <p className="font-mono text-bz-meta uppercase tracking-[2px] text-bz-muted max-w-[480px] mb-bz-xs">
                                O déjame tus datos
                            </p>

                            <form
                                onSubmit={handleSubmit}
                                className="flex flex-col gap-bz-md max-w-[480px]"
                                noValidate
                            >
                                <div className="sr-only" aria-hidden="true">
                                    <label htmlFor="website">No completar este campo</label>
                                    <input
                                        id="website"
                                        name="website"
                                        type="text"
                                        tabIndex={-1}
                                        autoComplete="new-password"
                                        aria-hidden="true"
                                    />
                                </div>

                                <FormField
                                    label="Nombre"
                                    name="nombre"
                                    placeholder="¿Cómo te llamas?"
                                />

                                <FormField
                                    label="Correo"
                                    name="correo"
                                    type="email"
                                    placeholder="tu@correo.com"
                                />

                                <FormField
                                    label="WhatsApp (opcional)"
                                    name="whatsapp"
                                    type="tel"
                                    placeholder="+56 9 1234 5678"
                                    required={false}
                                />

                                <FormField
                                    key={service?.slug ?? 'sin-servicio'}
                                    label="¿Qué necesitas?"
                                    name="mensaje"
                                    placeholder="Cuéntame qué proceso te quita tiempo o qué sistema necesitas."
                                    isTextarea
                                    defaultValue={
                                        service ? `Hola, me interesa ${service.title}. ` : undefined
                                    }
                                />

                                <div className="flex items-start gap-bz-xs">
                                    <input
                                        id="consentimiento"
                                        name="consentimiento"
                                        type="checkbox"
                                        className="mt-[3px] h-4 w-4 shrink-0 accent-bz-ambar"
                                    />
                                    <label
                                        htmlFor="consentimiento"
                                        className="font-body text-bz-xs text-bz-grafito"
                                    >
                                        Acepto la{' '}
                                        <a
                                            href="/privacidad"
                                            className="underline hover:text-bz-ambar transition-colors"
                                        >
                                            política de privacidad
                                        </a>{' '}
                                        (versión {PRIVACY_VERSION}) y el tratamiento de mis datos
                                        para responder esta consulta.
                                    </label>
                                </div>

                                {error && (
                                    <div role="alert" className="flex flex-col gap-[6px]">
                                        <p className="font-body text-bz-xs text-red-600">{error}</p>
                                        <a
                                            href={whatsappHref(
                                                'Hola, quise enviar el formulario desde buzzness.cl y no se envió.',
                                            )}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            onClick={() => trackWhatsApp('contacto')}
                                            className="font-body text-bz-xs underline hover:text-bz-ambar transition-colors"
                                        >
                                            Escríbeme por WhatsApp
                                        </a>
                                    </div>
                                )}

                                <div className="mt-bz-xs">
                                    <Button
                                        type="submit"
                                        variant="primary"
                                        disabled={sending}
                                        aria-busy={sending}
                                    >
                                        {sending ? 'Enviando...' : 'Enviar mensaje'}
                                    </Button>
                                </div>
                            </form>
                        </>
                    )}
                </Container>
            </section>
        </>
    )
}
