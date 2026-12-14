import { type FormEvent, useEffect, useRef, useState } from 'react'
import { Container } from '@/components/layout/Container'
import { Button } from '@/components/ui/Button'
import { Reveal } from '@/components/ui/Reveal'
import { trackFormSubmit, trackWhatsApp } from '@/lib/analytics'
import { submitLead } from '@/lib/leads'
import { PRIVACY_VERSION } from '@/lib/privacy'
import { getUtms } from '@/lib/utm'
import { whatsappHref } from '@/data/serviceCatalog'
import { cn } from '@/lib/utils'

interface ContactProps {
    compact?: boolean
}

function readField(form: HTMLFormElement, name: string): string {
    const field = form.elements.namedItem(name)
    if (field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) {
        return field.value.trim()
    }
    return ''
}

export function Contact({ compact = false }: ContactProps) {
    const [sent, setSent] = useState(false)
    const [error, setError] = useState('')
    const [sending, setSending] = useState(false)
    const submittingRef = useRef(false)
    const startedAtRef = useRef(0)
    // Se fija en el primer intento y se reusa en reintentos: `submitLead`
    // deriva la idempotencia del payload, que debe ser estable.
    const consentAtRef = useRef<string | null>(null)

    // Marca de inicio del formulario (se lee el reloj en efecto, no en render).
    useEffect(() => {
        if (!startedAtRef.current) startedAtRef.current = Date.now()
    }, [])

    const inputClasses = (hasError: boolean) =>
        cn(
            'w-full font-body text-bz-sm text-bz-beige bg-transparent',
            'border rounded-bz px-bz-md py-[12px]',
            'placeholder:text-bz-beige/30 focus:outline-none focus:border-bz-ambar transition-colors',
            hasError ? 'border-red-500' : 'border-bz-beige/30',
        )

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

        trackFormSubmit()
        setSent(true)
    }

    return (
        <section className={compact ? 'py-bz-xl' : 'py-bz-2xl'}>
            <Container size="wide">
                <div className="bg-bz-negro rounded-bz px-bz-lg py-bz-2xl">
                    {!compact && (
                        <Reveal>
                            <h2 className="font-display uppercase text-bz-beige leading-[0.98] text-[10vw] sm:text-bz-xl md:text-[56px] tracking-[-1px] mb-bz-md">
                                Hablemos de tu{' '}
                                <span className="text-bz-ambar">próximo sistema.</span>
                            </h2>
                            <p className="font-body text-bz-md text-bz-beige/70 max-w-[480px] mb-bz-lg">
                                Sin formularios largos. Cuéntame qué proceso te está quitando tiempo
                                y te respondo en 24 horas.
                            </p>
                        </Reveal>
                    )}

                    {compact && (
                        <Reveal>
                            <h2 className="font-display uppercase text-bz-beige leading-[0.98] text-[8vw] sm:text-bz-xl tracking-[-1px] mb-bz-md">
                                Cuéntame qué necesitas.
                            </h2>
                        </Reveal>
                    )}

                    {sent ? (
                        <div className="relative max-w-[480px]">
                            <div className="absolute top-bz-shadow left-bz-shadow w-full h-full bg-bz-ambar rounded-bz" />
                            <div className="relative bg-bz-beige border border-bz-ambar rounded-bz px-bz-md py-bz-lg">
                                <i className="fa-solid fa-paper-plane text-3xl text-bz-ambar block mb-bz-xs" />
                                <p className="font-body text-bz-md font-bold text-bz-negro">
                                    Mensaje enviado.
                                </p>
                                <p className="font-body text-bz-sm text-bz-grafito">
                                    Te respondo en 24 horas. Si prefieres algo más directo,{' '}
                                    <a
                                        href={whatsappHref(
                                            'Hola, te escribí por el formulario de buzzness.cl.',
                                        )}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        onClick={() => trackWhatsApp('contacto')}
                                        className="text-bz-ambar font-bold underline hover:text-bz-negro transition-colors"
                                    >
                                        escríbeme por WhatsApp
                                    </a>
                                    .
                                </p>
                            </div>
                        </div>
                    ) : (
                        <div className="max-w-[480px]">
                            <div className="max-w-[480px] rounded-bz border border-bz-beige/30 px-bz-md py-bz-md mb-bz-sm">
                                <p className="font-mono text-bz-xs uppercase tracking-[2px] text-bz-ambar mb-[6px]">
                                    Vía rápida
                                </p>
                                <p className="font-body text-bz-sm font-bold text-bz-beige mb-[6px]">
                                    Escríbeme por WhatsApp y te respondo hoy.
                                </p>
                                <Button
                                    href={whatsappHref(
                                        'Hola, vi buzzness.cl y quiero contarte qué necesito.',
                                    )}
                                    variant="primary"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    onClick={() => trackWhatsApp('contacto')}
                                    className="w-full sm:w-auto"
                                >
                                    <i
                                        aria-hidden="true"
                                        className="fa-brands fa-whatsapp mr-[8px]"
                                    />
                                    Escribir por WhatsApp
                                </Button>
                            </div>

                            <p className="font-mono text-bz-xs uppercase tracking-[2px] text-bz-beige/40 max-w-[480px]">
                                O déjame tus datos
                            </p>

                            <form
                                onSubmit={handleSubmit}
                                className="flex flex-col gap-bz-sm max-w-[480px]"
                                noValidate
                            >
                                <div className="sr-only" aria-hidden="true">
                                    <label htmlFor="contact-website">No completar este campo</label>
                                    <input
                                        id="contact-website"
                                        name="website"
                                        type="text"
                                        tabIndex={-1}
                                        autoComplete="new-password"
                                        aria-hidden="true"
                                    />
                                </div>

                                <div>
                                    <label className="block font-body text-bz-xs text-bz-ambar uppercase tracking-[2px] font-bold mb-[6px]">
                                        Nombre
                                    </label>
                                    <input
                                        name="nombre"
                                        type="text"
                                        required
                                        placeholder="¿Cómo te llamas?"
                                        className={inputClasses(Boolean(error))}
                                    />
                                </div>

                                <div>
                                    <label className="block font-body text-bz-xs text-bz-ambar uppercase tracking-[2px] font-bold mb-[6px]">
                                        Correo
                                    </label>
                                    <input
                                        name="correo"
                                        type="email"
                                        required
                                        placeholder="tu@correo.com"
                                        className={inputClasses(Boolean(error))}
                                    />
                                </div>

                                <div>
                                    <label className="block font-body text-bz-xs text-bz-ambar uppercase tracking-[2px] font-bold mb-[6px]">
                                        WhatsApp (opcional)
                                    </label>
                                    <input
                                        name="whatsapp"
                                        type="tel"
                                        placeholder="+56 9 1234 5678"
                                        className={inputClasses(false)}
                                    />
                                </div>

                                <div>
                                    <label className="block font-body text-bz-xs text-bz-ambar uppercase tracking-[2px] font-bold mb-[6px]">
                                        ¿Qué necesitas?
                                    </label>
                                    <textarea
                                        name="mensaje"
                                        required
                                        rows={3}
                                        placeholder="Cuéntame qué proceso te quita tiempo o qué sistema necesitas."
                                        className={cn(inputClasses(Boolean(error)), 'resize-none')}
                                    />
                                </div>

                                <div className="flex items-start gap-bz-xs">
                                    <input
                                        id="contact-consentimiento"
                                        name="consentimiento"
                                        type="checkbox"
                                        className="mt-[3px] h-4 w-4 shrink-0 accent-bz-ambar"
                                    />
                                    <label
                                        htmlFor="contact-consentimiento"
                                        className="font-body text-bz-xs text-bz-beige/60"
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
                                        <p className="font-body text-bz-xs text-red-400">{error}</p>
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

                                <Button
                                    type="submit"
                                    variant="primary"
                                    className="mt-bz-xs"
                                    disabled={sending}
                                    aria-busy={sending}
                                >
                                    {sending ? 'Enviando...' : 'Enviar mensaje'}
                                </Button>
                            </form>
                        </div>
                    )}
                </div>
            </Container>
        </section>
    )
}
