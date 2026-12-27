// Las dos versiones conviven: el sitio de ¡Zas! ya publicado no se rompe ante una sala de BICHOS.
import * as v from 'valibot';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { CATEGORIAS } from '../src/juegos/zas/categorias';
import { crearAnfitrion as crearZas } from '../src/sala/anfitrion';
import { Cliente as ClienteZas } from '../src/sala/cliente';
import { RedMemoria } from '../src/sala/transporte/memoria';
import { UBICACIONES } from '../src/sala/ubicacion';
import { abrir, invitar } from './bichos-apoyo';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

const pasar = () => vi.advanceTimersByTimeAsync(300);

// Copia literal del esquema de anuncio que ya está publicado: no se importa para que no cambie con él.
const AnuncioPublicado = v.strictObject({
  t: v.pipe(v.string(), v.maxLength(60)),
  u: v.picklist(UBICACIONES),
  n: v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(8)),
  e: v.picklist(['esperando', 'jugando']),
  k: v.boolean(),
  ts: v.pipe(v.number(), v.finite()),
});

it('el sitio publicado descarta un anuncio de BICHOS', () => {
  const deZas = { t: 'Sala', u: 'PE', n: 1, e: 'esperando', k: false, ts: 1 };
  expect(v.safeParse(AnuncioPublicado, deZas).success).toBe(true);
  for (const n of [0, 1, 6]) {
    expect(v.safeParse(AnuncioPublicado, { ...deZas, n, j: 'bichos' }).success).toBe(false);
  }
});

it('un hola de ¡Zas! recibe exactamente el rechazo de versión', async () => {
  const red = new RedMemoria();
  const tablero = await abrir(red);
  const promesa = red.transporte().unirse(tablero.codigo, new AbortController().signal);
  await pasar();
  const enlace = await promesa;
  const recibidos: string[] = [];
  let cerrado = false;
  enlace.alRecibir((t) => recibidos.push(t));
  enlace.alCerrar(() => (cerrado = true));
  enlace.enviar(JSON.stringify({ tipo: 'hola', v: 2, apodo: 'Ana', secreto: 'a'.repeat(32) }));
  await pasar();
  expect(recibidos).toEqual(['{"tipo":"rechazo","motivo":"version"}']);
  expect(cerrado).toBe(true);
  tablero.cerrar();
});

it('cada cliente entiende el rechazo del otro juego', async () => {
  const red = new RedMemoria();
  const tablero = await abrir(red);
  const zas = await crearZas({
    transport: red.transporte(),
    categorias: CATEGORIAS,
    apodo: 'Ana',
    titulo: 'Sala',
    ubicacion: 'PE',
    enLobby: true,
    ahora: Date.now,
    fecha: Date.now,
  });
  const deZas = new ClienteZas({ transport: red.transporte(), codigo: tablero.codigo, apodo: 'Beto', ahora: Date.now });
  const deBichos = invitar(red, zas.codigo, 'Caro');
  await pasar();
  for (const cliente of [deZas, deBichos]) {
    expect(cliente.vista()).toMatchObject({ situacion: 'rechazado', rechazo: { motivo: 'version' } });
    cliente.salir();
  }
  tablero.cerrar();
  zas.cerrar();
});
