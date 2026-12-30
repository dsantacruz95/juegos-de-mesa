// Cada parada del camino, con la dirección y los toques que llevan a ella. Las salas son las de `falsos/servicios.ts`.
const boton = (p, name) => p.getByRole('button', { name, exact: true });

const crear = (p) => boton(p, 'Crear sala').click();
const abrir = async (p) => {
  await crear(p);
  await p.getByLabel('Título de la sala').fill('Los viernes');
  const rol = p.getByRole('radio', { name: /Voy a jugar|Sí, dame una cartilla/ });
  if (await rol.count()) await rol.check();
  const figura = p.getByRole('radio', { name: /^FULL/ });
  if (await figura.count()) await figura.check();
  await boton(p, 'Crear sala').click();
};
const abrirTablero = async (p) => {
  await crear(p);
  await p.getByLabel('Título de la sala').fill('Los viernes');
  await p.getByRole('radio', { name: 'Esta pantalla es el tablero' }).check();
  await boton(p, 'Crear sala').click();
};
const entrar = async (p) => {
  await p.getByLabel('Tu apodo').fill('Ana');
  await boton(p, 'Entrar').click();
};
const dentro = async (p) => {
  await entrar(p);
  await p.getByRole('heading', { name: /^Jugadores/ }).waitFor();
};

const deCadaJuego = (juego) => {
  // Con `ajena`, el banco cambia esta dirección por la de la sala antes de que la página la lea.
  const url = (q = '') => `${juego}/?${q}#salas`;
  return [
    [`${juego}-01-entrar`, url('cuenta=no')],
    [`${juego}-02-un-momento`, url('cuenta=nunca')],
    [`${juego}-03-lobby`, url('guardada=1')],
    [`${juego}-04-lobby-vacio`, url('lista=vacia')],
    [`${juego}-05-lobby-buscando`, url('lista=buscando')],
    [`${juego}-06-crear`, url(), crear],
    [`${juego}-07-creando`, url('abrir=nunca'), abrir],
    [`${juego}-08-con-codigo`, url(), (p) => boton(p, 'Entrar con código').click()],
    [`${juego}-09-con-enlace`, url('ajena=1')],
    [`${juego}-10-clave`, url('ajena=1&clave=secreta'), entrar],
    [`${juego}-11-entrando`, url('ajena=1&unirse=nunca'), entrar],
    [`${juego}-12-espera-sin-gente`, url(), abrir],
    [`${juego}-13-espera-lista`, url('entran=3'), abrir],
    [`${juego}-14-espera-invitado`, url('ajena=1&gente=3'), dentro],
    [`${juego}-15-cerrada`, url('ajena=1&gente=3'), async (p) => {
      await dentro(p);
      await p.evaluate(() => window.pantallas.ajena.cerrar());
    }],
    [`${juego}-16-expulsado`, url('ajena=1&gente=3'), async (p) => {
      await dentro(p);
      await p.evaluate(() => {
        const { ajena } = window.pantallas;
        ajena.expulsar(ajena.vista().estado.jugadores.find((j) => j.apodo === 'Ana').id);
      });
    }],
    [`${juego}-17-no-existe`, `${juego}/#sala=ZZZZZZ`, entrar],
    [`${juego}-18-sin-red`, url('ajena=1&unirse=falla'), entrar],
    [`${juego}-19-pausa`, url('ajena=1&gente=3'), async (p) => {
      await dentro(p);
      await p.evaluate(() => window.pantallas.red.ausentar('K7PQ2M', true));
      await p.waitForTimeout(6_500);
    }],
    [`${juego}-20-retomando`, `${juego}/?tomar=nunca#sala=K7PQ2M&retomar=1`],
  ];
};

export const PARADAS = [
  ['portada', ''],
  ['privacidad', 'privacidad/'],
  ['zas-00-modos', 'zas/'],
  ['ludo-00-modos', 'ludo/'],
  ['impostor-01', 'impostor/'],
  ...['zas', 'bichos', 'bingo', 'ludo', 'ocho-locos', 'trivia'].flatMap(deCadaJuego),
  ['bichos-21-tablero', 'bichos/?entran=3#salas', abrirTablero],
  ['ludo-21-tablero', 'ludo/?entran=3#salas', abrirTablero],
  ['ocho-locos-21-tablero', 'ocho-locos/?entran=3#salas', abrirTablero],
  ['trivia-21-tablero', 'trivia/?entran=3#salas', abrirTablero],
  ['bichos-22-llena', 'bichos/?ajena=1&gente=6', entrar],
  ...['zas', 'bingo'].map((juego) => [`${juego}-23-final`, `tests/pantallas/identidades.html?juego=${juego}&ver=final`]),
  ...['ludo', 'ocholocos'].flatMap((juego) => {
    const final = `tests/pantallas/identidades.html?juego=${juego}&ver=final`;
    return [
      [`${juego}-23-final`, final],
      // Con las reglas de la próxima a la vista, donde se cambian desde aquí.
      [`${juego}-24-final-parejas`, `${final}&parejas`, async (p) => {
        const reglas = p.getByText('Cambiar reglas', { exact: true });
        await p.locator('h1').waitFor();
        if (await reglas.count()) await reglas.click();
      }],
      [`${juego}-25-final-invitado`, `${final}&invitado`],
    ];
  }),
];

const COLORES = ['#0f766e', '#9d174d', '#6d28d9', '#b45309', '#1d4ed8', '#4d7c0f'];
/** La foto de Google, dibujada aquí: nada sale del equipo. */
export function fotoSimulada(ruta) {
  const id = new URL(ruta.request().url()).pathname.split('/').at(-1);
  const color = COLORES[[...id].reduce((suma, c) => suma + c.charCodeAt(0), 0) % COLORES.length];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="${color}"/><circle cx="32" cy="25" r="12" fill="#fde68a"/><path d="M10 64c2-18 12-24 22-24s20 6 22 24z" fill="#fde68a"/></svg>`;
  return ruta.fulfill({ contentType: 'image/svg+xml', body: svg });
}
