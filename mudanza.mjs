// La dirección vieja (GitHub Pages) solo lleva a la nueva: una página por cada una del sitio ya construido.
// Uso: node mudanza.mjs <sitio construido> <carpeta de salida> <dirección nueva, con / final>
import { globSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const [sitio, salida, nueva] = process.argv.slice(2);
if (!/^https:\/\/[a-z0-9.-]+\/$/.test(nueva ?? '')) throw new Error(`Dirección nueva no válida: ${nueva}`);
// Llevaría a la propia página, sin fin.
if (nueva.includes('github.io')) throw new Error('La dirección nueva no puede ser la de GitHub Pages');

/** El código de la sala va tras el `#`: solo un script lo conserva. Sin scripts se llega igual, sin el código. */
const pagina = (destino) => `<!doctype html>
<html lang="es">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Los Juegos de Viti</title>
    <link rel="canonical" href="${destino}" />
    <script>location.replace('${destino}' + location.search + location.hash);</script>
    <noscript><meta http-equiv="refresh" content="0; url=${destino}" /></noscript>
    <style>
      body { margin: 0; min-height: 100vh; display: grid; place-content: center; padding: 24px; text-align: center;
        background: #07060f; color: #f4f2ff; font: 18px/1.5 system-ui, sans-serif; }
      a { color: #22e6ff; }
    </style>
  </head>
  <body>
    <p>Los Juegos de Viti tiene dirección nueva.<br /><a href="${destino}">Ir a jugar</a></p>
  </body>
</html>
`;

const paginas = globSync('**/*.html', { cwd: sitio }).map((p) => p.replaceAll('\\', '/'));
if (!paginas.includes('index.html')) throw new Error(`No hay un sitio construido en ${sitio}`);
for (const ruta of paginas) {
  mkdirSync(dirname(join(salida, ruta)), { recursive: true });
  // `zas/index.html` → `zas/`; una dirección que no existe (404.html) → la portada.
  writeFileSync(join(salida, ruta), pagina(nueva + ruta.replace(/(index|404)\.html$/, '')));
}
console.log(`${paginas.length} páginas llevan a ${nueva}`);
