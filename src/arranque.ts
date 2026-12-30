// Lo que cada página trae en el HTML, sin JS: título, descripción y datos para compartir (los buscadores y WhatsApp no
// ejecutan nada), y lo que se ve mientras baja el código: el emblema del juego o el logo. Va también el permiso para
// pasar de una página a otra con transición: el navegador lo mira antes de pintar. Al construir, además, la página 404.
import { resolve } from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { runnerImport, type HtmlTagDescriptor, type Plugin } from 'vite';
import type { Juego } from './catalogo';

const NOMBRE = 'Los Juegos de Viti';
const SITIO_POR_DEFECTO = 'https://juegosdeviti.pages.dev/';
const IMAGEN = 'tarjeta.png';

/** Con la barra al final, para que las rutas se peguen bien. */
const sitio = () => `${(process.env.SITIO || SITIO_POR_DEFECTO).replace(/\/+$/, '')}/`;

/** Escritas como se busca. */
const DESCRIPCIONES: Record<Juego['id'] | 'portada' | 'privacidad', string> = {
  portada: 'Juegos de mesa en línea para jugar en familia y con amigos: bingo, ludo, ocho locos, impostor y más. Gratis y sin instalar nada.',
  privacidad: 'Qué datos usa Los Juegos de Viti, dónde se guardan y cómo borrar tu cuenta.',
  zas: 'Juego de palabras en línea contra el reloj, para jugar con amigos y familia: di una palabra de la categoría y pasa el turno. Sin instalar nada.',
  bichos: 'Juego de cartas en línea de órganos y bichos para jugar con amigos y familia: junta cuatro órganos sanos antes que nadie. Sin instalar nada.',
  bingo: 'Bingo online con amigos y familia, sin instalar nada: uno canta las bolillas y los demás marcan su cartilla desde el celular.',
  ocholocos: 'Juega ocho locos en línea con amigos y familia: descarta por color o número y grita «¡Última!». Sin instalar nada.',
  ludo: 'Ludo online con amigos y familia, hasta 4 jugadores, cada quien en su celular o todos en la misma pantalla. Sin instalar nada.',
  trivia: 'Trivia en línea con amigos y familia, de 2 a 20 personas: gira la ruleta, responde y junta a toda la banda. Con preguntas del Perú. Sin instalar nada.',
  impostor: 'El juego del impostor para jugar en grupo con un solo celular: todos reciben la palabra menos uno. De 3 a 20 personas, sin instalar nada.',
};

const PASO = '@media (prefers-reduced-motion: no-preference) { @view-transition { navigation: auto } }';

const ESTILO = `
.arranque { display: grid; place-items: center; min-height: 100vh; min-height: 100dvh; background: radial-gradient(circle, color-mix(in srgb, var(--tono) 20%, #07060f), #07060f 70%) }
.arranque svg { width: 104px; fill: var(--tono); view-transition-name: var(--emblema); animation: arranque 1.1s ease-in-out infinite alternate }
@keyframes arranque { from { opacity: .55; transform: scale(.9) } }
@media (prefers-reduced-motion: reduce) { .arranque svg { animation: none } }`;

/** Una pantalla de la marca sin hoja de estilos ni código: la espera de la portada y la 404. Las capas del logo se apilan aquí. */
const PANTALLA = `
body { margin: 0 }
.pantalla { box-sizing: border-box; display: grid; align-content: center; justify-items: center; min-height: 100vh; min-height: 100dvh; padding: 16px; font-family: system-ui, sans-serif; background: radial-gradient(circle at 50% 42%, rgb(255 47 180 / 30%), transparent 45%), repeating-conic-gradient(at 50% 42%, #2a0a3d 0 7.5deg, #17052b 7.5deg 15deg); color: #fff; text-align: center }
.logo { width: min(352px, 86vw) }
.logo [role=img] { display: block; position: relative }
.logo svg, .logo [role=img] span { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible }
.logo svg + svg { z-index: 1 }
.logo span span svg + svg { opacity: 0 }`;

/** El texto de la espera sale solo si tarda. */
const ESPERA = `
.pantalla p { margin: 18px 0 0; font-size: 1.6rem; font-weight: 800; animation: espera 400ms 500ms both }
@keyframes espera { from { opacity: 0 } }`;

const PERDIDA = `
.pantalla h1 { margin: 24px 0 8px; font-size: clamp(1.5rem, 7vw, 2.2rem); font-weight: 900; text-shadow: 3px 3px 0 #a10b78 }
.pantalla p { margin: 0 0 24px; max-width: 26rem; font-size: 1.1rem; line-height: 1.4; color: #e3d3f2 }
.pantalla a { display: inline-flex; align-items: center; min-height: 52px; padding: 4px 28px; border-radius: 99px; background: #ffc21a; color: #16042b; font-weight: 900; font-size: 1.1rem; text-decoration: none; box-shadow: 0 5px 0 #a10b78 }
.pantalla a:focus-visible { outline: 3px solid #22e6ff; outline-offset: 4px }`;

async function logo(): Promise<string> {
  const { module } = await runnerImport<typeof import('./ui/viti/LogoDibujo')>(resolve(import.meta.dirname, 'ui/viti/LogoDibujo.tsx'));
  return `<div class="logo">${renderToStaticMarkup(createElement(module.LogoDibujo, { forma: 'compacto' }))}</div>`;
}

/** La sirven GitHub Pages y Cloudflare desde cualquier profundidad: va entera y su enlace es absoluto. */
const pagina404 = (dibujo: string) => `<!doctype html>
<html lang="es">
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="robots" content="noindex">
    <meta name="theme-color" content="#12041f">
    <link rel="icon" type="image/svg+xml" href="${sitio()}icono.svg">
    <title>Página no encontrada · ${NOMBRE}</title>
    <style>${PANTALLA}${PERDIDA}
    </style>
  </head>
  <body>
    <main class="pantalla">
      ${dibujo}
      <h1>Aquí no hay nada</h1>
      <p>Esta página se escondió mejor que Viti. Los juegos siguen donde siempre.</p>
      <a href="${sitio()}">Volver a los juegos</a>
    </main>
  </body>
</html>
`;

type Pagina = keyof typeof DESCRIPCIONES;

function etiquetas(pagina: Pagina, titulo: string, tema: string, ruta: string): HtmlTagDescriptor[] {
  const meta = (attrs: Record<string, string>): HtmlTagDescriptor => ({ tag: 'meta', attrs, injectTo: 'head' });
  const link = (attrs: Record<string, string>): HtmlTagDescriptor => ({ tag: 'link', attrs, injectTo: 'head' });
  const desde = pagina === 'portada' ? './' : '../';
  const datos = { title: titulo, description: DESCRIPCIONES[pagina], url: sitio() + ruta, image: sitio() + IMAGEN };
  return [
    meta({ name: 'description', content: datos.description }),
    meta({ name: 'theme-color', content: tema }),
    link({ rel: 'icon', type: 'image/svg+xml', href: `${desde}icono.svg` }),
    link({ rel: 'apple-touch-icon', href: `${desde}icono-180.png` }),
    link({ rel: 'canonical', href: datos.url }),
    meta({ property: 'og:type', content: 'website' }),
    meta({ property: 'og:locale', content: 'es_PE' }),
    meta({ property: 'og:site_name', content: NOMBRE }),
    ...Object.entries(datos).map(([clave, content]) => meta({ property: `og:${clave}`, content })),
    meta({ property: 'og:image:width', content: '1200' }),
    meta({ property: 'og:image:height', content: '630' }),
    meta({ property: 'og:image:alt', content: `${NOMBRE}: juegos en familia, sin picones.` }),
    meta({ name: 'twitter:card', content: 'summary_large_image' }),
    ...Object.entries(datos).filter(([clave]) => clave !== 'url').map(([clave, content]) => meta({ name: `twitter:${clave}`, content })),
  ];
}

const dentro = (html: string, contenido: string) => html.replace('<div id="raiz"></div>', `<div id="raiz">${contenido}</div>`);
const estilos = (html: string, css: string) => html.replace('</head>', `  <style>${PASO}${css}\n    </style>\n  </head>`);

export const arranque = (): Plugin => ({
  name: 'arranque',
  async generateBundle() {
    this.emitFile({ type: 'asset', fileName: '404.html', source: pagina404(await logo()) });
  },
  async transformIndexHtml(html, { path }) {
    // Con el resolutor de Vite: Node no lee los `import` sin extensión del catálogo.
    const { module } = await runnerImport<typeof import('./catalogo')>(resolve(import.meta.dirname, 'catalogo.ts'));
    const juego = module.CATALOGO.find((j) => path.endsWith(`${j.ruta.slice(1)}index.html`));
    if (juego) {
      const { id, nombre, tono, emblema, ruta } = juego;
      const conEmblema = dentro(
        estilos(html, ESTILO),
        `<div class="arranque" style="--tono: ${tono}; --emblema: emblema-${id}" aria-hidden="true"><svg viewBox="0 0 64 64"><path d="${emblema}"/></svg></div>`,
      );
      return { html: conEmblema, tags: etiquetas(id, `${nombre} · ${NOMBRE}`, '#07060f', ruta.slice(2)) };
    }
    if (path === '/privacidad/index.html')
      return { html: estilos(html, ''), tags: etiquetas('privacidad', `Privacidad · ${NOMBRE}`, '#12041f', 'privacidad/') };
    if (path !== '/index.html') return estilos(html, '');
    return {
      html: dentro(estilos(html, `${PANTALLA}${ESPERA}`), `<div class="pantalla" aria-hidden="true">${await logo()}<p>Prendiendo los focos…</p></div>`),
      tags: etiquetas('portada', NOMBRE, '#12041f', ''),
    };
  },
});
