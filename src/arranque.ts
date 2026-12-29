// Lo que se ve mientras baja el código de un juego: su emblema, desde el primer instante. Va en el HTML, sin JS,
// igual que el permiso para pasar de una página a otra con transición: el navegador lo mira antes de pintar.
import { resolve } from 'node:path';
import { runnerImport, type Plugin } from 'vite';

const PASO = '@media (prefers-reduced-motion: no-preference) { @view-transition { navigation: auto } }';

const ESTILO = `
.arranque { display: grid; place-items: center; min-height: 100vh; min-height: 100dvh; background: radial-gradient(circle, color-mix(in srgb, var(--tono) 20%, #07060f), #07060f 70%) }
.arranque svg { width: 104px; fill: var(--tono); view-transition-name: var(--emblema); animation: arranque 1.1s ease-in-out infinite alternate }
@keyframes arranque { from { opacity: .55; transform: scale(.9) } }
@media (prefers-reduced-motion: reduce) { .arranque svg { animation: none } }`;

export const arranque = (): Plugin => ({
  name: 'arranque',
  async transformIndexHtml(html, { path }) {
    // Con el resolutor de Vite: Node no lee los `import` sin extensión del catálogo.
    const { module } = await runnerImport<typeof import('./catalogo')>(resolve(import.meta.dirname, 'catalogo.ts'));
    const juego = module.CATALOGO.find((j) => path.endsWith(`${j.ruta.slice(1)}index.html`));
    if (!juego) return html.replace('</head>', `  <style>${PASO}</style>\n  </head>`);
    const { id, tono, emblema } = juego;
    return html
      .replace('</head>', `  <style>${PASO}${ESTILO}\n    </style>\n  </head>`)
      .replace(
        '<div id="raiz"></div>',
        `<div id="raiz"><div class="arranque" style="--tono: ${tono}; --emblema: emblema-${id}" aria-hidden="true"><svg viewBox="0 0 64 64"><path d="${emblema}"/></svg></div></div>`,
      );
  },
});
