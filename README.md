# Buzzness — sitio personal

Construido sobre la arquitectura que ya tenías scaffoldeada (`src/app` +
router + `pages/` + `components/` + `data/` + `types/`), aplicando el sistema
de diseño de `buzzdesign` (docs 01–05b) tal cual está documentado. La
inspiración estructural viene de maggie-app.com: navbar flotante, hero con
frase enorme, sección de scroll-reveal palabra por palabra, cards de
features en 3 columnas, y un bloque de "misión + stats" antes del CTA final
— pero traducida al tono y la tipografía propios de Buzzness (Anton,
sombra offset, sin humor de producto de consumo).

## Qué se generó

```
src/
├── app/
│   ├── App.tsx          # Layout raíz: grid de fondo + Header + <Outlet/> + Footer
│   └── router.tsx        # createBrowserRouter con las 5 rutas
├── components/
│   ├── layout/            Container, Header (con menú mobile), Footer
│   ├── sections/          Hero, Services, Projects, Experience, Contact
│   └── ui/                Button, Card, Badge, SectionLabel
├── data/                  services.ts, projects.ts, skills.ts, experience.ts
├── types/                 service.ts, project.ts
├── lib/                   utils.ts (cn), useScrollReveal.ts
├── pages/
│   ├── Home/               compone Hero + Services + Projects + Experience + Contact
│   ├── Services/           página completa de servicios
│   ├── Portfolio/          página completa de proyectos
│   ├── About/              bio + stack + trayectoria
│   └── Contact/             CTA dedicado
├── index.css              tokens reescritos completos (reemplaza el archivo anterior)
└── main.tsx                actualizado para usar RouterProvider

tailwind.config.js          tokens canónicos + keyframes de motion (bz-rise, bz-pop)
index.html                  con preconnect a Google Fonts (Anton, Darker Grotesque, JetBrains Mono)
```

## El elemento "firma" (signature element)

`Hero.tsx` incluye `ManifestoReveal`: la frase del manifiesto
("Aquí trabaja alguien que piensa antes de ejecutar.") se arma palabra por
palabra mientras haces scroll, usando `IntersectionObserver`
(`useScrollReveal`). Es la traducción directa de la sección kinética de
Maggie, pero con una frase que ya es tuya — no copy inventado — y respeta
`prefers-reduced-motion`.

## Lo que falta conectar de tu lado

1. **`react-router-dom`** — instala si no lo tienes: `npm i react-router-dom`
2. **Alias `@/`** — los imports usan `@/components/...`, `@/data/...`, etc.
   Agrega en `vite.config.ts`:
   ```ts
   import path from 'path'
   // dentro de defineConfig:
   resolve: {
     alias: { '@': path.resolve(__dirname, './src') },
   },
   ```
   y en `tsconfig.json` (o `tsconfig.app.json`):
   ```json
   {
     "compilerOptions": {
       "baseUrl": ".",
       "paths": { "@/*": ["src/*"] }
     }
   }
   ```
   Si prefieres no tocar la config, puedo reescribir los imports a rutas
   relativas — dímelo.
3. **`src/App.tsx` y `src/App.css` (los antiguos, fuera de `src/app/`)** —
   quedaron obsoletos por el nuevo `src/app/App.tsx`. Puedes borrarlos.
4. **Contenido placeholder a revisar**: el email `hola@buzzness.cl` en
   `Footer.tsx` y `Contact.tsx`, y las cifras de `Experience.tsx` (`STATS`)
   — son reales pero vale la pena que las confirmes o ajustes.
5. **Páginas `Services`/`Portfolio`/`About`/`Contact`** están completas pero
   son una primera pasada — pensadas para iterar, no para quedar fijas.

## Decisiones de diseño que tomé

- **Sin nuevas dependencias de animación.** El scroll-reveal usa
  `IntersectionObserver` nativo, no Framer Motion — para no asumir qué
  tienes instalado.
- **El botón primario es el único elemento con sombra offset fuera de
  cards/quote/hero.** Lo traté como CTA Nivel 1 según tu propia jerarquía
  cromática (`02-color.md §4.2`), no como excepción improvisada.
- **El grid de fondo vive una sola vez**, en `src/app/App.tsx` — nunca se
  replica dentro de componentes individuales, tal como especifica
  `04-composition.md`.

<!-- Vercel rebuild trigger: restore original version -->

## Lead del formulario (Contentful)

El formulario de contacto (página `/contacto` y sección de Home/About) hace
`POST /api/lead`, una Vercel Node Function del mismo origen. La función valida
con límites por campo, aplica honeypot (`website`) y `startedAt`, un rate limit
best-effort por IP (10 envíos / 10 min en memoria; se resetea en cold start) y
crea la entry `lead` como **borrador** en Contentful — no la publica, así la
Delivery API no sirve PII. El ID es determinístico
(`lead-<sha256(idempotencyKey)[:24]>`) y se escribe con `PUT`: si ya existe,
Contentful responde 409 y la función responde `ok` sin duplicar.

- Variables (Vercel → Environment Variables): `CONTENTFUL_MANAGEMENT_TOKEN`
  (fallback aceptado: `CONTENTFUL_MANAGEMENT_ACCESS_TOKEN`),
  `CONTENTFUL_SPACE_ID`, `CONTENTFUL_ENVIRONMENT`, `CONTENTFUL_CONTENT_TYPE`,
  `CONTENTFUL_LOCALE`. El token es solo server-side.
- Desarrollo local: `npx vercel dev` (escucha en `:3000`) y `npm run dev`; Vite
  proxya `/api/*` a `:3000`. Con solo `vite dev` la función no existe.
- Retención: 12 meses (`LEAD_RETENTION_MONTHS` en `src/lib/privacy.ts`).
  `npm run leads:cleanup` hace dry-run; `-- --apply` anonimiza y
  `-- --apply --delete` borra la entry. Requiere la Management API en
  `.env.local`. No se ejecuta en el build.
- Consentimiento: el cliente envía `consentVersion` (`PRIVACY_VERSION`) y
  `consentAt`; el backend los valida y los persiste con el lead.

## Retención de leads

- Dry-run: `npm run leads:cleanup`
- Anonimizar: `npm run leads:cleanup -- --apply`
- Borrar: `npm run leads:cleanup -- --apply --delete --yes`
- Programar mensual con `scripts/cleanup-cron.sh` en el NAS/VPS; requiere `CONTENTFUL_MANAGEMENT_ACCESS_TOKEN` y `CONTENTFUL_SPACE_ID`.
