// La respuesta correcta no le llega a nadie antes del resultado, ni lo que respondieron los demás. Se comprueba con salas
// gemelas: si cambiando solo lo oculto para alguien cambia algo de lo que recibe, hay una fuga.
import * as v from 'valibot';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { competidorDe, type EstadoTrivia, type Opciones } from '../src/juegos/trivia/motor';
import { MATERIAS } from '../src/juegos/trivia/preguntas/tipos';
import { diferencia } from '../src/juegos/trivia/red/cambios';
import { MensajeAnfitrion } from '../src/juegos/trivia/red/mensajes';
import { vistaPara } from '../src/juegos/trivia/red/vista';
import type { DatosDeSala } from '../src/sala/nucleo/juego';
import { RedMemoria } from '../src/sala/transporte/memoria';
import type { Transport } from '../src/sala/transporte/tipos';
import { abrir, DATOS, ids, invitar, motorDe, partida, pasar, semilla, vistaDe, type Invitado } from './trivia-apoyo';

const texto = (e: EstadoTrivia, para: string | null) => JSON.stringify(vistaPara(e, DATOS, para));

/** La misma sala con otra respuesta y con todo lo que `para` no puede ver cambiado. */
function gemela(e: EstadoTrivia, para: string | null): EstadoTrivia {
  const g = structuredClone(e);
  const p = g.partida;
  const { vivas, respuestas, elegidos, quitadas } = g.privado;
  const mio = p ? competidorDe(p.competidores, para) : undefined;
  const cerrada = p?.fase === 'resultado';
  for (const m of MATERIAS) {
    const viva = vivas[m];
    if (!viva) continue;
    const laVe = m === p!.materia || (mio && p!.va[mio.id]?.materia === m);
    if (!laVe) vivas[m] = { texto: 'otra', opciones: ['1', '2', '3', '4'], correcta: 3 - viva.correcta, dato: 'otro' };
    else if (!cerrada) vivas[m] = { ...viva, correcta: (viva.correcta + 1) % 4, dato: viva.dato ? null : 'Un dato que antes no estaba.' };
  }
  for (const id of Object.keys(respuestas)) if (!mio?.miembros.includes(id)) respuestas[id] = (respuestas[id]! + 1) % 4;
  for (const k of p?.competidores ?? []) {
    if (k === mio) continue;
    if (k.id in elegidos) delete elegidos[k.id];
    else if (k.personajes.length < 7) elegidos[k.id] = MATERIAS.find((m) => !k.personajes.includes(m))!;
    if (k.id in quitadas) quitadas[k.id] = [0, 1];
    // Lo que marcó quien respondía otra pregunta.
    const nota = p!.notas?.[k.id];
    if (nota && nota.opcion !== null && p!.va[k.id]!.materia !== p!.materia) nota.opcion = (nota.opcion + 1) % 4;
  }
  g.privado.usadas = { peru: [1, 2, 3] };
  return g;
}

describe('salas gemelas', () => {
  /** Con `b` respondiendo su propia pregunta. */
  const enPregunta = (opciones: Partial<Opciones> = {}) => {
    const s = partida(6, opciones);
    s.poner('b', { focos: 3 });
    s.elegir('historia', s.k('b').capitan);
    s.parar('cine');
    return s;
  };
  const todos = [null, ...ids(6), 'recien-llegado'];

  it.each([0, 2])('con %i equipos, la vista no dice nada antes del resultado', (equipos) => {
    const s = enPregunta({ equipos });
    for (const hecho of [() => null, () => s.bien('a'), () => s.mal('b'), () => s.quitar('c')]) {
      hecho();
      for (const para of todos) {
        const g = gemela(s.e, para);
        expect(g.privado).not.toEqual(s.e.privado);
        expect(texto(g, para)).toBe(texto(s.e, para));
        const vista = vistaPara(s.e, DATOS, para);
        expect([vista.solucion, vista.notas, vista.mia?.solucion ?? null]).toEqual([null, null, null]);
      }
    }
  });

  it('solo quien va por un personaje recibe su pregunta', () => {
    const s = enPregunta();
    for (const para of todos) {
      const suya = vistaPara(s.e, DATOS, para).mia?.pregunta ?? null;
      expect(suya !== null).toBe(para === 'b');
      expect(texto(s.e, para).includes('historia ')).toBe(para === 'b');
    }
    s.responden();
    for (const para of todos) {
      const vista = vistaPara(s.e, DATOS, para);
      expect(vista.solucion).toEqual({ correcta: s.e.privado.vivas.cine!.correcta, dato: s.e.privado.vivas.cine!.dato });
      expect((vista.mia?.solucion ?? null) !== null).toBe(para === 'b');
      expect(vista.notas!.b!.opcion).toBeNull();
      expect(texto(gemela(s.e, para), para)).toBe(texto(s.e, para));
    }
  });

  it('acierte o falle, lo que reciben los demás es el mismo texto', () => {
    for (const equipos of [0, 2]) {
      const [acierta, falla] = [true, false].map((bien) => {
        const s = enPregunta({ equipos });
        const antes = s.e;
        if (bien) s.bien('a');
        else s.mal('a');
        return { antes, despues: s.e };
      });
      for (const para of todos) {
        const [a, b] = [acierta!, falla!].map(({ antes, despues }) => JSON.stringify(diferencia(vistaPara(antes, DATOS, para), vistaPara(despues, DATOS, para))));
        // Por equipos, los suyos ven su voto; nadie más.
        const lossuyos = equipos ? ['a', 'c', 'e'] : ['a'];
        expect(a === b).toBe(!lossuyos.includes(para!));
        expect(a!.length).toBe(b!.length);
        expect(a).not.toBe('null');
      }
    }
  });

  it('los votos de un equipo no los ve el otro, ni quien mira', () => {
    const s = enPregunta({ equipos: 2 });
    s.bien('a');
    s.bien('b');
    expect(Object.keys(vistaPara(s.e, DATOS, 'c').mia!.votos)).toEqual(['a']);
    expect(Object.keys(vistaPara(s.e, DATOS, 'd').mia!.votos)).toEqual(['b']);
    expect(vistaPara(s.e, DATOS, null).mia).toBeNull();
    // Que ya respondieron sí se ve.
    expect(vistaPara(s.e, DATOS, null).respondieron).toBe(0b11);
  });
});

describe('en una sala', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('cada texto que sale es válido y no dice nada oculto para quien lo recibe', { timeout: 60_000 }, async () => {
    let textos = 0;
    let conSolucion = 0;
    const fugas: string[] = [];
    for (let caso = 1; caso <= 4; caso++) {
      const azar = semilla(caso * 31);
      const red = new RedMemoria({ retraso: () => 20 });
      const real = red.transporte();
      let motor: (() => EstadoTrivia) | undefined;
      // Revisa todo lo que el anfitrión escribe en cada enlace.
      const transport: Transport = {
        unirse: real.unirse,
        abrir: async (codigo) => {
          const anfitrionaje = await real.abrir(codigo);
          return {
            ...anfitrionaje,
            alConectar: (f) =>
              anfitrionaje.alConectar((enlace) => {
                let para: string | null = null;
                let tiene: Record<string, unknown> = {};
                f({
                  identidad: enlace.identidad,
                  alRecibir: (g) => enlace.alRecibir(g),
                  alCerrar: (g) => enlace.alCerrar(g),
                  cerrar: () => enlace.cerrar(),
                  enviar: (enviado) => {
                    enlace.enviar(enviado);
                    const mensaje = JSON.parse(enviado);
                    textos++;
                    if (!v.safeParse(MensajeAnfitrion, mensaje).success) fugas.push(`esquema: ${enviado}`);
                    if (mensaje.tipo === 'bienvenida') {
                      para = mensaje.jugadorId;
                      tiene = mensaje.estado;
                    } else if (mensaje.tipo === 'cambio') {
                      const { tipo: _tipo, seq: _seq, sala, sucesos: _sucesos, ...resto } = mensaje;
                      tiene = { ...tiene, ...sala, ...resto };
                    } else return;
                    const e = motor!();
                    if (enviado.includes('"correcta":')) {
                      conSolucion++;
                      if (e.partida?.fase !== 'resultado') fugas.push(`respuesta en ${e.partida?.fase}: ${enviado}`);
                    }
                    const falsa = vistaPara(gemela(e, para), tiene as unknown as DatosDeSala, para);
                    for (const clave of ['partida', 'competidores', 'pregunta', 'respondieron', 'solucion', 'notas', 'mia'] as const) {
                      const [a, b] = [JSON.stringify(tiene[clave]), JSON.stringify(falsa[clave])];
                      if (a !== b) fugas.push(`${clave} de ${para}: ${a} / ${b}`);
                    }
                  },
                });
              }),
          };
        },
      };
      const anfitrion = await abrir(red, { transport, azar: semilla(caso), opciones: { equipos: caso > 2 ? 2 : 0, meta: 4, segundos: 15 } });
      motor = () => motorDe(anfitrion);
      const jugadores: Invitado[] = ids(6).map((id) => invitar(red, anfitrion.codigo, id));
      const miron = invitar(red, anfitrion.codigo, '', { mirar: true });
      await pasar();
      expect(anfitrion.iniciar()).toBeNull();
      await pasar();

      for (let paso = 0; paso < 260 && anfitrion.estado().partida?.fase !== 'finPartida'; paso++) {
        const e = motorDe(anfitrion);
        const p = e.partida!;
        for (const c of jugadores) {
          const yo = c.vista().jugadorId;
          const k = competidorDe(p.competidores, yo);
          if (!k || azar() < 0.3) continue;
          if (p.fase === 'gira' && k.id === p.turno.de) c.girar(p.ronda);
          if (k.focos === 3 && p.fase !== 'pregunta') c.elegir(p.id, MATERIAS.find((m) => !k.personajes.includes(m))!);
          if (p.fase !== 'pregunta' || !p.va[k.id]) continue;
          if (azar() < 0.05) c.quitar(p.ronda);
          const { correcta } = e.privado.vivas[p.va[k.id]!.materia]!;
          c.responder(p.ronda, azar() < 0.75 ? correcta : (correcta + 1) % 4);
        }
        await pasar(1_000);
        if (paso === 12) {
          // Recarga: la misma cuenta vuelve.
          jugadores[0] = invitar(red, anfitrion.codigo, 'otro', {}, jugadores[0]!.equipo);
          await pasar();
        }
        for (const c of [...jugadores, miron]) {
          const { situacion, estado, jugadorId } = c.vista();
          if (situacion === 'dentro') expect(estado).toEqual(vistaDe(anfitrion, jugadorId));
        }
      }
      expect(miron.vista().estado!.mia).toBeNull();
      expect(anfitrion.estado().mia).toBeNull();
      for (const c of [...jugadores, miron]) c.salir();
      anfitrion.cerrar();
      await pasar();
    }
    expect(fugas.slice(0, 3)).toEqual([]);
    expect(textos).toBeGreaterThan(1_000);
    expect(conSolucion).toBeGreaterThan(100);
  });
});
