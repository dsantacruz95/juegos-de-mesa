// El build publicado bajo `usuario.github.io/<repo>/` y en la raíz (Cloudflare Pages): todo debe cargar con rutas
// relativas.
// El build apunta al proyecto real, así que aquí nada de fuera puede salir.
import { execSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';
import { expect, test } from '@playwright/test';

const PUBLICACIONES = [
  { donde: 'bajo una subruta', prefijo: '/juegos-de-mesa/' },
  { donde: 'en la raíz', prefijo: '/' },
];
const TIPOS: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css' };
const servidores: Server[] = [];
let carpeta: string;

/** Las de `public/_headers` para todo el sitio: Cloudflare las manda y GitHub no. */
const CABECERAS = Object.fromEntries(
  readFileSync('public/_headers', 'utf8')
    .split(/\r?\n\/\*\r?\n/)[1]!
    .split(/\r?\n(?=\S)/)[0]!
    .split(/\r?\n/)
    .filter((l) => /^\s+[A-Z][\w-]*: /.test(l))
    .map((l) => l.trim().split(/: (.*)/).slice(0, 2)),
) as Record<string, string>;

test.beforeAll(() => {
  carpeta = mkdtempSync(join(tmpdir(), 'zas-dist-'));
  execSync(`npx vite build --outDir "${carpeta}" --emptyOutDir`, { stdio: 'pipe' });
});

test.afterAll(() => servidores.forEach((s) => void s.close()));

/** Como GitHub o Cloudflare Pages: solo archivos, y `index.html` en las carpetas. Devuelve la dirección base. */
async function servir(prefijo: string): Promise<string> {
  const servidor = createServer((peticion, respuesta) => {
    const ruta = new URL(peticion.url!, 'http://local').pathname;
    try {
      if (!ruta.startsWith(prefijo)) throw new Error('fuera de la subruta');
      let archivo = join(carpeta, ruta.slice(prefijo.length));
      if (statSync(archivo).isDirectory()) archivo = join(archivo, 'index.html');
      respuesta.writeHead(200, { ...(prefijo === '/' && CABECERAS), 'content-type': TIPOS[extname(archivo)] ?? 'application/octet-stream' });
      respuesta.end(readFileSync(archivo));
    } catch {
      respuesta.writeHead(404).end();
    }
  });
  servidores.push(servidor);
  await new Promise<void>((listo) => servidor.listen(0, '127.0.0.1', listo));
  return `http://127.0.0.1:${(servidor.address() as { port: number }).port}${prefijo}`;
}

for (const { donde, prefijo } of PUBLICACIONES) {
  test(`portada, juego y enlace de sala cargan y se recargan ${donde}`, async ({ page }) => {
    const base = await servir(prefijo);
    const fallidas: string[] = [];
    await page.route(
      (url) => url.hostname !== '127.0.0.1',
      (ruta) => ruta.abort(),
    );
    page.on('response', (r) => {
      if (r.url().startsWith('http://127.0.0.1') && r.status() >= 400) fallidas.push(`${r.status()} ${r.url()}`);
    });

    const { 'content-security-policy': csp } = (await page.goto(base))!.headers();
    expect(csp ?? '').toBe(prefijo === '/' ? CABECERAS['Content-Security-Policy'] : '');
    await page.reload();
    await page.getByRole('link', { name: 'Jugar a ¡Zas!' }).click();
    await page.getByRole('button', { name: /Cada quien en su pantalla/ }).click();
    // En el build real las salas piden entrar; aquí Google está cortado.
    await expect(page.getByRole('heading', { name: 'Entra para jugar en salas' })).toBeVisible();
    expect(page.url()).toBe(`${base}zas/#salas`);
    await page.reload();
    await page.goto(`${base}zas/#sala=ABCDEF`);
    await page.reload();
    await expect(page.getByText('Después de entrar vuelves a la sala ABCDEF.')).toBeVisible();
    // Con los estilos aplicados el fondo deja de ser transparente.
    expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe('rgb(7, 6, 15)');

    // Los trozos diferidos (la escena 3D, el Worker) también resuelven desde la base.
    const archivos = readdirSync(join(carpeta, 'assets'));
    expect(archivos.some((a) => a.startsWith('escena-'))).toBe(true);
    for (const archivo of archivos) {
      expect((await page.request.get(`${base}assets/${archivo}`)).status(), archivo).toBe(200);
    }
    const escena = archivos.find((a) => a.startsWith('escena-') && a.endsWith('.js'))!;
    await page.evaluate((url) => import(url), `${base}assets/${escena}`);
    expect(fallidas).toEqual([]);
  });
}
