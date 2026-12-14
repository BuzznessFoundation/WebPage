/**
 * Versión vigente de la política de privacidad.
 *
 * Es la fuente única: el checkbox del formulario muestra esta versión y el
 * backend la persiste junto al lead (`consentVersion`), para poder demostrar
 * bajo qué texto se prestó el consentimiento. Al publicar un cambio
 * sustancial de la política, subir esta fecha y actualizar el texto.
 */
export const PRIVACY_VERSION = '2026-12-14'

/** Retención de leads del formulario, en meses (ver scripts/cleanup-leads.ts). */
export const LEAD_RETENTION_MONTHS = 12
