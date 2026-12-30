// Las salas, en la memoria de esta página: el núcleo real, sin red. Reemplaza a `src/ui/servicios.ts`.
// lista=vacia|buscando|caida: el lobby · abrir=nunca|falla|luego: al crear (`luego` espera a `pantallas.abrir()`) · unirse=nunca|falla: al entrar
// guardada=1: hay una sala propia que retomar · entran=3&cada=500: gente que llega a la sala que se cree
// ajena=1: Beto ya creó una sala y la dirección apunta a ella, con &gente=2, &clave=secreta, &tablero=1
import type { AnuncioSala, EstadoServicio } from '../../../src/sala/directorio/tipos';
import { RedMemoria } from '../../../src/sala/transporte/memoria';
import type { TransporteConRelevo } from '../../../src/sala/transporte/tipos';

const q = new URLSearchParams(location.search);
const juego = location.pathname.split('/').at(-2)!;
const nunca = new Promise<never>(() => {});
export const GENTE = ['Beto', 'Caro', 'Dani', 'Eli', 'Fito', 'Gina', 'Hugo'];
const fotoDe = (apodo: string, i: number) => (i % 3 === 2 ? undefined : `https://lh3.googleusercontent.com/a/${apodo}`);

const red = new RedMemoria({ retraso: () => 20 });
const propio = red.transporte('yo');

const nombreDeSala = (i: number) => ['Los viernes', 'Casa de la abuela', 'Solo primos', 'Oficina, piso 3', 'La revancha', 'Un título bien largo de sala'][i]!;
const SALAS: AnuncioSala[] = [
  { codigo: 'K7PQ2M', titulo: nombreDeSala(0), ubicacion: 'PE', jugadores: 3, fase: 'esperando', conClave: false, juego: 'bichos', expansion: true },
  { codigo: 'ABCDEF', titulo: nombreDeSala(1), ubicacion: 'PE', jugadores: 5, fase: 'esperando', conClave: true },
  { codigo: 'GHJKLM', titulo: nombreDeSala(2), ubicacion: 'MX', jugadores: 12, fase: 'jugando', conClave: false, juego: 'bingo' },
  { codigo: 'NPQRST', titulo: nombreDeSala(3), ubicacion: 'CO', jugadores: 6, fase: 'jugando', conClave: false, juego: 'bichos' },
  { codigo: 'UVWXYZ', titulo: nombreDeSala(4), ubicacion: 'PE', jugadores: 2, fase: 'jugando', conClave: false, enPausa: true },
  { codigo: '234567', titulo: nombreDeSala(5), ubicacion: 'PE', jugadores: 1, fase: 'esperando', conClave: false, juego: 'bingo' },
];

export const directorio = {
  observar(f: (salas: AnuncioSala[], servicio: EstadoServicio) => void) {
    const caso = q.get('lista');
    if (caso === 'caida') f([], 'caido');
    else if (caso !== 'buscando') f(caso === 'vacia' ? [] : SALAS, 'activo');
    return () => {};
  },
  publicar: () => ({ actualizar() {}, retirar() {}, abandonar() {}, alCambiar: (f: (si: boolean) => void) => f(true) }),
};

export const metricas = { enVivo: () => nunca, retirar: () => nunca, fichaDe: () => nunca, abrir: () => nunca, cerrar: () => nunca };

const clientes: { salir(): void; alVolver(): void }[] = [];
async function sentar(codigo: string, i: number, clave?: string) {
  const apodo = GENTE[i]!;
  const { Cliente } =
    juego === 'zas'
      ? await import('../../../src/sala/cliente')
      : juego === 'bichos'
        ? await import('../../../src/juegos/bichos/red/cliente')
        : juego === 'ludo'
          ? await import('../../../src/juegos/ludo/red/cliente')
          : juego === 'ocho-locos'
            ? await import('../../../src/juegos/ocho-locos/red/cliente')
            : juego === 'trivia'
              ? await import('../../../src/juegos/trivia/red/cliente')
              : await import('../../../src/juegos/bingo/red/cliente');
  clientes.push(new Cliente({ transport: red.transporte(apodo), codigo, apodo, foto: fotoDe(apodo, i), clave }));
}

export const transporte: TransporteConRelevo = {
  ...propio,
  abrir: async (codigo) => {
    if (q.get('abrir') === 'nunca') return nunca;
    if (q.get('abrir') === 'falla') throw 'senalizacion_caida';
    if (q.get('abrir') === 'luego') await new Promise<void>((abrir) => Object.assign((window as unknown as { pantallas: object }).pantallas, { abrir }));
    const sala = await propio.abrir(codigo);
    const cada = Number(q.get('cada') ?? 0);
    for (let i = 0; i < Number(q.get('entran') ?? 0); i++) setTimeout(() => void sentar(codigo, i), 300 + i * cada);
    return sala;
  },
  unirse: (codigo, corte) => (q.get('unirse') === 'nunca' ? nunca : q.get('unirse') === 'falla' ? Promise.reject('sin_conexion') : propio.unirse(codigo, corte)),
  tomar: (codigo) => (q.get('tomar') === 'nunca' ? nunca : propio.tomar(codigo)),
  guardada: async () => (q.has('guardada') ? { codigo: 'K7PQ2M', hasta: Date.now() + 2_400_000 } : null),
  descartar: async () => {},
};
export const soltarConexion = () => {};
export const recuperarConexion = () => {};
export const borrarMiCuenta = async () => {};

/** La sala de otra persona, lista antes de pintar nada. */
async function crearAjena() {
  const comunes = {
    transport: red.transporte('Beto'),
    apodo: q.has('tablero') ? null : 'Beto',
    foto: fotoDe('Beto', 0),
    titulo: 'Los viernes',
    ubicacion: 'PE' as const,
    clave: q.get('clave') ?? undefined,
    enLobby: true,
    generarCodigo: () => 'K7PQ2M',
  };
  if (juego === 'zas') {
    const [{ crearAnfitrion }, { CATEGORIAS }] = await Promise.all([import('../../../src/sala/anfitrion'), import('../../../src/juegos/zas/categorias')]);
    return crearAnfitrion({ ...comunes, apodo: 'Beto', categorias: CATEGORIAS });
  }
  if (juego === 'bichos') {
    const { crearAnfitrion } = await import('../../../src/juegos/bichos/red/anfitrion');
    return crearAnfitrion({ ...comunes, segundos: 60, mazoCon: { expansion: true, viti: true } });
  }
  if (juego === 'ludo') {
    const { crearAnfitrion } = await import('../../../src/juegos/ludo/red/anfitrion');
    return crearAnfitrion({ ...comunes, opciones: { modo: 'todos', largo: 'rapido', segundos: 15 } });
  }
  if (juego === 'ocho-locos') {
    const { crearAnfitrion } = await import('../../../src/juegos/ocho-locos/red/anfitrion');
    return crearAnfitrion(comunes);
  }
  if (juego === 'trivia') {
    const [{ crearAnfitrion }, { DE_SIEMPRE }] = await Promise.all([import('../../../src/juegos/trivia/red/anfitrion'), import('../../../src/juegos/trivia/motor')]);
    return crearAnfitrion({ ...comunes, opciones: DE_SIEMPRE });
  }
  const [{ crearAnfitrion }, { objetivoDe }] = await Promise.all([import('../../../src/juegos/bingo/red/anfitrion'), import('../../../src/juegos/bingo/motor')]);
  return crearAnfitrion({ ...comunes, objetivo: objetivoDe('full') });
}

const ajena = q.has('ajena') ? await crearAjena() : null;
if (ajena) {
  for (let i = 1; i < Number(q.get('gente') ?? 1); i++) await sentar(ajena.codigo, i, q.get('clave') ?? undefined);
  history.replaceState(null, '', `${location.pathname}${location.search}#sala=${ajena.codigo}`);
}

/** Lo que las pruebas provocan desde fuera. */
Object.assign(window, { pantallas: { red, ajena, sentar, clientes } });
