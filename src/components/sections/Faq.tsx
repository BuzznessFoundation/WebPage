import { Container } from '@/components/layout/Container'
import { SectionLabel } from '@/components/ui/SectionLabel'
import { Button } from '@/components/ui/Button'
import { Reveal } from '@/components/ui/Reveal'
import { homeFaq } from '@/data/faq'
import { whatsappHref } from '@/data/serviceCatalog'
import { trackWhatsApp } from '@/lib/analytics'

export function Faq() {
    return (
        <section
            id="faq"
            aria-labelledby="faq-title"
            className="relative border-y border-bz-negro/10 bg-bz-crema/70 py-bz-2xl"
        >
            <Container size="wide">
                <Reveal>
                    <SectionLabel>Preguntas</SectionLabel>

                    <div className="mb-bz-xl flex flex-col gap-bz-sm md:flex-row md:items-end md:justify-between">
                        <h2
                            id="faq-title"
                            className="max-w-[680px] font-display text-bz-xl uppercase leading-[0.98] tracking-[-1px] text-bz-negro md:text-[56px]"
                        >
                            Preguntas{' '}
                            <span className="box-decoration-clone bg-bz-ambar px-[0.12em] text-bz-negro">
                                frecuentes.
                            </span>
                        </h2>
                        <p className="max-w-[340px] font-body text-bz-sm leading-[1.55] text-bz-grafito md:text-right">
                            Precios y alcances claros, por escrito. Si tu caso no aparece acá, lo
                            vemos en un mensaje.
                        </p>
                    </div>
                </Reveal>

                <Reveal threshold={0.1}>
                    <div className="flex max-w-[860px] flex-col gap-bz-sm">
                        {homeFaq.map((item) => (
                            <details
                                key={item.question}
                                className="group relative rounded-bz border-bz border-bz-negro bg-bz-crema shadow-[4px_4px_0px_#0A0A0A] transition-shadow open:shadow-[6px_6px_0px_#0A0A0A]"
                            >
                                <summary className="flex cursor-pointer list-none items-start justify-between gap-bz-md px-bz-md py-bz-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bz-ambar md:px-bz-lg md:py-bz-md [&::-webkit-details-marker]:hidden">
                                    <h3 className="font-body text-bz-md font-bold leading-[1.25] text-bz-negro">
                                        {item.question}
                                    </h3>
                                    <span
                                        aria-hidden="true"
                                        className="mt-[2px] flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-full border-bz border-bz-negro bg-bz-ambar text-bz-negro transition-transform duration-200 group-open:rotate-45"
                                    >
                                        <i className="fa-solid fa-plus text-[12px]" />
                                    </span>
                                </summary>
                                <div className="px-bz-md pb-bz-md md:px-bz-lg md:pb-bz-lg">
                                    <p className="border-t border-bz-negro/15 pt-bz-sm font-body text-bz-sm leading-[1.55] text-bz-grafito md:text-bz-base">
                                        {item.answer}
                                    </p>
                                </div>
                            </details>
                        ))}
                    </div>
                </Reveal>

                <Reveal>
                    <div className="mt-bz-xl flex max-w-[860px] flex-col gap-bz-md rounded-bz border-bz border-bz-negro bg-bz-crema px-bz-md py-bz-md shadow-[6px_6px_0px_#0A0A0A] md:flex-row md:items-center md:px-bz-lg md:py-bz-lg">
                        <p className="flex-1 font-body text-bz-sm leading-[1.5] text-bz-grafito">
                            ¿Tienes un caso distinto? Escríbeme y te digo directo si puedo ayudarte.
                        </p>
                        <div className="flex flex-col gap-bz-sm sm:flex-row sm:items-center">
                            <Button
                                href={whatsappHref(
                                    'Hola, vi las preguntas frecuentes de buzzness.cl y quiero consultar.',
                                )}
                                variant="primary"
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={() => trackWhatsApp('home-faq')}
                                className="w-full sm:w-auto"
                            >
                                <i aria-hidden="true" className="fa-brands fa-whatsapp mr-[8px]" />
                                WhatsApp
                            </Button>
                            <Button href="/contacto" variant="ghost" className="w-full sm:w-auto">
                                Dejar mis datos
                            </Button>
                        </div>
                    </div>
                </Reveal>
            </Container>
        </section>
    )
}
