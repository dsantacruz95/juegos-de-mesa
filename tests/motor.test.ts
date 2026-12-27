import { describe, expect, it } from 'vitest';
import { avanzar, LETRAS, letraInicial, proximoVencimiento } from '../src/juegos/zas/motor';
import { CATEGORIAS } from '../src/juegos/zas/categorias';
import { ESPERA_MS } from '../src/sala/nucleo/juego';
import { Mesa } from './apoyo';

describe('letras y categorías', () => {
  it('quita tildes y diéresis, conserva la Ñ fuera del disco', () => {
    expect(letraInicial('  Árbol')).toBe('A');
    expect(letraInicial('éxito')).toBe('E');
    expect(letraInicial('Ülrich')).toBe('U');
    expect(letraInicial('ñandú')).toBeNull();
    expect(letraInicial('Ñu'.normalize('NFD'))).toBeNull();
    for (const fuera of ['kiwi', 'queso', 'wok', 'xilófono', 'yuca', 'zapato', '1a', '!']) {
      expect(letraInicial(fuera)).toBeNull();
    }
    expect(LETRAS.join('')).toBe('ABCDEFGHIJLMNOPRSTUV');
  });

  it('hay al menos 50 categorías distintas', () => {
    expect(new Set(CATEGORIAS).size).toBe(CATEGORIAS.length);
    expect(CATEGORIAS.length).toBeGreaterThanOrEqual(50);
  });
});

describe('partida', () => {
  it('necesita dos jugadores y empieza con 3 s de cuenta', () => {
    const sola = new Mesa(1, false);
    expect(sola.probar({ tipo: 'iniciar' })).toBe('faltan_jugadores');
    const mesa = new Mesa(3, false);
    mesa.hacer({ tipo: 'iniciar' });
    expect(mesa.p.fase).toBe('cuenta');
    mesa.pasar(3_000);
    expect(mesa.turno()).toEqual(['A', 'normal', 10_000]);
  });

  it('no admite un noveno jugador', () => {
    const mesa = new Mesa(8, false);
    expect(mesa.probar({ tipo: 'unir', jugadorId: 'I', apodo: 'I' })).toBe('sala_llena');
  });

  it('rechaza palabras no válidas sin parar el reloj', () => {
    const mesa = new Mesa(2);
    const intentar = (palabra: string, jugadorId = 'A', turnoId = mesa.p.turno!.id) =>
      mesa.probar({ tipo: 'jugar', jugadorId, turnoId, palabra });
    mesa.pasar(1_000);
    expect(intentar('  ')).toBe('vacia');
    expect(intentar(`a${'b'.repeat(40)}`)).toBe('muy_larga');
    expect(intentar('zorro')).toBe('letra_fuera');
    expect(intentar('oso', 'B')).toBe('no_es_tu_turno');
    expect(intentar('oso', 'A', 999)).toBe('no_es_tu_turno');
    expect(mesa.turno()).toEqual(['A', 'normal', 9_000]);
    mesa.jugar('oso negro');
    expect(mesa.probar({ tipo: 'jugar', jugadorId: 'B', turnoId: mesa.p.turno!.id, palabra: 'orca' })).toBe(
      'letra_usada',
    );
  });

  it('acepta lo que llega dentro de la gracia de red y elimina después', () => {
    const a = new Mesa(3);
    a.pasar(10_400);
    a.jugar('ala');
    expect(a.p.jugadas[0]!.restanteMs).toBe(0);

    const b = new Mesa(3);
    b.pasar(10_500);
    expect(b.p.vivos).toEqual(['B', 'C']);
    expect(b.turno()).toEqual(['B', 'normal', 10_000]);
  });

  it('corre los límites si el anfitrión estuvo dormido más de 2 s', () => {
    const mesa = new Mesa(2);
    const antes = mesa.p.turno!.limite;
    mesa.t += 15_000;
    mesa.estado = avanzar(mesa.estado, mesa.t);
    expect(mesa.p.vivos).toEqual(['A', 'B']);
    expect(mesa.p.turno!.limite).toBe(antes + 15_000);
  });

  it('da un punto al último en pie, rota quién empieza y gana a los 3', () => {
    const mesa = new Mesa(2);
    mesa.pasar(10_500);
    expect(mesa.p.fase).toBe('finRonda');
    expect(mesa.p.ganadorId).toBe('B');
    expect(mesa.puntos('B')).toBe(1);
    mesa.pasar(5_000 + 3_000);
    expect(mesa.p.ronda).toBe(2);
    expect(mesa.turno()?.[0]).toBe('B');
    for (let i = 0; i < 100 && mesa.p.fase !== 'finPartida'; i++) mesa.pasar(1_000);
    const ganador = mesa.p.ganadorId!;
    expect(mesa.puntos(ganador)).toBe(3);
    expect(proximoVencimiento(mesa.estado)).toBeNull();
    mesa.hacer({ tipo: 'iniciar' });
    expect(mesa.puntos(ganador)).toBe(0);
    expect(mesa.p.ronda).toBe(1);
  });

  it('recarga el disco con otra categoría cuando se agotan las letras', () => {
    const mesa = new Mesa(3);
    const categoria = mesa.p.categoria;
    for (let i = 0; i < 20; i++) mesa.jugar();
    expect(mesa.p.fase).toBe('cierre');
    expect(mesa.p.turno).toBeNull();
    mesa.pasar(5_500);
    expect(mesa.p.fase).toBe('cuenta');
    expect(mesa.p.categoria).not.toBe(categoria);
    expect(mesa.p.jugadas).toEqual([]);
    mesa.pasar(3_000);
    // 20 jugadas con A, B, C: la última fue de B.
    expect(mesa.turno()).toEqual(['C', 'normal', 10_000]);
  });
});

describe('reglas de turno e impugnación', () => {
  it('1: la letra se apaga, se abre la ventana de 5 s y el turno pasa de inmediato', () => {
    const mesa = new Mesa(3);
    mesa.pasar(1_000);
    const jugada = mesa.jugar('ana');
    expect(mesa.p.letras.A).toBe(jugada.id);
    expect(jugada).toMatchObject({ restanteMs: 9_000, ventanaHasta: mesa.t + 5_000, estado: 'abierta' });
    expect(mesa.turno()).toEqual(['B', 'normal', 10_000]);
    mesa.pasar(5_500);
    expect(mesa.estadoDe(jugada)).toBe('aceptada');
    expect(mesa.probar({ tipo: 'impugnar', jugadorId: 'C', jugadaId: jugada.id })).toBe('ventana_cerrada');
  });

  it('2: cada jugada tiene su ventana y cierran en orden', () => {
    const mesa = new Mesa(3);
    const a = mesa.jugar();
    mesa.pasar(2_000);
    const b = mesa.jugar();
    mesa.pasar(3_500);
    expect([mesa.estadoDe(a), mesa.estadoDe(b)]).toEqual(['aceptada', 'abierta']);
  });

  it('3: la impugnación congela turno y ventanas; solo vale la primera', () => {
    const mesa = new Mesa(3);
    const a = mesa.jugar();
    mesa.pasar(1_000);
    const b = mesa.jugar();
    mesa.pasar(1_000);
    mesa.impugnar('C', a);
    expect(mesa.probar({ tipo: 'impugnar', jugadorId: 'A', jugadaId: b.id })).toBe('voto_en_curso');
    mesa.pasar(8_000);
    expect([mesa.estadoDe(a), mesa.estadoDe(b)]).toEqual(['abierta', 'abierta']);
    mesa.votar(true, 'B', 'C');
    // Al turno le quedaban 9 s y a la ventana de B, 4 s.
    expect(mesa.turno()).toEqual(['C', 'normal', 9_000]);
    expect(mesa.p.jugadas[1]!.ventanaHasta - mesa.t).toBe(4_000);
    mesa.impugnar('A', b);
  });

  it('4: no vota el autor, sí los eliminados; impugnar no es votar; un voto sin cambio', () => {
    const mesa = new Mesa(4);
    mesa.pasar(10_500); // A eliminado
    const b = mesa.jugar();
    mesa.impugnar('C', b);
    expect(mesa.p.votacion!.votaron).toEqual([]);
    const voto = (jugadorId: string) =>
      mesa.probar({ tipo: 'votar', jugadorId, votoId: mesa.p.votacion!.id, vale: false });
    expect(voto('B')).toBe('ventana_cerrada');
    expect(voto('A')).toBeNull();
    expect(voto('A')).toBe('ya_votaste');
    mesa.hacer({ tipo: 'unir', jugadorId: 'Z', apodo: 'Z' });
    expect(voto('Z')).toBe('observador');
    mesa.votar(true, 'C', 'D');
    expect(mesa.p.votacion).toBeNull();
    // 1 de 3 en contra: vale. El suceso dice quién votó qué.
    expect(mesa.estadoDe(b)).toBe('aceptada');
    expect(mesa.estado.sucesos.at(-1)).toMatchObject({
      tipo: 'voto',
      vale: true,
      votos: [
        { jugadorId: 'A', vale: false },
        { jugadorId: 'C', vale: true },
        { jugadorId: 'D', vale: true },
      ],
    });
  });

  it('4: a los 10 s cierra; con empate o sin votos la palabra vale', () => {
    const sinVotos = new Mesa(3);
    const a = sinVotos.jugar();
    sinVotos.impugnar('B', a);
    sinVotos.pasar(10_500);
    expect(sinVotos.estadoDe(a)).toBe('aceptada');

    const empate = new Mesa(3);
    const b = empate.jugar();
    empate.impugnar('B', b);
    empate.votar(false, 'B');
    empate.votar(true, 'C');
    expect(empate.estadoDe(b)).toBe('aceptada');
  });

  it('5: si vale no se vuelve a impugnar y el turno sigue con 3 s como mínimo', () => {
    const mesa = new Mesa(3);
    mesa.pasar(8_000);
    const a = mesa.jugar('ana');
    const b = mesa.jugar('barco');
    mesa.impugnar('B', a);
    mesa.votar(false, 'B', 'C');
    mesa.pasar(2_000); // al reintento de A le queda 1 s
    mesa.impugnar('C', b);
    mesa.votar(true, 'A', 'C');
    expect(mesa.turno()).toEqual(['A', 'reintento', 3_000]);
    expect(mesa.probar({ tipo: 'impugnar', jugadorId: 'C', jugadaId: b.id })).toBe('ventana_cerrada');
  });

  it('6 (caso): A juega, B lleva 2 s, se rechaza a A: reintenta A y luego B con 10 s', () => {
    const mesa = new Mesa(3);
    mesa.pasar(1_000);
    const a = mesa.jugar('ana');
    mesa.pasar(2_000);
    mesa.impugnar('C', a);
    mesa.votar(false, 'B', 'C');
    expect(mesa.p.letras.A).toBeNull();
    expect(mesa.turno()).toEqual(['A', 'reintento', 9_000]);
    mesa.jugar('barco');
    expect(mesa.turno()).toEqual(['B', 'normal', 10_000]);
  });

  it('6: el reintento tiene 3 s como mínimo', () => {
    const mesa = new Mesa(3);
    mesa.pasar(9_000);
    const a = mesa.jugar();
    mesa.impugnar('B', a);
    mesa.votar(false, 'B', 'C');
    expect(mesa.turno()).toEqual(['A', 'reintento', 3_000]);
  });

  it('7 (caso): con C en turno se rechaza a A: reintenta A, sigue C y lo de B se mantiene', () => {
    const mesa = new Mesa(3);
    const a = mesa.jugar('ana');
    const b = mesa.jugar('barco');
    mesa.pasar(1_000);
    mesa.impugnar('B', a);
    mesa.votar(false, 'B', 'C');
    expect(mesa.turno()?.slice(0, 2)).toEqual(['A', 'reintento']);
    mesa.jugar('casa');
    expect(mesa.turno()).toEqual(['C', 'normal', 10_000]);
    expect(mesa.p.letras.B).toBe(b.id);
    expect(mesa.estadoDe(b)).toBe('abierta');
  });

  it('7 (caso): rechazan a B durante el reintento de A: B, luego A con su resto, luego C', () => {
    const mesa = new Mesa(3);
    mesa.pasar(1_000);
    const a = mesa.jugar('ana');
    mesa.pasar(1_000);
    const b = mesa.jugar('barco');
    mesa.impugnar('C', a);
    mesa.votar(false, 'B', 'C');
    expect(mesa.turno()).toEqual(['A', 'reintento', 9_000]);
    mesa.pasar(2_000);
    mesa.impugnar('C', b);
    mesa.votar(false, 'A', 'C');
    expect(mesa.turno()).toEqual(['B', 'reintento', 9_000]);
    mesa.jugar('dado');
    expect(mesa.turno()).toEqual(['A', 'reintento', 7_000]);
    mesa.jugar('elefante');
    expect(mesa.turno()).toEqual(['C', 'normal', 10_000]);
  });

  it('7 (caso): con dos, A reintenta y después juega su turno normal con 10 s', () => {
    const mesa = new Mesa(2);
    const a = mesa.jugar('ana');
    mesa.jugar('barco');
    mesa.pasar(1_000);
    mesa.impugnar('B', a);
    mesa.votar(false, 'B');
    expect(mesa.turno()?.slice(0, 2)).toEqual(['A', 'reintento']);
    mesa.jugar('casa');
    expect(mesa.turno()).toEqual(['A', 'normal', 10_000]);
    mesa.jugar('dado');
    expect(mesa.turno()?.[0]).toBe('B');
  });

  it('8: la última palabra espera todas las ventanas y sigue el siguiente tras el disco nuevo', () => {
    const mesa = new Mesa(3);
    for (let i = 0; i < 20; i++) mesa.jugar();
    mesa.pasar(5_000);
    expect(mesa.p.fase).toBe('cierre');
    mesa.pasar(500);
    expect(mesa.p.fase).toBe('cuenta');
    expect(mesa.p.vivos).toEqual(['A', 'B', 'C']);
  });

  it('8 (caso): última letra rechazada: se libera, reintenta el autor y vuelve a cierre', () => {
    const mesa = new Mesa(3);
    for (let i = 0; i < 19; i++) mesa.jugar();
    const ultima = mesa.jugar();
    expect(mesa.p.fase).toBe('cierre');
    mesa.impugnar('A', ultima);
    mesa.votar(false, 'A', 'C');
    expect(mesa.p.fase).toBe('turno');
    expect(mesa.p.letras[ultima.letra]).toBeNull();
    expect(mesa.turno()?.slice(0, 2)).toEqual(['B', 'reintento']);
    mesa.jugar(`${ultima.letra}otra`);
    expect(mesa.p.fase).toBe('cierre');
    expect(mesa.p.turno).toBeNull();
  });

  it('9: el eliminado sale, sus jugadas abiertas quedan aceptadas y las ajenas siguen', () => {
    const mesa = new Mesa(3);
    const a = mesa.jugar();
    mesa.pasar(1_000);
    const b = mesa.jugar();
    mesa.hacer({ tipo: 'expulsar', jugadorId: 'A' });
    expect(mesa.p.vivos).toEqual(['B', 'C']);
    expect([mesa.estadoDe(a), mesa.estadoDe(b)]).toEqual(['aceptada', 'abierta']);
  });

  it('10 (caso): A agota su reintento con la ventana de B abierta: cierre y gana B', () => {
    const mesa = new Mesa(2);
    mesa.pasar(8_000);
    const a = mesa.jugar('ana');
    mesa.jugar('barco');
    mesa.impugnar('B', a);
    mesa.votar(false, 'B');
    expect(mesa.turno()).toEqual(['A', 'reintento', 3_000]);
    mesa.pasar(3_500);
    expect(mesa.p.fase).toBe('cierre');
    expect(mesa.p.vivos).toEqual(['B']);
    mesa.pasar(2_000);
    expect([mesa.p.fase, mesa.p.ganadorId, mesa.puntos('B')]).toEqual(['finRonda', 'B', 1]);
  });

  it('10: si la palabra del único vivo se rechaza y no la reintenta, nadie suma', () => {
    const mesa = new Mesa(2);
    mesa.pasar(8_000);
    const a = mesa.jugar('ana');
    const b = mesa.jugar('barco');
    mesa.impugnar('B', a);
    mesa.votar(false, 'B');
    mesa.pasar(3_500); // A agota su reintento
    expect([mesa.p.fase, mesa.p.vivos]).toEqual(['cierre', ['B']]);
    mesa.impugnar('A', b);
    mesa.votar(false, 'A');
    expect(mesa.turno()?.slice(0, 2)).toEqual(['B', 'reintento']);
    mesa.pasar(11_000);
    expect([mesa.p.fase, mesa.p.ganadorId]).toEqual(['finRonda', null]);
    expect(mesa.estado.jugadores.every((j) => j.puntos === 0)).toBe(true);
  });

  it('10: el único vivo no gana mientras le falte un reintento', () => {
    const mesa = new Mesa(2);
    const a1 = mesa.jugar('ana');
    mesa.jugar('barco');
    mesa.pasar(4_000);
    mesa.jugar('casa'); // turno de B
    mesa.hacer({ tipo: 'expulsar', jugadorId: 'B' });
    expect(mesa.p.fase).toBe('cierre');
    mesa.hacer({ tipo: 'unir', jugadorId: 'B', apodo: 'B' });
    mesa.impugnar('B', a1);
    mesa.votar(false, 'B');
    mesa.pasar(2_000); // cierra la ventana de "casa" durante el reintento
    expect(mesa.p.fase).toBe('turno');
    expect(mesa.turno()?.slice(0, 2)).toEqual(['A', 'reintento']);
    mesa.jugar('dado');
    mesa.pasar(5_500);
    expect([mesa.p.fase, mesa.p.ganadorId]).toEqual(['finRonda', 'A']);
  });

  it('11: la tercera palabra rechazada en un turno elimina al autor', () => {
    const mesa = new Mesa(3);
    let jugada = mesa.jugar('ana');
    for (const palabra of ['barco', 'casa']) {
      mesa.impugnar('B', jugada);
      mesa.votar(false, 'B', 'C');
      jugada = mesa.jugar(palabra);
    }
    mesa.impugnar('B', jugada);
    mesa.votar(false, 'B', 'C');
    expect(mesa.p.vivos).toEqual(['B', 'C']);
    expect(mesa.turno()?.slice(0, 2)).toEqual(['B', 'normal']);
    expect(mesa.estado.sucesos.at(-1)).toMatchObject({ tipo: 'eliminado', motivo: 'rechazos' });
  });

  it('12: una palabra rechazada no se admite de nuevo', () => {
    const mesa = new Mesa(3);
    const a = mesa.jugar('Árbol');
    mesa.impugnar('B', a);
    mesa.votar(false, 'B', 'C');
    const turnoId = mesa.p.turno!.id;
    expect(mesa.probar({ tipo: 'jugar', jugadorId: 'A', turnoId, palabra: 'ARBOL' })).toBe('ya_rechazada');
    mesa.jugar('arroz');
  });
});

describe('expulsión y desconexiones', () => {
  it('caso: expulsar al autor durante su votación acepta la palabra y sigue el turno', () => {
    const mesa = new Mesa(3);
    const a = mesa.jugar();
    mesa.pasar(8_000);
    mesa.jugar();
    mesa.pasar(8_000);
    const c = mesa.jugar(); // turno de A
    mesa.pasar(1_000);
    mesa.impugnar('A', c);
    mesa.pasar(5_000);
    mesa.hacer({ tipo: 'expulsar', jugadorId: 'C' });
    expect(mesa.p.votacion).toBeNull();
    expect(mesa.estadoDe(c)).toBe('aceptada');
    expect(mesa.turno()).toEqual(['A', 'normal', 9_000]);
    expect(a.id).toBeLessThan(c.id);
  });

  it('caso: expulsar a quien está en turno pasa al siguiente; si queda uno, gana', () => {
    const mesa = new Mesa(3);
    mesa.hacer({ tipo: 'expulsar', jugadorId: 'A' });
    expect(mesa.turno()).toEqual(['B', 'normal', 10_000]);
    mesa.hacer({ tipo: 'expulsar', jugadorId: 'B' });
    expect(mesa.p.ganadorId).toBe('C');
  });

  it('caso: jugar durante la votación responde en_pausa', () => {
    const mesa = new Mesa(3);
    const a = mesa.jugar();
    mesa.impugnar('C', a);
    const turnoId = mesa.p.turno!.id;
    expect(mesa.probar({ tipo: 'jugar', jugadorId: 'B', turnoId, palabra: 'barco' })).toBe('en_pausa');
  });

  it('el voto emitido cuenta; a quien no votó se le deja de esperar y puede volver', () => {
    const mesa = new Mesa(4);
    const a = mesa.jugar();
    mesa.impugnar('B', a);
    mesa.votar(false, 'B');
    mesa.conectar('B', false);
    mesa.conectar('D', false);
    expect(mesa.p.votacion).not.toBeNull();
    mesa.conectar('D', true);
    mesa.conectar('D', false);
    mesa.votar(false, 'C');
    expect(mesa.p.votacion).toBeNull();
    expect(mesa.estadoDe(a)).toBe('rechazada');
  });

  it('si se van todos los votantes la votación cierra a su tiempo y la palabra vale', () => {
    const mesa = new Mesa(3);
    mesa.hacer({ tipo: 'unir', jugadorId: 'Z', apodo: 'Z' }); // observador: evita la pausa
    const a = mesa.jugar();
    mesa.impugnar('B', a);
    mesa.conectar('B', false);
    mesa.conectar('C', false);
    mesa.pasar(9_000);
    expect(mesa.p.votacion).not.toBeNull();
    mesa.pasar(1_500);
    expect(mesa.estadoDe(a)).toBe('aceptada');
  });

  it('el autor o quien está en turno desconectado pierde al vencer su reloj', () => {
    const mesa = new Mesa(3);
    const a = mesa.jugar();
    mesa.impugnar('B', a);
    mesa.conectar('A', false);
    mesa.votar(false, 'B', 'C');
    expect(mesa.turno()?.slice(0, 2)).toEqual(['A', 'reintento']);
    mesa.pasar(10_500);
    expect(mesa.p.vivos).toEqual(['B', 'C']);
  });

  it('con un solo conectado se congela todo; si vuelve alguien continúa', () => {
    const mesa = new Mesa(2);
    const a = mesa.jugar();
    mesa.pasar(1_000);
    mesa.conectar('B', false);
    expect(mesa.p.pausaDesde).toBe(mesa.t);
    mesa.pasar(14_000);
    expect(mesa.probar({ tipo: 'impugnar', jugadorId: 'A', jugadaId: a.id })).toBe('en_pausa');
    mesa.conectar('B', true);
    expect(mesa.turno()).toEqual(['B', 'normal', 9_000]);
    expect(mesa.p.jugadas[0]!.ventanaHasta - mesa.t).toBe(4_000);
  });

  it('a los 10 min de pausa vuelve a la sala de espera', () => {
    const mesa = new Mesa(2);
    mesa.conectar('B', false);
    mesa.pasar(ESPERA_MS - 1_000);
    expect(mesa.estado.partida).not.toBeNull();
    mesa.pasar(1_000);
    expect(mesa.estado.partida).toBeNull();
    expect(mesa.estado.sucesos.at(-1)).toMatchObject({ tipo: 'partida_detenida' });
    expect(mesa.estado.jugadores).toHaveLength(2);
  });

  it('una partida en pausa se puede terminar sin esperar; una en juego, no', () => {
    const mesa = new Mesa(2);
    expect(mesa.probar({ tipo: 'detener' })).toBe('en_curso');
    mesa.conectar('B', false);
    mesa.hacer({ tipo: 'detener' });
    expect(mesa.estado.partida).toBeNull();
    expect(mesa.estado.sucesos.at(-1)).toMatchObject({ tipo: 'partida_detenida' });
    expect(mesa.estado.jugadores).toHaveLength(2);
  });

  it('a la ronda nueva entran solo los conectados; quien llega a mitad observa', () => {
    const mesa = new Mesa(3);
    mesa.hacer({ tipo: 'unir', jugadorId: 'Z', apodo: 'Z' });
    expect(mesa.p.orden).not.toContain('Z');
    mesa.conectar('C', false);
    mesa.pasar(25_000);
    expect(mesa.p.fase).toBe('finRonda');
    mesa.pasar(5_500);
    expect(mesa.p.orden).toEqual(['A', 'B', 'Z']);
  });

  it('durante la partida salir conserva el asiento', () => {
    const mesa = new Mesa(3);
    mesa.hacer({ tipo: 'salir', jugadorId: 'C' });
    expect(mesa.estado.jugadores.find((j) => j.id === 'C')?.conectado).toBe(false);
    const espera = new Mesa(3, false);
    espera.hacer({ tipo: 'salir', jugadorId: 'C' });
    expect(espera.estado.jugadores).toHaveLength(2);
  });

  it('el sentido de los votos no está en lo público hasta cerrar', () => {
    const mesa = new Mesa(4);
    mesa.impugnar('B', mesa.jugar());
    mesa.votar(false, 'B');
    const { jugadores, partida, sucesos } = mesa.estado;
    expect(JSON.stringify({ jugadores, partida, sucesos })).not.toContain('"vale"');
  });
});
