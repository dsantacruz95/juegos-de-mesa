// La expansión: cartas nuevas, jugadas de varios pasos, la carta en el aire y la Burbuja.
import * as v from 'valibot';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  aplicar,
  avanzar,
  jugadasValidas,
  type Accion,
  type CartaId,
  type EstadoBichos,
  type Objetivo,
} from '../src/juegos/bichos/motor';
import { tomarAnfitrion, type Anfitrion } from '../src/juegos/bichos/red/anfitrion';
import { Cliente } from '../src/juegos/bichos/red/cliente';
import { Guardado } from '../src/juegos/bichos/red/mensajes';
import { aValor, leerAnuncios } from '../src/sala/directorio/esquema';
import { anuncioDe } from '../src/sala/publicacion';
import { RedMemoria } from '../src/sala/transporte/memoria';
import {
  abrir,
  comprobarCartas,
  contexto,
  cuerpoDe,
  descarteDe,
  enMano,
  manoDe,
  montar,
  motorDe,
  nombreDe,
  organoDe,
  type Montaje,
} from './bichos-apoyo';

const exp = (m: Montaje) => montar({ expansion: true, ...m });

type SinTurno =
  | { tipo: 'jugar'; carta: CartaId; objetivo?: Objetivo }
  | { tipo: 'descartar'; cartas: CartaId[] }
  | { tipo: 'frenar' }
  | { tipo: 'terminar' };

const intentar = (e: EstadoBichos, jugadorId: string, accion: SinTurno, ahora = 0) =>
  aplicar(e, { ...accion, jugadorId, turnoId: e.partida!.turno!.id } as Accion, contexto(ahora));

function hacer(e: EstadoBichos, jugadorId: string, accion: SinTurno, ahora = 0): EstadoBichos {
  const r = intentar(e, jugadorId, accion, ahora);
  expect(r.negado).toBeNull();
  if (r.estado.partida) {
    comprobarCartas(r.estado);
    // Lo que se llega a guardar siempre se puede volver a leer.
    expect(v.parse(Guardado, JSON.parse(JSON.stringify(r.estado)))).toEqual(r.estado);
  }
  return r.estado;
}

const deTurno = (e: EstadoBichos) => e.partida!.turno!.jugadorId;
const jugar = (e: EstadoBichos, nombre: string, objetivo?: Objetivo, ahora = 0) =>
  hacer(e, deTurno(e), { tipo: 'jugar', carta: enMano(e, deTurno(e), nombre), objetivo }, ahora);
const frenar = (e: EstadoBichos, quien: string) => hacer(e, quien, { tipo: 'frenar' });
/** Deja que se cierre la ventana, sin que el salto de reloj cuente como suspensión. */
const cerrarVentana = (e: EstadoBichos) => {
  const limite = e.partida!.aire!.limite;
  const despues = structuredClone(e);
  despues.privado.revisado = limite;
  return avanzar(despues, contexto(limite + 500));
};

const opciones = (e: EstadoBichos, id: string, carta: CartaId) =>
  jugadasValidas(
    e.partida!.puestos.map((p) => ({ ...p, cartas: e.privado.manos[p.id]!.length })),
    id,
    carta,
    e.partida!,
  );
const sucesos = (e: EstadoBichos) => e.sucesos.map((s) => s.tipo);

describe('cartas nuevas', () => {
  it('el Riñón robot no admite bichos ni medicinas, tampoco multicolor; sí se roba', () => {
    const e = exp({ cuerpos: { B: [['Og']] }, manos: { A: ['Bm', 'Bm+', 'ladron'] } });
    for (const nombre of ['Bm', 'Bm+']) expect(opciones(e, 'A', enMano(e, 'A', nombre))).toEqual({ tipo: 'ninguna' });
    expect(opciones(e, 'A', enMano(e, 'A', 'ladron'))).toEqual({ tipo: 'organo', organos: [organoDe(e, 'B', 'Og')] });
    const propio = exp({ cuerpos: { A: [['Og']] }, manos: { A: ['Mm', 'Mm+'] } });
    for (const nombre of ['Mm', 'Mm+']) expect(opciones(propio, 'A', enMano(propio, 'A', nombre))).toEqual({ tipo: 'ninguna' });
  });

  it('a un bicho mutante solo lo cura una megamedicina', () => {
    const e = exp({ cuerpos: { A: [['Or', 'Br+']] }, manos: { A: ['Mr', 'Mr+', 'Mm'] } });
    expect(opciones(e, 'A', enMano(e, 'A', 'Mr'))).toEqual({ tipo: 'ninguna' });
    expect(opciones(e, 'A', enMano(e, 'A', 'Mm'))).toEqual({ tipo: 'ninguna' });
    const despues = jugar(e, 'Mr+', { organo: organoDe(e, 'A', 'Or') });
    expect(cuerpoDe(despues, 'A')).toEqual([['Or']]);
    expect(despues.sucesos.at(-1)).toMatchObject({ tipo: 'medicina', efecto: 'cura', fuerte: true });
  });

  it.each([
    ['libre', ['Or']],
    ['vacunado', ['Or', 'Mr']],
  ])('una megamedicina deja inmune un órgano %s', (_, pila) => {
    const e = exp({ cuerpos: { A: [pila] }, manos: { A: ['Mr+'], B: ['Br', 'Br+', 'ladron'] } });
    const despues = jugar(e, 'Mr+', { organo: organoDe(e, 'A', 'Or') });
    expect(despues.sucesos.at(-1)).toMatchObject({ efecto: 'inmuniza' });
    for (const nombre of ['Br', 'Br+', 'ladron']) {
      expect(opciones(despues, 'B', enMano(despues, 'B', nombre))).toEqual({ tipo: 'ninguna' });
    }
  });

  it('Al frasco saca el bicho del juego, también el mutante', () => {
    const e = exp({ cuerpos: { A: [['Or', 'Br+']] }, manos: { A: ['frasco'] } });
    const despues = jugar(e, 'frasco', { organo: organoDe(e, 'A', 'Or') });
    expect(cuerpoDe(despues, 'A')).toEqual([['Or']]);
    expect(despues.partida!.fuera.map(nombreDe)).toEqual(['Br+']);
    expect(descarteDe(despues)).toEqual(['frasco']);
  });

  it('con seis órganos posibles se gana con cuatro sanos', () => {
    const e = exp({ cuerpos: { A: [['Or'], ['Ov'], ['Oa', 'Ba'], ['Oy', 'By'], ['Om']] }, manos: { A: ['Og'] } });
    expect(jugar(e, 'Og').partida).toMatchObject({ fase: 'finPartida', ganadores: ['A'] });
  });

  it('la Burbuja no se juega en el turno propio, pero se puede descartar', () => {
    const e = exp({ manos: { A: ['burbuja'] } });
    expect(opciones(e, 'A', enMano(e, 'A', 'burbuja'))).toEqual({ tipo: 'ninguna' });
    hacer(e, 'A', { tipo: 'descartar', cartas: [enMano(e, 'A', 'burbuja')] });
  });
});

describe('Cafecito', () => {
  const mesa = () => exp({ manos: { A: ['cafecito', 'Or', 'Ov'], B: ['Br'], C: ['Bv'] }, mazo: ['Oa', 'Oy', 'Om'] });

  it('deja jugar dos cartas más, una por una, y luego roba', () => {
    let e = jugar(mesa(), 'cafecito');
    const primero = e.partida!.turno!.id;
    expect(e.partida!.paso).toEqual({ tipo: 'extra', quedan: 2 });
    expect(manoDe(e, 'A')).toEqual(['Or', 'Ov']);
    e = jugar(e, 'Or');
    expect(e.partida!.paso).toEqual({ tipo: 'extra', quedan: 1 });
    expect(e.partida!.turno!.id).toBeGreaterThan(primero);
    e = jugar(e, 'Ov');
    expect(e.partida).toMatchObject({ paso: null, turno: { jugadorId: 'B' } });
    expect(manoDe(e, 'A')).toHaveLength(3);
  });

  it('se puede terminar antes; dentro no se descarta ni se encadena', () => {
    const e = jugar(exp({ manos: { A: ['cafecito', 'cafecito', 'trueque'], B: ['Br'] } }), 'cafecito');
    for (const nombre of ['cafecito', 'trueque']) {
      expect(opciones(e, 'A', enMano(e, 'A', nombre))).toEqual({ tipo: 'ninguna' });
    }
    expect(intentar(e, 'A', { tipo: 'descartar', cartas: [enMano(e, 'A', 'trueque')] }).negado).toBe('jugada_invalida');
    const despues = hacer(e, 'A', { tipo: 'terminar' });
    expect(despues.partida).toMatchObject({ paso: null, turno: { jugadorId: 'B' } });
    expect(manoDe(despues, 'A')).toContain('trueque');
  });

  it('fuera de un paso no hay nada que terminar', () => {
    expect(intentar(mesa(), 'A', { tipo: 'terminar' }).negado).toBe('jugada_invalida');
  });

  it('al agotarse el tiempo dentro, roba y pasa sin descartar', () => {
    let e = jugar(exp({ segundos: 30, manos: { A: ['cafecito', 'Or', 'Ov'] } }), 'cafecito');
    e.privado.revisado = e.partida!.turno!.limite;
    e = avanzar(e, contexto(e.partida!.turno!.limite! + 500));
    expect(e.partida!.turno!.jugadorId).toBe('B');
    expect(e.sucesos.at(-1)).toMatchObject({ tipo: 'tiempo', sinDescarte: true });
    expect(manoDe(e, 'A')).toEqual(expect.arrayContaining(['Or', 'Ov']));
  });
});

describe('A ver tus cartas', () => {
  const mesa = () => exp({ manos: { A: ['trueque', 'Or'], B: ['Ov', 'Oa', 'Oy'], C: [] } });

  it('cambia las manos enteras y deja jugar una recibida', () => {
    const e = mesa();
    expect(opciones(e, 'A', enMano(e, 'A', 'trueque'))).toEqual({ tipo: 'jugador', jugadores: ['B'] });
    let despues = cerrarVentana(jugar(e, 'trueque', { jugador: 'B' }));
    expect(despues.partida!.paso).toEqual({ tipo: 'trueque' });
    expect(manoDe(despues, 'A')).toEqual(['Ov', 'Oa', 'Oy']);
    expect(manoDe(despues, 'B')).toEqual(['Or']);
    despues = jugar(despues, 'Ov');
    expect(despues.partida!.turno!.jugadorId).toBe('B');
    // Quien dio sus cartas no roba hasta que termine su turno.
    expect(manoDe(despues, 'B')).toEqual(['Or']);
  });

  it('jugar una recibida es opcional', () => {
    const e = cerrarVentana(jugar(mesa(), 'trueque', { jugador: 'B' }));
    expect(hacer(e, 'A', { tipo: 'terminar' }, 6_000).partida!.turno!.jugadorId).toBe('B');
  });
});

describe('la carta en el aire', () => {
  const mesa = (manoB: string[], extra: Montaje = {}) =>
    exp({
      cuerpos: { A: [['Ov']], B: [['Or']], C: [['Oa']] },
      manos: { A: ['Bm'], B: manoB, C: ['Mr'] },
      ...extra,
    });
  const atacar = (e: EstadoBichos) => jugar(e, 'Bm', { organo: organoDe(e, 'B', 'Or') });

  it.each([['con Burbuja', ['burbuja']], ['sin ella', ['Mr']]])('espera 5 s, %s', (_, manoB) => {
    let e = atacar(mesa(manoB));
    expect(e.partida!.aire).toMatchObject({ jugadorId: 'A', atacados: ['B'], limite: 5_000 });
    expect(e.partida!.turno).toMatchObject({ jugadorId: 'A', limite: null });
    e = avanzar(e, contexto(1_000));
    e = avanzar(e, contexto(2_500));
    e = avanzar(e, contexto(4_000));
    e = avanzar(e, contexto(5_499));
    expect(e.partida!.aire).not.toBeNull();
    e = avanzar(e, contexto(5_500));
    expect(e.partida!.aire).toBeNull();
    expect(cuerpoDe(e, 'B')).toEqual([['Or', 'Bm']]);
  });

  it('no hay pausa si a quien va no le quedan cartas, ni en la básica', () => {
    expect(atacar(mesa([])).partida!.aire).toBeNull();
    const basica = montar({ cuerpos: { B: [['Or']] }, manos: { A: ['Bm'], B: ['Mr'] } });
    expect(atacar(basica).partida!.aire).toBeNull();
  });

  it('nadie juega ni descarta mientras está en el aire, y solo frena quien va atacado y tiene Burbuja', () => {
    const e = atacar(mesa(['burbuja', 'burbuja'], { manos: { A: ['Bm', 'Or'], B: ['burbuja', 'burbuja'], C: ['burbuja'] } }));
    expect(intentar(e, 'A', { tipo: 'jugar', carta: enMano(e, 'A', 'Or') }).negado).toBe('jugada_invalida');
    expect(intentar(e, 'A', { tipo: 'descartar', cartas: [enMano(e, 'A', 'Or')] }).negado).toBe('jugada_invalida');
    expect(intentar(e, 'C', { tipo: 'frenar' }).negado).toBe('jugada_invalida');
    const despues = frenar(e, 'B');
    // La ventana no se cierra antes por haberla usado.
    expect(despues.partida!.aire).toMatchObject({ frenaron: ['B'], limite: 5_000 });
    expect(intentar(despues, 'B', { tipo: 'frenar' }).negado).toBe('jugada_invalida');
    expect(manoDe(despues, 'B')).toEqual(['burbuja']);
    expect(intentar(atacar(mesa(['Mr'])), 'B', { tipo: 'frenar' }).negado).toBe('no_tienes_esa_carta');
  });

  it('frenada, se elige otro objetivo, el propio incluido, y ya no se puede frenar', () => {
    let e = cerrarVentana(frenar(atacar(mesa(['burbuja', 'Mr'])), 'B'));
    expect(e.partida!.paso).toMatchObject({ tipo: 'redirige', protegidos: ['B'], quedan: 0 });
    const carta = (e.partida!.paso as { carta: CartaId }).carta;
    expect(opciones(e, 'A', carta)).toEqual({
      tipo: 'organo',
      organos: [organoDe(e, 'A', 'Ov'), organoDe(e, 'C', 'Oa')],
    });
    expect(intentar(e, 'A', { tipo: 'jugar', carta, objetivo: { organo: organoDe(e, 'B', 'Or') } }, 5_500).negado).toBe('jugada_invalida');
    expect(intentar(e, 'A', { tipo: 'terminar' }).negado).toBe('jugada_invalida');
    e = hacer(e, 'A', { tipo: 'jugar', carta, objetivo: { organo: organoDe(e, 'A', 'Ov') } }, 5_500);
    expect(cuerpoDe(e, 'A')).toEqual([['Ov', 'Bm']]);
    expect(e.partida).toMatchObject({ aire: null, paso: null, turno: { jugadorId: 'B' } });
    // Usar la Burbuja no roba: empieza su turno con una carta menos.
    expect(manoDe(e, 'B')).toEqual(['Mr']);
  });

  it('con un solo objetivo posible se aplica sola', () => {
    const e = atacar(mesa(['burbuja'], { cuerpos: { B: [['Or']], C: [['Oa']] } }));
    const despues = cerrarVentana(frenar(e, 'B'));
    expect(cuerpoDe(despues, 'C')).toEqual([['Oa', 'Bm']]);
    expect(despues.partida!.paso).toBeNull();
  });

  it('sin ninguno, la carta va al descarte sin hacer nada', () => {
    const e = atacar(mesa(['burbuja'], { cuerpos: { B: [['Or']] } }));
    const despues = cerrarVentana(frenar(e, 'B'));
    expect(sucesos(despues)).toContain('sin_efecto');
    expect(descarteDe(despues)).toEqual(['burbuja', 'Bm']);
    expect(despues.partida!.turno!.jugadorId).toBe('B');
  });

  it('al agotarse el tiempo al redirigir se aplica un objetivo válido', () => {
    let e = cerrarVentana(frenar(atacar(mesa(['burbuja'], { segundos: 30 })), 'B'));
    e.privado.revisado = e.partida!.turno!.limite;
    e = avanzar(e, contexto(e.partida!.turno!.limite! + 500));
    expect(cuerpoDe(e, 'A')).toEqual([['Ov', 'Bm']]);
    expect(e.partida!.turno!.jugadorId).toBe('B');
    comprobarCartas(e);
  });

  it('frenada dentro de un Cafecito, después se sigue jugando', () => {
    let e = exp({
      cuerpos: { B: [['Or']], C: [['Oa']] },
      manos: { A: ['cafecito', 'Bm', 'Ov'], B: ['burbuja'], C: ['Mr'] },
    });
    e = jugar(e, 'cafecito');
    e = cerrarVentana(frenar(atacar(e), 'B'));
    expect(e.partida!.paso).toEqual({ tipo: 'extra', quedan: 1 });
    e = jugar(e, 'Ov');
    expect(e.partida!.turno!.jugadorId).toBe('B');
  });

  it('el reloj de la ventana se detiene sin red y tras una suspensión', () => {
    let e = atacar(mesa(['Mr']));
    e = avanzar(e, { ...contexto(10_000), sinRed: true });
    expect(e.partida!.aire!.limite).toBe(15_000);
    e = avanzar(e, contexto(60_000));
    expect(e.partida!.aire!.limite).toBe(65_000);
  });
});

describe('Burbuja contra las que alcanzan a varios', () => {
  it('guante: quien se protege conserva cartas y turno; los demás pierden el siguiente', () => {
    let e = exp({
      jugadores: ['A', 'B', 'C', 'D'],
      manos: { A: ['guante'], B: ['Or'], C: ['burbuja', 'Ov'], D: ['Oa'] },
    });
    e = cerrarVentana(frenar(jugar(e, 'guante'), 'C'));
    expect(manoDe(e, 'C')).toEqual(['Ov']);
    expect(e.partida!.turno!.jugadorId).toBe('C');
    expect(e.partida!.saltados).toEqual(['D']);
    e = jugar(e, 'Ov', undefined, 5_500);
    // D pierde el turno; vuelve A y después se salta a B.
    expect(e.partida!.turno!.jugadorId).toBe('A');
    e = hacer(e, 'A', { tipo: 'descartar', cartas: [e.privado.manos.A![0]! as number as CartaId] }, 5_500);
    // Cada uno perdió un turno y nada más.
    expect(e.partida).toMatchObject({ saltados: [], turno: { jugadorId: 'B' } });
  });

  it('guante sin nadie protegido: repite quien lo jugó, como siempre', () => {
    const e = cerrarVentana(jugar(exp({ manos: { A: ['guante'], B: ['Or'], C: ['Ov'] } }), 'guante'));
    expect(e.partida).toMatchObject({ saltados: [], turno: { jugadorId: 'A' } });
  });

  it('contagio: pasa a quien no se protege y lo demás busca sitio', () => {
    let e = exp({
      cuerpos: { A: [['Or', 'Br'], ['Ov', 'Bv']], B: [['Om']], C: [['Ov']], D: [['Oa']] },
      jugadores: ['A', 'B', 'C', 'D'],
      manos: { A: ['contagio'], B: ['burbuja'], C: ['Mr'], D: ['Mr'] },
    });
    const bicho = (i: number) => e.partida!.puestos[0]!.cuerpo[i]![1]!;
    const reparto: [CartaId, CartaId][] = [
      [bicho(0), organoDe(e, 'B', 'Om')],
      [bicho(1), organoDe(e, 'C', 'Ov')],
    ];
    e = cerrarVentana(frenar(jugar(e, 'contagio', { reparto }), 'B'));
    expect(cuerpoDe(e, 'C')).toEqual([['Ov', 'Bv']]);
    expect(cuerpoDe(e, 'B')).toEqual([['Om']]);
    // El rojo no tiene dónde más ir: se queda.
    expect(cuerpoDe(e, 'A')).toEqual([['Or', 'Br'], ['Ov']]);
    expect(e.partida).toMatchObject({ paso: null, turno: { jugadorId: 'B' } });
  });
});

describe('Viti y la expansión', () => {
  it('la tregua frena A ver tus cartas y permite Al frasco y el Cafecito, cuya carta extra también la respeta', () => {
    let e = exp({
      tregua: 'C',
      cuerpos: { A: [['Or', 'Br']], B: [['Oa']] },
      manos: { A: ['cafecito', 'Ba', 'frasco'], B: ['Mr'] },
    });
    const conTrueque = exp({ tregua: 'C', manos: { A: ['trueque'], B: ['Mr'] } });
    expect(opciones(conTrueque, 'A', enMano(conTrueque, 'A', 'trueque'))).toEqual({ tipo: 'ninguna' });
    e = jugar(e, 'cafecito');
    expect(opciones(e, 'A', enMano(e, 'A', 'Ba'))).toEqual({ tipo: 'ninguna' });
    e = jugar(e, 'frasco', { organo: organoDe(e, 'A', 'Or') });
    expect(e.partida!.paso).toEqual({ tipo: 'extra', quedan: 1 });
  });
});

describe('quien se va a mitad', () => {
  const enElAire = () => {
    const e = exp({ cuerpos: { A: [['Ov']], B: [['Or']], C: [['Oa']] }, manos: { A: ['Bm', 'cafecito'], B: ['burbuja'], C: ['Mr'] } });
    return jugar(e, 'Bm', { organo: organoDe(e, 'B', 'Or') });
  };
  const irse = (e: EstadoBichos, jugadorId: string, tipo: 'salir' | 'expulsar' = 'salir') => {
    const despues = aplicar(e, { tipo, jugadorId }, contexto()).estado;
    if (despues.partida) comprobarCartas(despues);
    return despues;
  };

  it.each(['salir', 'expulsar'] as const)('quien atacó (%s): la carta va al descarte', (tipo) => {
    for (const e of [enElAire(), cerrarVentana(frenar(enElAire(), 'B'))]) {
      const despues = irse(e, 'A', tipo);
      expect(despues.partida).toMatchObject({ aire: null, paso: null, turno: { jugadorId: 'B' } });
      expect(descarteDe(despues)).toContain('Bm');
    }
  });

  it.each(['salir', 'expulsar'] as const)('quien iba a recibirla (%s): al vencer no hace nada', (tipo) => {
    const despues = cerrarVentana(irse(enElAire(), 'B', tipo));
    expect(cuerpoDe(despues, 'C')).toEqual([['Oa']]);
    expect(sucesos(despues)).toContain('sin_efecto');
    comprobarCartas(despues);
  });

  it('otra persona, mientras se redirige: si queda un solo objetivo se aplica', () => {
    const e = exp({
      cuerpos: { A: [['Ov']], B: [['Or']], C: [['Oa']] },
      manos: { A: ['Bm'], B: ['burbuja'], C: ['Mr'] },
    });
    const frenada = cerrarVentana(frenar(jugar(e, 'Bm', { organo: organoDe(e, 'B', 'Or') }), 'B'));
    const despues = irse(frenada, 'C');
    expect(cuerpoDe(despues, 'A')).toEqual([['Ov', 'Bm']]);
    expect(despues.partida!.paso).toBeNull();
  });

  it('Estornudo a medias: si el último que podía recibir un bicho se va, no se avisa de que no hizo nada', () => {
    let e = exp({
      cuerpos: { A: [['Or', 'Br'], ['Ov', 'Bv']], B: [['Or']], C: [['Ov']], D: [['Or'], ['Om']] },
      jugadores: ['A', 'B', 'C', 'D'],
      manos: { A: ['contagio'], B: ['burbuja'], C: ['Mr'], D: ['Mr'] },
    });
    const bicho = (i: number) => e.partida!.puestos[0]!.cuerpo[i]![1]!;
    const reparto: [CartaId, CartaId][] = [
      [bicho(0), organoDe(e, 'B', 'Or')],
      [bicho(1), organoDe(e, 'C', 'Ov')],
    ];
    e = cerrarVentana(frenar(jugar(e, 'contagio', { reparto }), 'B'));
    expect(e.partida!.paso).toMatchObject({ tipo: 'redirige' });
    e = irse(e, 'D');
    expect(cuerpoDe(e, 'C')).toEqual([['Ov', 'Bv']]);
    expect(sucesos(e)).toContain('contagio');
    expect(sucesos(e)).not.toContain('sin_efecto');
  });

  it('si queda uno solo, la partida se detiene', () => {
    expect(irse(irse(enElAire(), 'B'), 'C').partida).toBeNull();
  });

  it('desconectarse no cambia nada: la ventana sigue', () => {
    const e = aplicar(enElAire(), { tipo: 'conexion', jugadorId: 'A', conectado: false }, contexto()).estado;
    expect(cuerpoDe(cerrarVentana(e), 'B')).toEqual([['Or', 'Bm']]);
  });
});

describe('en la sala', () => {
  afterEach(() => vi.useRealTimers());

  it('quien toma el mando con una carta en el aire la resuelve igual', async () => {
    vi.useFakeTimers();
    const red = new RedMemoria({ retraso: () => 20 });
    const pasar = (ms = 500) => vi.advanceTimersByTimeAsync(ms);
    const a = await abrir(red, { transport: red.transporte('ana'), mazoCon: { expansion: true, viti: false } });
    const invitados = ['beto', 'caro'].map((cuenta) => {
      const propio = red.transporte(cuenta);
      return new Cliente({
        transport: propio,
        codigo: a.codigo,
        apodo: cuenta,
        ahora: Date.now,
        dirigir: () => tomarAnfitrion(a.codigo, { transport: propio, ahora: Date.now, fecha: Date.now }),
      });
    });
    await pasar();
    expect(a.iniciar()).toBeNull();
    await pasar(2_000);

    const [uno, dos] = invitados.map((c) => c.vista().jugadorId!) as [string, string];
    const e = exp({ jugadores: [uno, dos], cuerpos: { [dos]: [['Or']] }, manos: { [uno]: ['Bm'], [dos]: ['burbuja'] }, segundos: null });
    e.jugadores = motorDe(a).jugadores;
    Object.assign(a as unknown as { motor: EstadoBichos }, { motor: e });
    invitados[0]!.jugar(1, enMano(e, uno, 'Bm'), { organo: organoDe(e, dos, 'Or') });
    await pasar(1_000);
    expect(invitados[1]!.vista().estado!.partida!.aire).toMatchObject({ jugadorId: uno, atacados: [dos] });

    red.ausentar(a.codigo, true);
    for (let i = 0; i < 1_200 && !invitados.some((c) => c.vista().anfitrion); i++) await pasar(100);
    const nuevo = invitados.map((c) => c.vista().anfitrion).find(Boolean) as Anfitrion;
    await pasar(12_000);
    expect(nuevo.estado().partida!.aire).toBeNull();
    expect(nuevo.estado().partida!.puestos.find((p) => p.id === dos)!.cuerpo[0]!.map(nombreDe)).toEqual(['Or', 'Bm']);
    expect(invitados.every((c) => c.vista().situacion === 'dentro' || c.vista().anfitrion)).toBe(true);
    nuevo.cerrar();
    for (const c of invitados) c.salir();
    a.cerrar();
  });

  it('el lobby distingue la expansión sin dejar de ser BICHOS', () => {
    const estado = {
      codigo: 'ABCDEF',
      titulo: 'Sala',
      ubicacion: 'PE' as const,
      conClave: false,
      enLobby: true,
      entradaAbierta: true,
      anfitrionId: 'x',
      fotos: {},
      quietoEn: null,
      jugadores: [],
      partida: null,
    };
    const con = aValor(anuncioDe({ ...estado, mazoCon: { expansion: true } }, 'bichos')!);
    const sin = aValor(anuncioDe({ ...estado, mazoCon: { expansion: false } }, 'bichos')!);
    expect([con.j, sin.j]).toEqual(['bichosx', 'bichos']);
    const [leida] = leerAnuncios({ ABCDEF: { ...con, ts: 1 } }, 1);
    expect(leida).toMatchObject({ juego: 'bichos', expansion: true });
    expect(leerAnuncios({ ABCDEF: { ...sin, ts: 1 } }, 1)[0]).not.toHaveProperty('expansion');
  });
});
