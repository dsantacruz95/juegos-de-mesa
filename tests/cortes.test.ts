// La sala del anfitrión ante cortes en los que la base deja promesas sin terminar.
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { Sesion } from '../src/sala/firebase/sesion';
import { crearTransporteFirebase } from '../src/sala/transporte/firebase';

const base = vi.hoisted(() => ({
  oyentes: new Map<string, (s: unknown) => void>(),
  /** Con esto activo, registrar las limpiezas al desconectar no termina nunca. */
  colgada: false,
  /** El mando con el que se creó la sala: solo quien lo conserva la recupera. */
  mando: '',
}));

vi.mock('firebase/database', () => {
  const foto = (valor: unknown) => ({ val: () => valor, exists: () => valor != null });
  const registrar = () => (base.colgada ? new Promise(() => {}) : Promise.resolve());
  return {
    ref: (_db: unknown, ruta = '') => ruta,
    serverTimestamp: () => 0,
    // La sala solo existe una vez creada.
    get: async (ruta: string) => {
      if (ruta.endsWith('/mando')) return foto(base.mando);
      return foto(ruta === 'salas/AAAAAA' && base.mando ? { mando: base.mando } : null);
    },
    set: async () => {},
    update: async (_ruta: string, cambios: Record<string, { mando?: string } | null>) => {
      base.mando = cambios['salas/AAAAAA']?.mando ?? base.mando;
    },
    remove: async () => {},
    onDisconnect: () => ({ set: registrar, update: registrar, remove: registrar, cancel: async () => {} }),
    onValue: (ruta: string, f: (s: unknown) => void) => {
      if (ruta === '.info/serverTimeOffset') f(foto(0));
      else base.oyentes.set(ruta, f);
      return () => base.oyentes.delete(ruta);
    },
  };
});

const conectar = (si: boolean) => base.oyentes.get('.info/connected')!({ val: () => si });
const transporte = () => crearTransporteFirebase(async () => ({ db: {}, uid: 'ana' }) as unknown as Sesion);

beforeEach(() => {
  vi.useFakeTimers();
  base.oyentes.clear();
  base.colgada = false;
  base.mando = '';
});
afterEach(() => vi.useRealTimers());

/** `entrar` espera la primera señal de conexión. */
async function abrir() {
  const promesa = transporte().abrir('AAAAAA');
  await vi.advanceTimersByTimeAsync(0);
  conectar(true);
  return promesa;
}

async function sala() {
  const anfitrionaje = await abrir();
  const senal: boolean[] = [];
  anfitrionaje.alCambiarSenal((a) => senal.push(a));
  conectar(true);
  return senal;
}

it('un corte a mitad de la recuperación no impide la siguiente', async () => {
  const senal = await sala();
  conectar(false);
  base.colgada = true;
  conectar(true);
  await vi.advanceTimersByTimeAsync(100);
  conectar(false);
  base.colgada = false;
  conectar(true);
  await vi.advanceTimersByTimeAsync(100);
  expect(senal).toEqual([false, true]);
});

it('si la base no contesta sin llegar a cortarse, se insiste', async () => {
  const senal = await sala();
  conectar(false);
  base.colgada = true;
  conectar(true);
  await vi.advanceTimersByTimeAsync(10_000);
  base.colgada = false;
  await vi.advanceTimersByTimeAsync(20_000);
  expect(senal).toEqual([false, true]);
});

it('si el servidor nota tarde un corte viejo, la señal baja antes de recuperar la sala', async () => {
  const senal = await sala();
  base.oyentes.get('salas/AAAAAA/caida')!({ val: () => 1, exists: () => true });
  await vi.advanceTimersByTimeAsync(100);
  expect(senal).toEqual([false, true]);
});

it('crear la sala no se queda esperando para siempre', async () => {
  base.colgada = true;
  const resultado = abrir().then(
    () => 'abierta',
    (fallo) => fallo,
  );
  await vi.advanceTimersByTimeAsync(60_000);
  expect(await resultado).toBe('senalizacion_caida');
});
