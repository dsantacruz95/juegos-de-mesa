// Fotos de cada parada, para mirarlas: `node tests/pantallas/capturas.mjs <carpeta> [filtro] [390x780,1366x768]`.
// Levanta su propio Vite y lo cierra al terminar.
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import { fotoSimulada, PARADAS } from './paradas.mjs';

const [salida, filtro = '', tamanos = '390x780,1366x768'] = process.argv.slice(2);
mkdirSync(salida, { recursive: true });
const servidor = await createServer({ configFile: resolve(import.meta.dirname, 'vite.config.ts'), logLevel: 'error', server: { host: '127.0.0.1', port: Number(process.env.PUERTO ?? 5391), strictPort: true, watch: null, hmr: false } });
await servidor.listen();
const chrome = await chromium.launch({ channel: 'chrome', args: ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'] });
try {
  for (const tamano of tamanos.split(',')) {
    const [width, height] = tamano.split('x').map(Number);
    for (const [nombre, url, pasos] of PARADAS.filter(([n]) => new RegExp(filtro).test(n))) {
      const contexto = await chrome.newContext({ viewport: { width, height }, hasTouch: width < 900, reducedMotion: process.env.QUIETO ? 'reduce' : undefined });
      await contexto.route('https://lh3.googleusercontent.com/**', fotoSimulada);
      const pagina = await contexto.newPage();
      pagina.on('pageerror', (e) => console.log(nombre, 'ERROR', e.message));
      pagina.on('console', (m) => m.type() === 'error' && console.log(nombre, 'consola', m.text().slice(0, 300)));
      try {
        await pagina.goto(`http://127.0.0.1:${servidor.config.server.port}/${url}`, { timeout: 60_000 });
        await pasos?.(pagina);
        await pagina.waitForTimeout(Number(process.env.ESPERA ?? 1_300));
        await pagina.screenshot({ path: resolve(salida, `${nombre}-${width}.png`), fullPage: !!process.env.ENTERA });
      } catch (e) {
        console.log(nombre, tamano, String(e).split('\n')[0]);
        await pagina.screenshot({ path: resolve(salida, `${nombre}-${width}-FALLO.png`) }).catch(() => {});
      }
      await contexto.close();
    }
  }
} finally {
  await chrome.close();
  await servidor.close();
}
