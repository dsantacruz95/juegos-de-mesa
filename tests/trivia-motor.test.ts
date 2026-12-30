// Las reglas de Trivia, una por una.
import { describe, expect, it } from 'vitest';
import {
  ELEGIR_MS,
  GIRAR_MS,
  GIRO_MS,
  GRACIA_MS,
  MAX_DESEMPATES,
  ordenados,
  RESULTADO_MS,
  RULETA,
  TOPE_MS,
} from '../src/juegos/trivia/motor';
import { sortear } from '../src/juegos/trivia/motor/sorteo';
import { MATERIAS } from '../src/juegos/trivia/preguntas/tipos';
import { bancoDePrueba, ids, partida, sala, semilla } from './trivia-apoyo';

const SEIS = MATERIAS.slice(0, 6);

describe('la ronda', () => {
  it('empieza con dos, en orden al azar, y no con uno', () => {
    expect(sala(1).iniciar()).toBe('faltan_jugadores');
    const primeros = new Set(Array.from({ length: 12 }, (_, i) => {
      const s = sala(4, {}, i + 1);
      expect(s.iniciar()).toBeNull();
      return s.p.turno.de;
    }));
    expect(primeros.size).toBeGreaterThan(1);
  });

  it('solo gira quien tiene la ruleta y para donde dice la casilla', () => {
    const s = partida(3);
    expect(s.p).toMatchObject({ fase: 'gira', ronda: 1, casilla: null, materia: null });
    expect(s.girar('b')).toBe('no_te_toca');
    expect(s.girar('a')).toBeNull();
    expect(s.girar('a')).toBe('a_destiempo');
    const { casilla } = s.p;
    expect(casilla).not.toBeNull();
    s.pasar(GIRO_MS);
    expect(s.p.casilla).toBe(casilla);
    if (RULETA[casilla!] !== 'viti') expect(s.p).toMatchObject({ fase: 'pregunta', materia: RULETA[casilla!] });
  });

  it('gira sola si nadie la gira', () => {
    const s = partida(2);
    s.pasar(GIRAR_MS - 1_000);
    expect(s.p.fase).toBe('gira');
    s.pasar(1_000);
    expect(s.p.fase).toBe('girando');
  });

  it('acertar prende un foco, o dos con la ruleta; fallar no quita', () => {
    const s = partida(3);
    s.parar('cine');
    expect(s.p.va).toEqual({ a: { materia: 'cine', por: 'doble' }, b: { materia: 'cine', por: 'foco' }, c: { materia: 'cine', por: 'foco' } });
    s.responden('a', 'b');
    expect([s.k('a').focos, s.k('b').focos, s.k('c').focos]).toEqual([2, 1, 0]);
    s.seguir();
    s.ronda('peru');
    expect([s.k('a').focos, s.k('b').focos, s.k('c').focos]).toEqual([2, 1, 0]);
  });

  it('se cierra cuando responden todos, o al vencer con su margen', () => {
    const s = partida(2);
    s.parar('arte');
    s.bien('a');
    expect(s.p.fase).toBe('pregunta');
    s.pasar(20_000);
    expect(s.p.fase).toBe('pregunta');
    s.pasar(GRACIA_MS);
    expect(s.p.fase).toBe('resultado');
    expect(s.p.notas).toEqual({ a: { opcion: s.correcta('a'), acerto: true }, b: { opcion: null, acerto: false } });
  });

  it('solo cuenta la primera respuesta, y nada fuera de su ronda', () => {
    const s = partida(3);
    s.parar('arte');
    s.mal('a');
    expect(s.bien('a')).toBeNull();
    expect(s.hacer({ tipo: 'responder', ronda: s.p.ronda - 1, opcion: 0 }, 'b')).toBe('a_destiempo');
    expect(s.hacer({ tipo: 'responder', ronda: s.p.ronda, opcion: 0 }, 'nadie')).toBe('no_juegas');
    s.bien('b');
    s.bien('c');
    expect(s.p.notas!.a!.acerto).toBe(false);
    expect(s.responder('b', 0)).toBe('a_destiempo');
  });

  it('repetir la misma respuesta no sube la versión', () => {
    const s = partida(3);
    s.parar('arte');
    s.bien('a');
    const { version } = s.e;
    s.bien('a');
    expect(s.e.version).toBe(version);
  });

  it('acierta y sigue, hasta tres seguidas; falla y pasa', () => {
    const s = partida(3);
    s.ronda('cine', 'a');
    expect(s.p.turno).toEqual({ de: 'a', seguidas: 2 });
    s.poner('a', { focos: 0 });
    s.ronda('cine', 'a');
    s.poner('a', { focos: 0 });
    expect(s.p.turno).toEqual({ de: 'a', seguidas: 3 });
    s.ronda('cine', 'a');
    expect(s.p.turno).toEqual({ de: 'b', seguidas: 1 });
    s.ronda('cine', 'a');
    expect(s.p.turno.de).toBe('c');
    s.ronda('cine');
    expect(s.p.turno.de).toBe('a');
  });

  it('con más de diez, hasta dos seguidas', () => {
    const s = partida(11);
    s.ronda('cine', 'a');
    s.poner('a', { focos: 0 });
    expect(s.p.turno.de).toBe('a');
    s.ronda('cine', 'a');
    expect(s.p.turno.de).toBe('b');
  });

  it('dos preguntas con la misma respuesta no salen en la misma partida si queda otra', () => {
    // Quince respuestas en treinta preguntas, y tres comparten la primera.
    const banco = bancoDePrueba(31);
    const lista = banco.cine.map((p, i) => ({ ...p, correcta: i % 2 ? `SÍ ${i % 15}` : `sí ${i % 15}` }));
    for (let semillaDe = 1; semillaDe <= 20; semillaDe++) {
      const azar = semilla(semillaDe);
      const dichas: string[] = [];
      let usadas: number[] = [];
      for (let n = 0; n < 31; n++) {
        const s = sortear({ ...banco, cine: lista }, 'cine', usadas, azar);
        usadas = s.usadas;
        dichas.push(s.viva.opciones[s.viva.correcta]!.toLowerCase());
      }
      expect(new Set(usadas).size).toBe(31);
      expect(new Set(dichas.slice(0, 15)).size).toBe(15);
      // Cuando ya no queda otra, vuelve la que se dijo hace más.
      expect(dichas.slice(15, 30)).toEqual(dichas.slice(0, 15));
    }
  });

  it('agotada la materia, no vuelve ninguna de las recientes', () => {
    const banco = bancoDePrueba(10);
    const azar = semilla(3);
    let usadas: number[] = [];
    for (let n = 0; n < 60; n++) {
      const recientes = usadas.slice(-5);
      ({ usadas } = sortear(banco, 'arte', usadas, azar));
      expect(recientes).not.toContain(usadas.at(-1));
    }
    expect(sortear(bancoDePrueba(1), 'arte', [0], azar).usadas).toEqual([0]);
  });

  it('no repite preguntas hasta agotar la materia, tampoco en otra partida', () => {
    const s = sala(2, {}, 1, bancoDePrueba(5));
    s.iniciar();
    const textos: string[] = [];
    for (let i = 0; i < 5; i++) {
      if (i === 3) {
        s.hacer({ tipo: 'terminar', partida: s.p.id });
        s.iniciar();
      }
      s.parar('cine');
      textos.push(s.e.privado.vivas.cine!.texto);
      s.responden();
      s.seguir();
    }
    expect(new Set(textos).size).toBe(5);
    s.parar('cine');
    expect(textos).toContain(s.e.privado.vivas.cine!.texto);
  });

  it('la correcta queda en cualquiera de los cuatro lugares', () => {
    const veces = [0, 0, 0, 0];
    const s = partida(2);
    for (let i = 0; i < 200; i++) {
      s.poner('a', { focos: 0 });
      s.poner('b', { focos: 0 });
      s.parar('mundo');
      veces[s.correcta('a')]!++;
      s.responden();
      s.seguir();
    }
    for (const n of veces) expect(n).toBeGreaterThan(30);
  });
});

describe('ir por un personaje', () => {
  it('con tres focos y la ruleta no gira: elige, y todos responden la suya', () => {
    const s = partida(3);
    s.poner('a', { focos: 2 });
    s.ronda('cine', 'a');
    expect(s.p).toMatchObject({ fase: 'elige', turno: { de: 'a' }, casilla: null });
    expect(s.girar('a')).toBe('a_destiempo');
    expect(s.elegir('peru', 'b')).toBe('a_destiempo');
    expect(s.elegir('peru')).toBeNull();
    expect(s.p.va).toEqual({ a: { materia: 'peru', por: 'personaje' }, b: { materia: 'peru', por: 'foco' }, c: { materia: 'peru', por: 'foco' } });
    s.responden('a', 'c');
    expect(s.k('a')).toMatchObject({ focos: 0, personajes: ['peru'] });
    expect(s.k('c').focos).toBe(1);
    expect(s.e.sucesos.at(-1)).toMatchObject({ tipo: 'personaje', de: 'a', materia: 'peru' });
  });

  it('si falla queda con dos', () => {
    const s = partida(2);
    s.poner('a', { focos: 3 });
    s.ronda('cine', 'a');
    s.elegir('peru');
    s.responden('b');
    expect(s.k('a')).toMatchObject({ focos: 2, personajes: [] });
  });

  it('puede elegir desde el resultado, y entonces no se espera', () => {
    const s = partida(2);
    s.poner('a', { focos: 1 });
    s.parar('cine');
    s.responden('a');
    expect(s.p.fase).toBe('resultado');
    expect(s.elegir('mundo')).toBeNull();
    const { version } = s.e;
    s.elegir('mundo');
    expect(s.e.version).toBe(version);
    s.seguir();
    expect(s.p).toMatchObject({ fase: 'pregunta', materia: 'mundo' });
  });

  it('sin la ruleta tiene su propia pregunta mientras los demás responden la de todos', () => {
    const s = partida(3);
    s.poner('b', { focos: 3 });
    s.girar();
    expect(s.elegir('historia', 'b')).toBeNull();
    s.parar('cine');
    expect(s.p.va.b).toEqual({ materia: 'historia', por: 'personaje' });
    expect(Object.keys(s.e.privado.vivas).sort()).toEqual(['cine', 'historia']);
    s.responden('b');
    expect(s.k('b')).toMatchObject({ focos: 0, personajes: ['historia'] });
  });

  it('si no elige a tiempo le toca uno que le falte', () => {
    const s = partida(2);
    s.poner('a', { focos: 3, personajes: [...SEIS.slice(0, 5)] });
    s.poner('b', { focos: 3, personajes: ['peru'] });
    s.ronda('cine', 'a');
    expect(s.p.fase).toBe('elige');
    s.pasar(ELEGIR_MS);
    expect(s.p.fase).toBe('pregunta');
    expect(s.k('a').personajes).not.toContain(s.p.va.a!.materia);
    expect(s.p.va.b!.materia).not.toBe('peru');
  });

  it('no se elige uno que ya tiene, ni con menos de tres focos', () => {
    const s = partida(2);
    s.poner('a', { focos: 3, personajes: ['peru'] });
    expect(s.elegir('peru')).toBe('a_destiempo');
    expect(s.elegir('mundo', 'b')).toBe('a_destiempo');
    expect(s.elegir('mundo')).toBeNull();
  });

  it('si solo le falta uno, no se pregunta cuál', () => {
    const s = partida(2);
    s.poner('a', { focos: 1, personajes: [...SEIS] });
    s.ronda('cine', 'a');
    expect(s.p).toMatchObject({ fase: 'pregunta', materia: MATERIAS[6] });
  });

  it('en la casilla Viti va directo, sin gastar focos', () => {
    for (const acierta of [true, false]) {
      const s = partida(2);
      s.poner('a', { focos: 1 });
      s.parar('viti');
      expect(s.p.fase).toBe('elige');
      s.elegir('arte');
      expect(s.p.va).toEqual({ a: { materia: 'arte', por: 'viti' }, b: { materia: 'arte', por: 'foco' } });
      s.responden(...(acierta ? ['a'] : []));
      expect(s.k('a')).toMatchObject({ focos: 1, personajes: acierta ? ['arte'] : [] });
    }
  });
});

describe('Quita dos', () => {
  it('borra dos malas, una sola vez por partida, y nunca la correcta', () => {
    const s = partida(2);
    s.parar('cine');
    expect(s.quitar('a')).toBeNull();
    const fuera = s.e.privado.quitadas.a!;
    expect(fuera).toHaveLength(2);
    expect(fuera).not.toContain(s.correcta('a'));
    expect(s.responder('a', fuera[0]!)).toBe('a_destiempo');
    expect(s.quitar('a')).toBe('sin_comodin');
    s.responden('a');
    s.seguir();
    s.parar('arte');
    expect(s.quitar('a')).toBe('sin_comodin');
    s.bien('b');
    expect(s.quitar('b')).toBe('a_destiempo');
  });

  it('vuelve en la partida siguiente', () => {
    const s = partida(2);
    s.parar('cine');
    s.quitar('a');
    s.hacer({ tipo: 'terminar', partida: s.p.id });
    s.iniciar();
    expect(s.k('a').comodin).toBe(true);
  });
});

describe('ganar', () => {
  it('gana quien junta los siete, o cuatro en la corta', () => {
    for (const meta of [7, 4] as const) {
      const s = partida(3, { meta });
      s.poner('a', { focos: 3, personajes: MATERIAS.slice(0, meta - 1) });
      s.ronda('cine', 'a');
      if (s.p.fase === 'elige') s.elegir(MATERIAS[6]);
      s.responden('a', 'b');
      expect(s.p.fase).toBe('resultado');
      s.seguir();
      expect(s.p).toMatchObject({ fase: 'finPartida', ganadores: ['a'], hasta: null });
      expect(s.iniciar()).toBeNull();
    }
  });

  const empatados = () => {
    const s = partida(3, { meta: 4 });
    for (const id of ['a', 'b']) s.poner(id, { focos: 3, personajes: [...MATERIAS.slice(0, 3)] });
    s.hacer({ tipo: 'elegir', partida: s.p.id, materia: 'cine' }, 'a');
    s.parar('arte');
    if (s.p.fase !== 'pregunta') throw new Error(s.p.fase);
    s.e = structuredClone(s.e);
    s.p.va.a = { materia: 'arte', por: 'viti' };
    s.responden('a', 'b');
    s.seguir();
    return s;
  };

  it('si dos completan a la vez, desempatan: la ruleta gira sola y los demás miran', () => {
    const s = empatados();
    expect(s.p).toMatchObject({ fase: 'girando', desempate: { entre: ['a', 'b'], van: 1 } });
    expect(RULETA[s.p.casilla!]).not.toBe('viti');
    s.pasar(GIRO_MS);
    expect(Object.keys(s.p.va)).toEqual(['a', 'b']);
    expect(s.responder('c', 0)).toBe('no_juegas');
    s.responden('b');
    s.seguir();
    expect(s.p).toMatchObject({ fase: 'finPartida', ganadores: ['b'] });
  });

  it('si siguen iguales tras tres preguntas, ganan juntos', () => {
    const s = empatados();
    for (let i = 0; i < MAX_DESEMPATES; i++) {
      expect(s.p.desempate!.van).toBe(i + 1);
      s.pasar(GIRO_MS);
      s.responden(...(i % 2 ? [] : ['a', 'b']));
      s.seguir();
    }
    expect(s.p).toMatchObject({ fase: 'finPartida', ganadores: ['a', 'b'] });
  });

  it('a los treinta minutos gana quien va primero, al terminar la ronda', () => {
    const s = partida(3);
    s.poner('b', { personajes: ['peru'], focos: 1 });
    s.poner('c', { personajes: ['cine'], focos: 0 });
    let rondas = 0;
    while (s.p.fase !== 'finPartida' && rondas++ < 200) {
      if (s.p.fase === 'elige') s.pasar(ELEGIR_MS);
      else s.ronda('cine');
    }
    expect(s.p.ganadores).toEqual(['b']);
    expect(s.ahora).toBeGreaterThanOrEqual(TOPE_MS);
    expect(s.ahora).toBeLessThan(TOPE_MS + 60_000);
  });

  it('quien dirige la puede cerrar: gana quien va primero, o nadie', () => {
    const s = partida(3);
    s.hacer({ tipo: 'terminar', partida: s.p.id });
    expect(s.p).toMatchObject({ fase: 'finPartida', ganadores: [] });
    s.iniciar();
    s.poner('b', { focos: 2 });
    expect(s.hacer({ tipo: 'terminar', partida: s.p.id - 1 })).toBe('a_destiempo');
    s.hacer({ tipo: 'terminar', partida: s.p.id });
    expect(s.p.ganadores).toEqual(['b']);
  });

  it('la tabla va por personajes y luego por focos', () => {
    const s = partida(3);
    s.poner('a', { focos: 3 });
    s.poner('b', { personajes: ['peru'] });
    s.poner('c', { personajes: ['cine'], focos: 1 });
    expect(ordenados(s.p.competidores).map((k) => k.id)).toEqual(['c', 'b', 'a']);
  });
});

describe('equipos', () => {
  const dos = () => partida(5, { equipos: 2 });

  it('se reparten parejo, se cambian y se mezclan antes de empezar', () => {
    const s = sala(5, { equipos: 2 });
    expect(s.e.jugadores.map((j) => j.equipo)).toEqual([0, 1, 0, 1, 0]);
    expect(s.hacer({ tipo: 'equipo', equipo: 1 }, 'a')).toBeNull();
    expect(s.e.jugadores[0]!.equipo).toBe(1);
    expect(s.hacer({ tipo: 'equipo', equipo: 2 }, 'a')).toBe('a_destiempo');
    s.hacer({ tipo: 'mezclar' });
    expect(s.e.jugadores.filter((j) => j.equipo === 0)).toHaveLength(3);
    s.hacer({ tipo: 'configurar', opciones: { ...s.e.opciones, equipos: 0 } });
    expect(s.e.jugadores.every((j) => j.equipo === null)).toBe(true);
    s.hacer({ tipo: 'configurar', opciones: { ...s.e.opciones, equipos: 4 } });
    expect(new Set(s.e.jugadores.map((j) => j.equipo)).size).toBe(4);
    s.iniciar();
    expect(s.hacer({ tipo: 'equipo', equipo: 1 }, 'a')).toBe('en_curso');
    expect(s.hacer({ tipo: 'mezclar' })).toBe('en_curso');
  });

  it('no empieza con todos en el mismo', () => {
    const s = sala(2, { equipos: 2 });
    s.hacer({ tipo: 'equipo', equipo: 0 }, 'b');
    expect(s.iniciar()).toBe('faltan_equipos');
  });

  it('una respuesta por equipo: la más votada, y se puede cambiar', () => {
    const s = dos();
    s.parar('cine');
    s.mal('a');
    s.bien('c');
    s.bien('b');
    s.bien('a');
    expect(s.p.fase).toBe('pregunta');
    s.mal('e');
    s.mal('d');
    expect(s.p.notas).toMatchObject({ e0: { acerto: true }, e1: { acerto: true } });
    expect([s.k('a').focos, s.k('b').focos]).toEqual([2, 1]);
  });

  it('en un empate de votos decide el capitán; si no votó por una de ellas, la que llegó primero', () => {
    for (const [capitan, acerto] of [['a', false], ['c', true], ['e', true]] as const) {
      const s = dos();
      s.poner('a', { capitan });
      s.parar('cine');
      s.bien('c');
      s.mal('a');
      s.pasar(21_000);
      expect(s.p.notas!.e0!.acerto).toBe(acerto);
    }
  });

  it('un solo Quita dos por equipo, y los votos por una borrada se pierden', () => {
    const s = dos();
    s.parar('cine');
    for (const [i, id] of ['a', 'c', 'e'].entries()) s.mal(id, i + 1);
    expect(s.quitar('c')).toBeNull();
    expect(s.quitar('a')).toBe('sin_comodin');
    const quedan = Object.keys(s.e.privado.respuestas);
    expect(quedan).toHaveLength(1);
    expect(s.e.privado.quitadas.e0).not.toContain(s.e.privado.respuestas[quedan[0]!]);
  });

  it('el capitán rota entre los conectados', () => {
    const s = dos();
    const capitanes = [s.k('a').capitan];
    for (let i = 0; i < 3; i++) {
      s.ronda('cine');
      capitanes.push(s.k('a').capitan);
    }
    expect(capitanes).toEqual(['a', 'c', 'e', 'a']);
    s.hacer({ tipo: 'conexion', conectado: false }, 'a');
    expect(s.k('c').capitan).toBe('c');
  });

  it('quien llega tarde entra al que tiene menos gente', () => {
    const s = dos();
    s.unir('z');
    expect(s.k('z').id).toBe('e1');
  });
});

describe('entradas y salidas', () => {
  it('quien llega a media partida entra desde cero, al final del orden, y responde ya', () => {
    const s = partida(2);
    s.parar('cine');
    s.unir('c');
    expect(s.p.competidores.map((k) => k.id)).toEqual(['a', 'b', 'c']);
    expect(s.responder('c', 0)).toBe('no_juegas');
    s.responden();
    s.seguir();
    s.parar('cine');
    expect(s.p.va.c).toBeDefined();
  });

  it('quien se desconecta conserva lo suyo, no se le espera y su ruleta pasa', () => {
    const s = partida(3);
    s.poner('a', { focos: 2, personajes: ['peru'] });
    s.parar('cine');
    s.hacer({ tipo: 'conexion', conectado: false }, 'a');
    s.bien('b');
    s.mal('c');
    expect(s.p.fase).toBe('resultado');
    s.seguir();
    expect(s.p.turno.de).toBe('b');
    s.ronda('cine');
    s.ronda('cine');
    expect(s.p.turno.de).toBe('b');
    s.hacer({ tipo: 'conexion', conectado: true }, 'a');
    expect(s.k('a')).toMatchObject({ focos: 2, personajes: ['peru'] });
  });

  it('irse en plena partida conserva el lugar; que lo saquen, no', () => {
    const s = partida(4);
    s.poner('b', { focos: 2 });
    s.hacer({ tipo: 'salir' }, 'b');
    expect(s.k('b').focos).toBe(2);
    s.hacer({ tipo: 'expulsar' }, 'b');
    expect(s.p.competidores.map((k) => k.id)).toEqual(['a', 'c', 'd']);
    expect(s.e.sucesos.at(-1)).toMatchObject({ tipo: 'salio', apodo: 'B' });
  });

  it('si sacan a quien tiene la ruleta, pasa al siguiente', () => {
    const s = partida(3);
    s.girar();
    s.hacer({ tipo: 'expulsar' }, 'a');
    expect(s.p).toMatchObject({ fase: 'gira', turno: { de: 'b', seguidas: 1 } });
    // En plena pregunta la ronda se termina, y el que sigue estrena la ruleta en la próxima.
    s.parar('cine');
    s.hacer({ tipo: 'expulsar' }, 'b');
    expect(s.p.competidores).toHaveLength(1);
  });

  it('si sacan al de la ruleta en plena pregunta, la estrena quien sigue aunque falle esa', () => {
    const s = partida(4);
    s.parar('cine');
    s.hacer({ tipo: 'expulsar' }, 'a');
    s.responden();
    s.seguir();
    expect(s.p.turno).toEqual({ de: 'b', seguidas: 1 });
  });

  it('con uno solo la partida espera, y sigue con el tiempo que quedaba', () => {
    const s = partida(2);
    s.parar('cine');
    s.pasar(5_000);
    const tope = s.e.privado.tope;
    s.hacer({ tipo: 'conexion', conectado: false }, 'b');
    expect(s.p).toMatchObject({ fase: 'pregunta', hasta: null });
    expect(s.bien('a')).toBe('en_pausa');
    expect(s.quitar('a')).toBe('en_pausa');
    s.pasar(120_000);
    expect(s.p.fase).toBe('pregunta');
    s.hacer({ tipo: 'conexion', conectado: true }, 'b');
    expect(s.p.hasta! - s.ahora).toBe(15_000);
    expect(s.e.privado.tope - tope).toBe(120_000);
    expect(s.bien('a')).toBeNull();
  });

  it('en la espera, quien queda la puede cerrar', () => {
    const s = partida(2);
    s.poner('a', { focos: 1 });
    s.hacer({ tipo: 'conexion', conectado: false }, 'b');
    s.hacer({ tipo: 'terminar', partida: s.p.id });
    expect(s.p).toMatchObject({ fase: 'finPartida', ganadores: ['a'] });
  });

  it('en un desempate, si se va el rival gana quien queda', () => {
    const s = partida(3, { meta: 4 });
    s.e = structuredClone(s.e);
    for (const id of ['a', 'b']) s.k(id).personajes = [...MATERIAS.slice(0, 4)];
    s.p.fase = 'resultado';
    s.p.hasta = s.ahora;
    s.pasar(1_000);
    expect(s.p.desempate).not.toBeNull();
    s.hacer({ tipo: 'expulsar' }, 'a');
    expect(s.p).toMatchObject({ fase: 'finPartida', ganadores: ['b'] });
  });

  it('caben veinte', () => {
    const s = sala(20);
    expect(s.unir('z')).toBe('sala_llena');
    expect(s.iniciar()).toBeNull();
    expect(s.p.competidores.map((k) => k.id).sort()).toEqual(ids(20));
  });
});

describe('el reloj', () => {
  it('un hueco largo del anfitrión, o quedarse sin red, corre los límites', () => {
    const s = partida(2);
    s.parar('cine');
    const queda = () => s.p.hasta! - s.ahora;
    s.pasar(4_000);
    const antes = queda();
    s.ahora += 60_000;
    s.pasar(1);
    expect(queda()).toBeGreaterThanOrEqual(antes - 1);
    s.sinRed = true;
    s.pasar(30_000);
    expect(queda()).toBeGreaterThanOrEqual(antes - 1);
    expect(s.p.fase).toBe('pregunta');
  });

  it('el resultado dura lo mismo para todos', () => {
    const s = partida(2);
    s.parar('cine');
    s.responden();
    expect(s.p.hasta).toBe(s.ahora + RESULTADO_MS);
  });
});
