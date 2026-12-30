// BINGO con la sala llena, por el adaptador real y contra los emuladores.
import { get, goOffline, ref } from 'firebase/database';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { objetivoDe, tiene } from '../../src/juegos/bingo/motor';
import { crearAnfitrion, tomarAnfitrion, type Anfitrion } from '../../src/juegos/bingo/red/anfitrion';
import { Cliente } from '../../src/juegos/bingo/red/cliente';
import type { Sesion } from '../../src/sala/firebase/sesion';
import { crearTransporteFirebase } from '../../src/sala/transporte/firebase';
import type { TransporteConRelevo } from '../../src/sala/transporte/tipos';
import { fugas } from '../bingo-apoyo';
import { cerrarSesiones, dormir, hasta, limpiar, nuevaSesion } from './apoyo';

const abiertos: (() => void)[] = [];
beforeAll(limpiar);
afterAll(async () => {
  for (const cerrar of abiertos) cerrar();
  await cerrarSesiones();
});

const via = (sesion: Sesion) => crearTransporteFirebase(async () => sesion);

/** Un invitado que anota todo lo que le llega, también al reconectar. */
function invitado(sesion: Sesion, codigo: string, apodo: string) {
  const textos: string[] = [];
  const real = via(sesion);
  const espiado: TransporteConRelevo = {
    ...real,
    unirse: async (c, corte) => {
      const enlace = await real.unirse(c, corte);
      // Uno a uno: el enlace es un objeto con métodos propios y `relevo` cambia.
      return {
        identidad: enlace.identidad,
        get relevo() {
          return enlace.relevo;
        },
        enviar: (t) => enlace.enviar(t),
        alRecibir: (f) => enlace.alRecibir((t) => (textos.push(t), f(t))),
        alCerrar: (f) => enlace.alCerrar(f),
        cerrar: () => enlace.cerrar(),
      };
    },
  };
  const cliente = new Cliente({
    transport: espiado,
    codigo,
    apodo,
    dirigir: () => tomarAnfitrion(codigo, { transport: via(sesion) }),
  });
  abiertos.push(() => {
    (cliente.vista().anfitrion as Anfitrion | null)?.cerrar();
    cliente.salir();
  });
  return { sesion, cliente, textos };
}
type Invitado = ReturnType<typeof invitado>;

/** Las listas de números de cartilla propia que este recibió. */
const recibidas = (textos: readonly string[]) =>
  textos.flatMap((t) => {
    const m = JSON.parse(t) as { estado?: { mia?: { cartilla: { numeros: number[] } } }; mia?: { cartilla: { numeros: number[] } } };
    const mia = m.estado?.mia ?? m.mia;
    return mia ? [String(mia.cartilla.numeros)] : [];
  });

it('20 jugadores entran a la vez, nadie recibe lo ajeno y otro puede seguir cantando', { timeout: 240_000 }, async () => {
  const delCantador = await nuevaSesion();
  const cantador = await crearAnfitrion({
    transport: via(delCantador),
    objetivo: objetivoDe('full'),
    apodo: null,
    titulo: 'Bingo de prueba',
    ubicacion: 'PE',
    enLobby: false,
  });
  abiertos.push(() => cantador.cerrar());
  const sesiones: Sesion[] = [];
  for (let i = 0; i < 20; i++) sesiones.push(await nuevaSesion());
  const gente: Invitado[] = sesiones.map((s, i) => invitado(s, cantador.codigo, `Jugador${i}`));
  await hasta(() => gente.every((g) => g.cliente.vista().situacion === 'dentro'), 'entran los veinte', 60_000);
  expect(cantador.estado().jugadores).toHaveLength(20);

  expect(cantador.iniciar()).toBeNull();
  const { id } = cantador.estado().partida!;
  await hasta(() => gente.every((g) => g.cliente.vista().estado!.partida?.fase === 'jugando'), 'todos en partida');
  // Ni cartillas repetidas, ni listas de números que no sean la propia.
  const cartillas = gente.map((g) => g.cliente.vista().estado!.mia!.cartilla.numeros);
  expect(new Set(cartillas.map((c) => String([...c].sort((a, b) => a - b)))).size).toBe(20);

  const sacar = async (quien: Anfitrion, van: number) => {
    await hasta(() => quien.cabina().sacarDesde <= quien.tiempoAnfitrion(), 'ya se puede sacar');
    expect(quien.sacar(id, van)).toBeNull();
  };
  const alDia = (van: number) => gente.every((g) => g.cliente.vista().estado?.partida?.van === van);
  for (let van = 0; van < 6; van++) {
    await sacar(cantador, van);
    await hasta(() => alDia(van + 1), 'llega la bolilla');
    const bolilla = cantador.estado().partida!.bolilla!;
    for (const g of gente) {
      if (g.cliente.vista().estado!.mia!.cartilla.numeros.includes(bolilla)) g.cliente.marcar(id, bolilla);
    }
  }

  const comprobarSecreto = (quienes: Invitado[]) => {
    for (const g of quienes) {
      expect(fugas(g.textos)).toEqual([]);
      const suya = String(g.cliente.vista().estado!.mia!.cartilla.numeros);
      expect(new Set(recibidas(g.textos))).toEqual(new Set([suya]));
    }
  };
  comprobarSecreto(gente);
  // Sentado y todo, mientras alguien dirige no lee ni la copia ni las bandejas.
  const ajeno = sesiones[1]!;
  for (const ruta of [`guardadas/${cantador.codigo}`, `haciaInvitado/${cantador.codigo}/${sesiones[0]!.uid}`]) {
    await expect(get(ref(ajeno.db, ruta))).rejects.toThrow(/permission denied/i);
  }

  const salidas = [...cantador.cabina().salidas];
  // Una marca que sigue en camino llega a la copia antes que a su pantalla: se espera a que las vean todos.
  const marcadas = ({ cliente }: Invitado) => {
    const { cartilla, marcas } = cliente.vista().estado!.mia!;
    return cartilla.numeros.every((n, i) => !salidas.includes(n) || tiene(marcas, i));
  };
  await hasta(() => gente.every(marcadas), 'llegan todas las marcas');
  const sucesor = gente[3]!;
  const restantes = gente.filter((g) => g !== sucesor);
  const suya = sucesor.cliente.vista().estado!.mia!;
  goOffline(delCantador.db);
  await hasta(() => !!sucesor.cliente.vista().puedeDirigir, 'se le puede preguntar', 90_000);
  await dormir(3_000);
  // Se pregunta: nadie pasa a cantar sin aceptarlo.
  expect(gente.every((g) => !g.cliente.vista().anfitrion)).toBe(true);
  await sucesor.cliente.dirigir();
  await hasta(() => !!sucesor.cliente.vista().anfitrion, 'toma el mando', 60_000);
  const nuevo = sucesor.cliente.vista().anfitrion as Anfitrion;
  expect(nuevo.cabina().salidas).toEqual(salidas);
  expect(nuevo.estado().mia).toEqual(suya);

  await hasta(() => restantes.every((g) => g.cliente.vista().situacion === 'dentro') && nuevo.vista().faltan.length === 0, 'vuelven los demás', 60_000);
  await sacar(nuevo, 6);
  await hasta(() => restantes.every((g) => g.cliente.vista().estado?.partida?.van === 7), 'sigue la partida', 60_000);
  comprobarSecreto(restantes);
});
