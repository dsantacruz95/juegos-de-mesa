import { describe, expect, it } from 'vitest';
import { avanzar, bit, FIGURAS, objetivoDe, objetivoValido, TODAS } from '../src/juegos/bingo/motor';
import { sala } from './bingo-apoyo';

/** Sala con la partida empezada. */
function jugando(personas = 3, semillaDe = 1) {
  const s = sala(personas, objetivoDe('l'), semillaDe);
  s.iniciar();
  return s;
}

describe('figura', () => {
  it('CB2: las del catálogo valen; «otra forma» pide 4 casillas sin el centro', () => {
    expect(Object.keys(FIGURAS)).toHaveLength(13);
    for (const figura of Object.keys(FIGURAS) as (keyof typeof FIGURAS)[]) expect(objetivoValido(objetivoDe(figura))).toBe(true);
    const libre = (casillas: number) => objetivoValido({ figura: 'libre', casillas });
    expect(libre(bit(0) | bit(1) | bit(2) | bit(3))).toBe(true);
    expect(libre(bit(0) | bit(1) | bit(2))).toBe(false);
    expect(libre(bit(0) | bit(1) | bit(2) | bit(12))).toBe(false);
    expect(libre(TODAS + 2 ** 25)).toBe(false);
    expect(objetivoValido({ figura: 'l', casillas: FIGURAS.x })).toBe(false);
  });

  it('se cambia solo fuera de una partida', () => {
    const s = sala(2);
    expect(s.hacer({ tipo: 'objetivo', objetivo: { figura: 'libre', casillas: bit(0) } })).toBe('figura_invalida');
    expect(s.hacer({ tipo: 'objetivo', objetivo: objetivoDe('x') })).toBeNull();
    s.iniciar();
    expect(s.hacer({ tipo: 'objetivo', objetivo: objetivoDe('l') })).toBe('en_curso');
    expect(s.e.objetivo.figura).toBe('x');
  });
});

describe('partida y bolillas', () => {
  it('caben 20 cartillas y hacen falta 2 conectadas para empezar', () => {
    const s = sala(1);
    expect(s.iniciar()).toBe('faltan_jugadores');
    for (let i = 1; i < 20; i++) expect(s.unir(`j${i}`)).toBeNull();
    expect(s.unir('j20')).toBe('sala_llena');
    expect(s.iniciar()).toBeNull();
    expect(s.iniciar()).toBe('en_curso');
    const dos = sala(2);
    dos.hacer({ tipo: 'conexion', conectado: false }, 'j1');
    expect(dos.iniciar()).toBe('faltan_jugadores');
  });

  it('CB11: salen las 75 sin repetir, de una en una', () => {
    const s = jugando();
    s.sacarTodas();
    expect(new Set(s.e.privado.salidas).size).toBe(75);
    expect(Math.min(...s.e.privado.salidas)).toBe(1);
    expect(Math.max(...s.e.privado.salidas)).toBe(75);
    expect(s.sacar()).toBe('sin_bolillas');
  });

  it('el doble toque, la prisa, otra partida y el corte no sacan nada', () => {
    const s = jugando();
    const partida = s.partida();
    expect(s.hacer({ tipo: 'sacar', partida, van: 0 })).toBeNull();
    expect(s.hacer({ tipo: 'sacar', partida, van: 0 })).toBe('a_destiempo');
    expect(s.hacer({ tipo: 'sacar', partida, van: 1 })).toBe('muy_pronto');
    s.pasar(2_000);
    expect(s.hacer({ tipo: 'sacar', partida: partida + 1, van: 1 })).toBe('a_destiempo');
    s.sinRed = true;
    expect(s.hacer({ tipo: 'sacar', partida, van: 1 })).toBe('sin_red');
    expect(s.e.privado.salidas).toHaveLength(1);
  });
});

describe('marcar y castigo', () => {
  it('CB14: marca lo que salió; repetir no hace nada', () => {
    const s = jugando();
    while (!s.salido('j0')) s.sacar();
    const numero = s.salido('j0');
    const marcar = () => s.hacer({ tipo: 'marcar', partida: s.partida(), numero }, 'j0');
    expect(marcar()).toBeNull();
    const marcas = s.puesto('j0').marcas;
    expect(marcas).toBe(bit(s.puesto('j0').cartilla.numeros.indexOf(numero)));
    expect(marcar()).toBeNull();
    expect(s.puesto('j0').marcas).toBe(marcas);
    expect(s.puesto('j0').castigo).toBeNull();
  });

  it('CB15: 3, 6, 12, 24 y tope de 30 s; tocar castigado no lo alarga', () => {
    const s = jugando();
    const tocar = (numero = s.sinSalir('j0')) => s.hacer({ tipo: 'marcar', partida: s.partida(), numero }, 'j0');
    for (const [i, ms] of [3_000, 6_000, 12_000, 24_000, 30_000, 30_000].entries()) {
      expect(tocar()).toBeNull();
      const { castigo, marcas } = s.puesto('j0');
      expect(castigo).toMatchObject({ errores: i + 1, hasta: s.ahora + ms });
      expect(marcas).toBe(0);
      s.pasar(ms - 600);
      expect(tocar()).toBe('castigado');
      expect(s.puesto('j0').castigo!.hasta).toBe(castigo!.hasta);
      // Medio segundo de gracia para quien estima la hora del anfitrión.
      s.pasar(100);
    }
    // Los demás no quedan castigados, y otra partida empieza limpia.
    expect(s.hacer({ tipo: 'marcar', partida: s.partida(), numero: s.sinSalir('j1') }, 'j1')).toBeNull();
    s.completar('j1');
    s.cantar('j1');
    s.hacer({ tipo: 'aceptar', canto: s.e.partida!.cantos[0]!.id });
    s.iniciar();
    expect(Object.values(s.e.privado.puestos).every((p) => !p.castigo && !p.marcas && !p.rechazo)).toBe(true);
  });

  it('un número ajeno a la cartilla, el centro, quien no juega u otra partida no castigan', () => {
    const s = jugando();
    const marcar = (numero: number, quien = 'j0', partida = s.partida()) => s.hacer({ tipo: 'marcar', partida, numero }, quien);
    const ajeno = Array.from({ length: 75 }, (_, i) => i + 1).find((n) => !s.puesto('j0').cartilla.numeros.includes(n))!;
    expect(marcar(ajeno)).toBe('no_juegas');
    expect(marcar(0)).toBe('no_juegas');
    expect(marcar(1, 'mirón')).toBe('no_juegas');
    expect(marcar(s.sinSalir('j0'), 'j0', s.partida() + 1)).toBe('a_destiempo');
    expect(s.puesto('j0').castigo).toBeNull();
  });
});

describe('cantar y resolver', () => {
  it('CB18 y CB19: solo con la figura completa, también castigado', () => {
    const s = jugando();
    expect(s.cantar('j0')).toBe('incompleto');
    s.completar('j0');
    s.puesto('j0').marcas &= ~bit(0);
    expect(s.cantar('j0')).toBe('incompleto');
    s.hacer({ tipo: 'marcar', partida: s.partida(), numero: s.puesto('j0').cartilla.numeros[0]! }, 'j0');
    const fuera = s.sinSalir('j0');
    if (fuera) s.hacer({ tipo: 'marcar', partida: s.partida(), numero: fuera }, 'j0');
    expect(s.cantar('j0')).toBeNull();
    expect(s.e.partida!.cantos).toHaveLength(1);
    expect(s.cantar('nadie')).toBe('no_juegas');
  });

  it('CB20 a CB22: cola por orden, sin sacar, y un solo ganador', () => {
    const s = jugando();
    for (const id of ['j0', 'j1', 'j2']) s.completar(id);
    for (const id of ['j2', 'j0', 'j1']) expect(s.cantar(id)).toBeNull();
    expect(s.cantar('j2')).toBeNull();
    expect(s.e.partida!.cantos.map((c) => c.jugadorId)).toEqual(['j2', 'j0', 'j1']);
    expect(s.sacar()).toBe('hay_bingo');
    const [primero, segundo] = s.e.partida!.cantos;
    expect(s.hacer({ tipo: 'aceptar', canto: segundo!.id })).toBeNull();
    expect(s.e.partida).toMatchObject({ fase: 'finPartida', cantos: [], ganador: { jugadorId: 'j0', apodo: 'J0', casillas: FIGURAS.l } });
    expect(s.e.partida!.ganador!.numeros).toEqual(s.puesto('j0').cartilla.numeros);
    expect(s.hacer({ tipo: 'aceptar', canto: primero!.id })).toBe('a_destiempo');
    expect(s.cantar('j1')).toBe('a_destiempo');
    expect(s.e.sucesos.filter((x) => x.tipo === 'gana')).toHaveLength(1);
  });

  it('CB23 y CB24: el rechazado vuelve con la siguiente bolilla', () => {
    const s = jugando();
    s.completar('j0');
    s.cantar('j0');
    expect(s.hacer({ tipo: 'rechazar', canto: s.e.partida!.cantos[0]!.id })).toBeNull();
    expect(s.e.sucesos.at(-1)).toMatchObject({ tipo: 'rechazado', jugadorId: 'j0' });
    s.pasar(600_000);
    expect(s.cantar('j0')).toBe('rechazado');
    expect(s.sacar()).toBeNull();
    expect(s.cantar('j0')).toBeNull();
  });

  it('CB17 y CB23: sin bolillas se marca y se canta; rechazado, a los 10 s; terminar sin ganador', () => {
    const s = jugando();
    const terminar = () => s.hacer({ tipo: 'terminar', partida: s.partida() });
    expect(terminar()).toBe('quedan_bolillas');
    s.sacarTodas();
    s.completar('j0');
    expect(s.cantar('j0')).toBeNull();
    expect(terminar()).toBe('hay_bingo');
    s.hacer({ tipo: 'rechazar', canto: s.e.partida!.cantos[0]!.id });
    s.pasar(9_000);
    expect(s.cantar('j0')).toBe('rechazado');
    s.pasar(600);
    expect(s.cantar('j0')).toBeNull();
    s.hacer({ tipo: 'rechazar', canto: s.e.partida!.cantos[0]!.id });
    expect(terminar()).toBeNull();
    expect(s.e.partida).toMatchObject({ fase: 'finPartida', ganador: null });
    expect(s.e.sucesos.at(-1)!.tipo).toBe('sin_ganador');
  });
});

describe('cartillas, llegadas y salidas', () => {
  it('CB8 y CB9: se cambia en la espera y en el final, nunca en partida', () => {
    const s = sala(2);
    const cambiar = () => s.hacer({ tipo: 'cambiar', cartilla: s.puesto('j0').cartilla.id }, 'j0');
    const antes = s.puesto('j0').cartilla;
    expect(cambiar()).toBeNull();
    expect(s.puesto('j0').cartilla.numeros).not.toEqual(antes.numeros);
    expect(s.hacer({ tipo: 'cambiar', cartilla: antes.id }, 'j0')).toBe('a_destiempo');
    expect(cambiar()).toBe('muy_pronto');
    s.pasar(600);
    expect(cambiar()).toBeNull();
    s.iniciar();
    s.pasar(5_000);
    expect(cambiar()).toBe('en_curso');
    s.completar('j1');
    s.cantar('j1');
    s.hacer({ tipo: 'aceptar', canto: s.e.partida!.cantos[0]!.id });
    expect(cambiar()).toBeNull();
  });

  it('CB28: quien llega a media partida espera a la siguiente', () => {
    const s = jugando(2);
    expect(s.unir('j2')).toBeNull();
    expect(s.e.privado.puestos.j2).toBeUndefined();
    expect(s.hacer({ tipo: 'marcar', partida: s.partida(), numero: 1 }, 'j2')).toBe('no_juegas');
    s.completar('j0');
    s.cantar('j0');
    s.hacer({ tipo: 'aceptar', canto: s.e.partida!.cantos[0]!.id });
    expect(s.puesto('j2').cartilla.numeros).toHaveLength(25);
  });

  it('CB27: desconectarse conserva cartilla, marcas y turno en la cola, y se puede aceptar', () => {
    const s = jugando();
    s.completar('j1');
    s.cantar('j1');
    const antes = s.puesto('j1');
    s.hacer({ tipo: 'conexion', conectado: false }, 'j1');
    expect(s.puesto('j1')).toEqual(antes);
    expect(s.hacer({ tipo: 'aceptar', canto: s.e.partida!.cantos[0]!.id })).toBeNull();
  });

  it('CB29: quien sale se lleva su cartilla y su BINGO', () => {
    const s = jugando();
    s.completar('j1');
    s.cantar('j1');
    expect(s.hacer({ tipo: 'salir' }, 'j1')).toBeNull();
    expect(s.e.privado.puestos.j1).toBeUndefined();
    expect(s.e.partida).toMatchObject({ fase: 'jugando', cantos: [] });
    expect(s.sacar()).toBeNull();
  });

  it('CB29: con menos de 2 cartillas vuelve a la espera y los que aguardaban reciben la suya', () => {
    const s = jugando(3);
    s.sacar();
    s.unir('j3');
    s.hacer({ tipo: 'expulsar' }, 'j1');
    expect(s.e.partida!.fase).toBe('jugando');
    // j3 no tiene cartilla: al salir j2 queda solo j0.
    expect(s.hacer({ tipo: 'salir' }, 'j2')).toBeNull();
    expect(s.e.partida).toBeNull();
    expect(s.e.privado.salidas).toEqual([]);
    expect(s.e.sucesos.at(-1)!.tipo).toBe('partida_detenida');

    const t = jugando(2);
    t.unir('j2');
    t.hacer({ tipo: 'salir' }, 'j1');
    expect(t.e.partida).toBeNull();
    expect(Object.keys(t.e.privado.puestos).sort()).toEqual(['j0', 'j2']);
  });
});

describe('juego detenido', () => {
  /** j0 castigado, j1 rechazado sin bolillas y la última recién sacada. */
  function conLimites() {
    const s = jugando();
    s.sacarTodas();
    s.completar('j1');
    s.cantar('j1');
    s.hacer({ tipo: 'rechazar', canto: s.e.partida!.cantos[0]!.id });
    const t = jugando();
    t.hacer({ tipo: 'marcar', partida: t.partida(), numero: t.sinSalir('j0') }, 'j0');
    t.sacar();
    return { s, t };
  }

  it('sin red o esperando, los límites se corren por todo el hueco y nada vence', () => {
    const { s, t } = conLimites();
    const resta = (sala: typeof s) => ({
      castigo: (sala.puesto('j0').castigo?.hasta ?? 0) - sala.ahora,
      rechazo: (sala.puesto('j1').rechazo?.hasta ?? 0) - sala.ahora,
    });
    for (const caso of [s, t]) {
      // El anfitrión revisa cada medio segundo mientras espera.
      caso.e = avanzar(caso.e, { ahora: caso.ahora, azar: caso.azar });
      const antes = resta(caso);
      const sacar = caso.e.privado.sacarDesde - caso.ahora;
      for (let i = 0; i < 1_200; i++) {
        caso.ahora += 500;
        caso.e = avanzar(caso.e, { ahora: caso.ahora, azar: caso.azar, sinRed: true });
      }
      if (antes.castigo > 0) expect(resta(caso).castigo).toBe(antes.castigo);
      if (antes.rechazo > 0) expect(resta(caso).rechazo).toBe(antes.rechazo);
      if (sacar > 0) expect(caso.e.privado.sacarDesde - caso.ahora).toBe(sacar);
    }
    expect(resta(s).rechazo).toBeGreaterThan(0);
  });

  it('una suspensión o una sala retomada corre lo vigente y deja lo vencido', () => {
    const { t } = conLimites();
    const { castigo } = t.puesto('j0');
    const { sacarDesde } = t.e.privado;
    const revisado = t.e.privado.revisado!;
    const despues = avanzar(t.e, { ahora: revisado + 2_400_000, azar: t.azar });
    expect(despues.privado.puestos.j0!.castigo!.hasta).toBe(castigo!.hasta > revisado ? castigo!.hasta + 2_400_000 : castigo!.hasta);
    expect(despues.privado.sacarDesde).toBe(sacarDesde + 2_400_000);
    expect(despues.privado.salidas).toEqual(t.e.privado.salidas);
    expect(despues.version).toBe(t.e.version + 1);
  });

  it('sin nada que correr no cambia la versión ni la partida', () => {
    const s = sala(2);
    const e = avanzar(s.e, { ahora: 10_000_000, azar: s.azar, sinRed: true });
    expect(e.version).toBe(s.e.version);
    expect(e.partida).toBe(s.e.partida);
    expect(e.privado.revisado).toBe(10_000_000);
  });

  it('negar una acción no cuenta el hueco dos veces', () => {
    const s = jugando();
    s.hacer({ tipo: 'marcar', partida: s.partida(), numero: s.sinSalir('j0') }, 'j0');
    s.sinRed = true;
    const { hasta } = s.puesto('j0').castigo!;
    // Sin revisiones entre medias: solo las acciones negadas.
    s.ahora += 1_000;
    expect(s.cantar('j0')).toBe('incompleto');
    s.ahora += 1_000;
    s.cantar('j0');
    expect(s.puesto('j0').castigo!.hasta).toBe(hasta + 2_000);
  });

  it('esperando a alguien, los demás siguen marcando y cambian de cartilla sin quedar trabados', () => {
    const s = jugando();
    while (!s.salido('j0')) s.sacar();
    s.sinRed = true;
    s.pasar(60_000);
    expect(s.hacer({ tipo: 'marcar', partida: s.partida(), numero: s.salido('j0') }, 'j0')).toBeNull();
    const espera = sala(2);
    const cambiar = () => espera.hacer({ tipo: 'cambiar', cartilla: espera.puesto('j0').cartilla.id }, 'j0');
    cambiar();
    espera.sinRed = true;
    espera.pasar(5_000);
    expect(cambiar()).toBeNull();
  });
});
