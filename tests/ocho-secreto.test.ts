// Nadie recibe cartas ajenas, el mazo, qué robó otro ni quién olvidó gritar. Se comprueba con salas gemelas:
// si cambiando solo lo oculto para alguien cambia algo de lo que recibe, hay una fuga.
import * as v from 'valibot';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DESCARTE_A_LA_VISTA,
  destapar,
  ordenar,
  type EstadoOcho,
  type Oculta,
} from '../src/juegos/ocho-locos/motor';
import { diferencia } from '../src/juegos/ocho-locos/red/cambios';
import { MensajeAnfitrion } from '../src/juegos/ocho-locos/red/mensajes';
import { vistaPara } from '../src/juegos/ocho-locos/red/vista';
import type { DatosDeSala } from '../src/sala/nucleo/juego';
import { RedMemoria } from '../src/sala/transporte/memoria';
import type { Transport } from '../src/sala/transporte/tipos';
import {
  abrir,
  actuar,
  elegirJugada,
  enMano,
  invitar,
  jugar,
  montar,
  motorDe,
  semilla,
  vistaDe,
  type Invitado,
} from './ocho-apoyo';

const sala = {} as DatosDeSala;
const texto = (e: EstadoOcho, para: string | null) => JSON.stringify(vistaPara(e, sala, para));

/** La misma partida con todo lo que `para` no puede ver repartido de otra forma. */
function gemela(e: EstadoOcho, para: string | null, azar = semilla(9)): EstadoOcho {
  const g = structuredClone(e);
  const { manos, mazo, descarte, robada } = g.privado;
  // Al terminar, las manos quedan a la vista.
  const abiertas = g.partida?.fase === 'finPartida';
  const ocultas: Oculta[][] = [
    mazo,
    ...Object.entries(manos).flatMap(([id, mano]) => (abiertas || id === para ? [] : [mano])),
  ];
  const tapadas = descarte.slice(0, -DESCARTE_A_LA_VISTA) as number[] as Oculta[];
  const bolsa = [...ocultas.flat(), ...tapadas];
  for (let i = bolsa.length - 1; i > 0; i--) {
    const j = Math.floor(azar() * (i + 1));
    [bolsa[i], bolsa[j]] = [bolsa[j]!, bolsa[i]!];
  }
  for (const grupo of [...ocultas, tapadas]) grupo.splice(0, grupo.length, ...bolsa.splice(0, grupo.length));
  descarte.splice(0, tapadas.length, ...(tapadas.map(destapar) as typeof descarte));
  // La robada ajena pasa a ser otra de la mano de su dueño.
  const dueno = g.partida?.turno?.jugadorId;
  if (robada !== null && dueno !== undefined && dueno !== para) g.privado.robada = manos[dueno]![0]!;
  // Quién gritó tampoco se ve: en las ventanas ajenas es al revés.
  g.privado.gritaron = (g.partida?.ventanas ?? [])
    .filter((w) => (w.jugadorId === para) === e.privado.gritaron.includes(w.id))
    .map((w) => w.id);
  return g;
}

describe('salas gemelas', () => {
  const jugadores = ['A', 'C', 'B', 'D'];
  const mesa = () =>
    montar({ jugadores, opciones: { parejas: true }, manos: { A: ['f1', 'l2'], B: ['c1', 'c2', 'c3'] }, mazo: ['f9'] });
  /** Rival, compañero, tablero o mirón (null) y quien espera la siguiente. */
  const otros = ['C', 'B', 'D', null, 'tarde'];

  it('ni la vista ni la carta recién robada dicen nada de lo ajeno', () => {
    const robo = actuar(mesa(), 'A', { tipo: 'robar' }).estado;
    expect(vistaPara(robo, sala, 'A').robada).toBe(enMano(robo, 'A', 'f9'));
    for (const e of [mesa(), robo]) {
      for (const para of otros) {
        const g = gemela(e, para);
        expect(g.privado).not.toEqual(e.privado);
        expect(texto(g, para)).toBe(texto(e, para));
        expect(vistaPara(e, sala, para)).toMatchObject({ robada: null, grite: false });
      }
      expect(vistaPara(e, sala, null).mano).toBeNull();
      expect(vistaPara(e, sala, 'tarde').mano).toBeNull();
      // La pareja tampoco ve la mano del compañero.
      expect(vistaPara(e, sala, 'B').mano).toEqual(ordenar(e.privado.manos.B!.map(destapar)));
    }
  });

  it('el cambio que reciben los demás es el mismo robe una carta u otra', () => {
    for (const [una, otra] of [
      ['l9', 'l3'],
      ['f9', 'f7'],
    ]) {
      const salas = [una!, otra!].map((carta) => {
        const antes = montar({ jugadores, manos: { A: ['f1', 'l2'] }, mazo: [carta] });
        return { antes, despues: actuar(antes, 'A', { tipo: 'robar' }).estado };
      });
      for (const para of otros) {
        const [a, b] = salas.map(({ antes, despues }) =>
          JSON.stringify(diferencia(vistaPara(antes, sala, para), vistaPara(despues, sala, para))),
        );
        expect(a).toBe(b);
        expect(a).not.toBe('null');
      }
    }
  });

  it('con grito o sin él, lo que reciben los demás solo difiere en el suceso del grito', () => {
    const antes = mesa();
    const [con, sin] = [jugar(antes, 'f1', { ultima: true }), jugar(antes, 'f1')];
    for (const para of otros) {
      const [a, b] = [con, sin].map((e) => diferencia(vistaPara(antes, sala, para), vistaPara(e, sala, para))!);
      const grito = a!.sucesos!.find((s) => s.tipo === 'grito')!;
      // Ni el tamaño ni el orden: exactamente el texto del suceso y su coma.
      expect(JSON.stringify(a).length - JSON.stringify(b).length).toBe(JSON.stringify(grito).length + 1);
      a!.sucesos = a!.sucesos!.filter((s) => s !== grito);
      expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    }
    expect(diferencia(vistaPara(antes, sala, 'A'), vistaPara(con, sala, 'A'))!.grite).toBe(true);
    expect(diferencia(vistaPara(antes, sala, 'A'), vistaPara(sin, sala, 'A'))!.grite).toBeUndefined();
  });

  it('las manos se destapan solo al terminar', () => {
    const fin = jugar(montar({ manos: { A: ['f1'] } }), 'f1');
    expect(vistaPara(fin, sala, null).partida!.manos).toEqual({
      A: [],
      B: fin.privado.manos.B!.map(destapar),
      C: fin.privado.manos.C!.map(destapar),
    });
    expect(vistaPara(mesa(), sala, 'A').partida!.manos).toBeNull();
  });
});

describe('en una sala', () => {
  const pasar = (ms = 100) => vi.advanceTimersByTimeAsync(ms);
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('cada texto que sale es válido y no dice nada oculto para quien lo recibe', { timeout: 60_000 }, async () => {
    let textos = 0;
    const fugas: string[] = [];
    for (let caso = 1; caso <= 4; caso++) {
      const azar = semilla(caso * 31);
      const red = new RedMemoria({ retraso: () => 20 });
      const real = red.transporte();
      let motor: (() => EstadoOcho) | undefined;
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
                /** La vista de este enlace, rehecha con lo recibido. */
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
                      const { tipo: _tipo, seq: _seq, sala: deSala, sucesos, ...resto } = mensaje;
                      tiene = { ...tiene, ...deSala, ...resto };
                    } else return;
                    // Lo que tiene debe ser lo que saldría de una sala donde lo oculto es otra cosa.
                    const falsa = vistaPara(gemela(motor!(), para, azar), tiene as unknown as DatosDeSala, para);
                    for (const clave of ['partida', 'mano', 'robada', 'grite', 'marcador'] as const) {
                      const [a, b] = [JSON.stringify(tiene[clave]), JSON.stringify(falsa[clave])];
                      if (a !== b) fugas.push(`${clave} de ${para}: ${a} / ${b}`);
                    }
                    for (const s of mensaje.sucesos ?? mensaje.estado?.sucesos ?? []) {
                      if ('carta' in s && s.tipo !== 'juega') fugas.push(`suceso con carta: ${s.tipo}`);
                    }
                  },
                });
              }),
          };
        },
      };
      const anfitrion = await abrir(red, {
        transport,
        azar: semilla(caso),
        opciones: {
          parejas: caso > 2,
          acumular: caso % 2 === 1,
          hastaQueSalga: caso % 2 === 0,
          segundos: null,
        },
      });
      motor = () => motorDe(anfitrion);
      const jugadores: Invitado[] = [];
      for (let i = 0; i < 6; i++) jugadores.push(invitar(red, anfitrion.codigo, `J${i}`));
      const miron = invitar(red, anfitrion.codigo, '', { mirar: true });
      await pasar();
      expect(anfitrion.iniciar()).toBeNull();
      await pasar();

      for (let paso = 0; paso < 120 && anfitrion.estado().partida?.fase === 'turno'; paso++) {
        const p = anfitrion.estado().partida!;
        const ventana = p.ventanas[0];
        if (ventana && azar() < 0.5) {
          const otro = jugadores[Math.floor(azar() * 6)]!;
          if (azar() < 0.3) jugadores.find((c) => c.vista().jugadorId === ventana.jugadorId)?.gritar(ventana.id);
          otro.acusar(ventana.id);
          await pasar();
        }
        const de = anfitrion.estado().partida?.turno?.jugadorId;
        const quien = jugadores.find((c) => c.vista().jugadorId === de);
        const jugada = quien && elegirJugada(quien.vista().estado!, de!, azar);
        if (jugada?.tipo === 'jugar') quien!.jugar(jugada.turnoId, jugada.carta, jugada);
        else if (jugada) quien![jugada.tipo](jugada.turnoId);
        await pasar(p.ventanas.length ? 1_500 : 100);
        if (paso === 10) {
          // Recarga: la misma cuenta vuelve.
          const viejo = jugadores[0]!;
          jugadores[0] = invitar(red, anfitrion.codigo, 'otro', {}, viejo.equipo);
          await pasar();
        }
        if (paso === 20 && caso <= 2) {
          jugadores.splice(2, 1)[0]!.salir();
          await pasar();
          jugadores.push(invitar(red, anfitrion.codigo, 'Tarde'));
          await pasar();
          expect(jugadores.at(-1)!.vista().estado!.mano).toBeNull();
        }
        // Cada pantalla, rehecha con los cambios, es exactamente su vista.
        for (const c of [...jugadores, miron]) {
          const { situacion, estado, jugadorId } = c.vista();
          if (situacion === 'dentro') expect(estado).toEqual(vistaDe(anfitrion, jugadorId));
        }
      }
      expect(miron.vista().estado!.mano).toBeNull();
      expect(anfitrion.estado().mano).toBeNull();
      for (const c of [...jugadores, miron]) c.salir();
      anfitrion.cerrar();
      await pasar();
    }
    expect(fugas.slice(0, 3)).toEqual([]);
    expect(textos).toBeGreaterThan(1_000);
  });
});
