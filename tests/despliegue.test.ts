// Lo que no debe romperse de la publicación. No hay lector de YAML: se comprueba sobre el texto.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const leer = (ruta: string) => readFileSync(new URL(`../${ruta}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const flujo = leer('.github/workflows/deploy.yml');
const cabeceras = leer('public/_headers');

/** El texto de un job: desde su nombre hasta el siguiente. */
const job = (nombre: string) => flujo.split(`\n  ${nombre}:\n`)[1]?.split(/\n  [a-z]+:\n/)[0] ?? '';
/** Las cabeceras de una regla de `_headers`. */
const regla = (ruta: string) => `\n${cabeceras}`.split(`\n${ruta}\n`)[1]?.split(/\n(?=\S)/)[0] ?? '';

describe('publicación', () => {
  it('GitHub Pages y la producción de Cloudflare salen solo de main', () => {
    expect(job('deploy')).toContain("if: github.ref == 'refs/heads/main'\n");
    expect(job('cloudflare')).toContain("RAMA: ${{ github.ref == 'refs/heads/main' && 'main' || 'prueba' }}");
    expect(job('cloudflare')).toContain('--branch="$RAMA"');
    // Con otra rama de producción, las de prueba saldrían al público.
    expect(job('cloudflare')).toContain('--production-branch=main');
    expect(job('cloudflare')).toMatch(/if: .*github\.ref == 'refs\/heads\/main' \|\| startsWith\(github\.ref, 'refs\/heads\/feature\/'\)\)\n/);
    expect(flujo.match(/pages deploy /g)).toHaveLength(1);
  });

  it('publica después de las pruebas y el build, y sin reconstruir', () => {
    expect(job('cloudflare')).toContain('needs: [pruebas, build]\n');
    // La dirección vieja lleva a la nueva: solo si la nueva se publicó.
    expect(job('deploy')).toContain('needs: [pruebas, build, cloudflare]\n');
    for (const nombre of ['deploy', 'cloudflare']) {
      expect(job(nombre)).not.toMatch(/always\(\)|!cancelled\(\)|npm run|npm ci/);
    }
    expect(flujo.match(/npm run build/g)).toHaveLength(1);
    expect(flujo).not.toContain('continue-on-error');
  });

  it('GitHub Pages solo recibe las páginas que llevan a la dirección nueva', () => {
    expect(job('build')).toContain('node mudanza.mjs dist mudanza "$SITIO"\n');
    expect(job('build')).toMatch(/upload-pages-artifact@v\d+\n +with: \{ path: mudanza \}/);
  });

  it('la matriz corre las 22 suites, y todas existen', () => {
    const suites = job('pruebas')
      .match(/prueba: \[(.*)\]/)![1]!
      .split(',')
      .map((s) => s.trim().replace(/'/g, ''));
    expect(new Set(suites).size).toBe(22);
    const { scripts } = JSON.parse(leer('package.json')) as { scripts: Record<string, string> };
    for (const suite of suites) expect(scripts, suite).toHaveProperty([suite]);
  });

  it('no lleva tokens escritos: solo salen de los secretos', () => {
    const usos = flujo.match(/^ *CLOUDFLARE_(API_TOKEN|ACCOUNT_ID):.*$/gm)!;
    expect(usos.length).toBeGreaterThan(0);
    for (const uso of usos) expect(uso).toMatch(/(CLOUDFLARE_\w+): \$\{\{ secrets\.\1 \}\}$/);
    // Un token o un ID de cuenta pegados serían una cadena larga de letras y números.
    expect(flujo).not.toMatch(/(?<![\w-])(?=[\w-]*\d)[A-Za-z0-9_-]{32,}(?![\w-])/);
  });

  it('wrangler va con versión fija', () => {
    expect(flujo).toMatch(/WRANGLER: wrangler@\d+\.\d+\.\d+\n/);
  });
});

describe('cabeceras', () => {
  it('solo /assets tiene caché larga', () => {
    expect(regla('/assets/*')).toMatch(/Cache-Control: public, max-age=\d{7,}, immutable/);
    expect(cabeceras.match(/Cache-Control:/g)).toHaveLength(1);
  });

  it('deja abrir la ventana de Google y no deja enmarcar el sitio', () => {
    expect(regla('/*')).toContain('Cross-Origin-Opener-Policy: same-origin-allow-popups');
    expect(regla('/*')).toContain("frame-ancestors 'none'");
    expect(cabeceras).not.toContain('Cross-Origin-Embedder-Policy');
  });

  it('no bloquea lo que la web usa', () => {
    const permisos = regla('/*').match(/Permissions-Policy: (.*)/)![1]!;
    expect(permisos).not.toMatch(/wake-lock|web-share|clipboard|fullscreen/);
  });
});
