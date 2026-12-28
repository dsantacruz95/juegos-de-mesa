// Ninguna mano ajena, ni el mazo, ni el descarte tapado sale del anfitrión: se revisa cada texto enviado.
import * as v from 'valibot';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { destapar, type EstadoBichos } from '../src/juegos/bichos/motor';
import { Anfitrion } from '../src/juegos/bichos/red/anfitrion';
import { bichos, type TiposBichos } from '../src/juegos/bichos/red/juego';
import { MensajeAnfitrion, type VistaBichos } from '../src/juegos/bichos/red/mensajes';
import { abrirSala } from '../src/sala/nucleo/anfitrion';
import type { JuegoDeSala } from '../src/sala/nucleo/juego';
import { RedMemoria, type TransporteMemoria } from '../src/sala/transporte/memoria';
import type { Transport } from '../src/sala/transporte/tipos';
import {
  elegirJugada,
  enMano,
  enviarJugada,
  invitar,
  montar,
  organoDe,
  motorDe,
  semilla,
  vistaDe,
  type Invitado,
} from './bichos-apoyo';

/** Claves con números que no son cartas. Si una trae una lista, sus elementos sí se revisan. */
const NO_SON_CARTAS = new Set(['seq', 'id', 'limite', 'segundos', 'cartas', 'mazo', 'total', 't', 'ahora', 'esperaMs', 'quedan']);
const CARTAS_DE_SUCESO = new Set(['organo', 'organos', 'bicho', 'carta']);

function numeros(valor: unknown, clave: string, ver: (n: number, clave: string) => void, saltar = ''): void {
  if (typeof valor === 'number') ver(valor, clave);
  else if (Array.isArray(valor)) for (const x of valor) numeros(x, '', ver, saltar);
  else if (typeof valor === 'object' && valor !== null) {
    for (const [k, x] of Object.entries(valor)) if (k !== saltar) numeros(x, k, ver, saltar);
  }
}

interface Mensaje {
  tipo: string;
  jugadorId?: string | null;
  mano?: number[] | null;
  sucesos?: object[];
  estado?: Mensaje;
}

/** Lo que este texto revela de más a `para`, según el estado del motor al enviarlo. */
function fugas(texto: string, e: EstadoBichos, para: string | null, publicas: Set<number>): string[] {
  const mensaje = JSON.parse(texto) as Mensaje;
  const malas: string[] = [];
  if (!v.safeParse(MensajeAnfitrion, mensaje).success) malas.push(`no cumple el esquema: ${mensaje.tipo}`);

  const { manos, mazo, descarte } = e.privado;
  const tapadas = new Set<number>([
    ...mazo,
    ...descarte.slice(0, -1),
    ...Object.entries(manos).flatMap(([id, mano]) => (id === para ? [] : mano)),
  ]);
  numeros(
    mensaje,
    '',
    (n, clave) => {
      if (!NO_SON_CARTAS.has(clave) && tapadas.has(n)) malas.push(`carta tapada ${n} en ${mensaje.tipo}.${clave}`);
    },
    'sucesos',
  );

  const contenido = mensaje.tipo === 'bienvenida' ? mensaje.estado! : mensaje;
  if (contenido.mano !== undefined) {
    const propia = (para === null ? null : manos[para]) ?? null;
    if (JSON.stringify(contenido.mano) !== JSON.stringify(propia)) malas.push(`mano que no es la suya en ${mensaje.tipo}`);
  }

  // Un suceso solo puede nombrar cartas que estuvieron en la mesa.
  for (const pila of e.partida?.puestos.flatMap((p) => p.cuerpo) ?? []) for (const c of pila) publicas.add(c);
  // La que está en el aire o frenada también se jugó a la vista, igual que los bichos que salieron.
  const { aire, paso, fuera } = e.partida ?? {};
  for (const c of fuera ?? []) publicas.add(c);
  if (aire) publicas.add(aire.carta);
  if (paso?.tipo === 'redirige') publicas.add(paso.carta);
  for (const suceso of contenido.sucesos ?? []) {
    for (const [clave, valor] of Object.entries(suceso)) {
      const lista = clave === 'movidos' ? (valor as { bicho: number; organo: number }[]) : [{ [clave]: valor }];
      for (const parte of lista) {
        numeros(parte, '', (n, k) => {
          if ((CARTAS_DE_SUCESO.has(k) || k === '') && !publicas.has(n)) malas.push(`suceso nombra ${n}`);
        });
      }
    }
  }
  return malas;
}

/** Un transporte que revisa todo lo que el anfitrión escribe en cada enlace. */
function vigilado(red: RedMemoria, sala: () => Anfitrion) {
  const real = red.transporte();
  const registro = { fugas: [] as string[], textos: 0, enlaces: [] as { para: string | null }[] };
  const publicas = new Set<number>();
  const transport: Transport = {
    unirse: real.unirse,
    abrir: async (codigo) => {
      const anfitrionaje = await real.abrir(codigo);
      return {
        ...anfitrionaje,
        alConectar: (f) =>
          anfitrionaje.alConectar((enlace) => {
            const destino = { para: null as string | null };
            registro.enlaces.push(destino);
            f({
              identidad: enlace.identidad,
              alRecibir: (g) => enlace.alRecibir(g),
              alCerrar: (g) => enlace.alCerrar(g),
              cerrar: () => enlace.cerrar(),
              enviar: (texto) => {
                const mensaje = JSON.parse(texto) as Mensaje;
                if (mensaje.tipo === 'bienvenida') destino.para = mensaje.jugadorId!;
                registro.textos++;
                registro.fugas.push(...fugas(texto, motorDe(sala()), destino.para, publicas));
                enlace.enviar(texto);
              },
            });
          }),
      };
    },
  };
  return { transport, registro };
}

async function montarSala(juego: JuegoDeSala<TiposBichos>, semillaDeSala: number) {
  const red = new RedMemoria({ retraso: () => 20 });
  let anfitrion!: Anfitrion;
  const { transport, registro } = vigilado(red, () => anfitrion);
  anfitrion = await abrirSala(Anfitrion, juego, {
    transport,
    apodo: null,
    titulo: 'Secreto',
    ubicacion: 'PE',
    enLobby: true,
    ahora: Date.now,
    fecha: Date.now,
    azar: semilla(semillaDeSala),
  });
  return { red, anfitrion, registro };
}

const pasar = (ms = 100) => vi.advanceTimersByTimeAsync(ms);

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('secreto de las manos', () => {
  it('partidas de 6 con tablero, mirón, recargas, caída, salida y quien llega tarde', { timeout: 60_000 }, async () => {
    const resumen = { textos: 0, jugadas: 0, terminadas: 0, burbujas: 0 };
    for (let caso = 1; caso <= 6; caso++) {
      const azar = semilla(caso * 31);
      const juego = bichos(null, { expansion: caso > 3, viti: caso % 2 === 0 });
      const { red, anfitrion, registro } = await montarSala(juego, caso);
      const { codigo } = anfitrion;
      const jugadores: Invitado[] = [];
      for (let i = 0; i < 6; i++) jugadores.push(invitar(red, codigo, `J${i}`));
      const miron = invitar(red, codigo, '', { mirar: true });
      await pasar();
      expect(anfitrion.iniciar()).toBeNull();
      await pasar();

      const todos = () => [...jugadores, miron];
      /** Cada pantalla tiene exactamente su vista, reconstruida con los cambios. */
      const alDia = () => {
        for (const c of todos()) {
          const { situacion, estado, jugadorId } = c.vista();
          if (situacion === 'dentro') expect(estado).toEqual(vistaDe(anfitrion, jugadorId));
        }
        const propia = anfitrion.estado();
        expect(propia.mano).toBeNull();
        expect(Object.keys(propia)).not.toContain('privado');
      };

      for (let paso = 0; paso < 300 && anfitrion.estado().partida?.fase === 'turno'; paso++) {
        const turno = anfitrion.estado().partida!.turno!;
        const quien = jugadores.find((c) => c.vista().jugadorId === turno.jugadorId && c.vista().situacion === 'dentro');
        const jugada = quien && elegirJugada(quien.vista().estado!, turno.jugadorId, azar);
        if (jugada) {
          enviarJugada(quien, jugada);
          resumen.jugadas++;
          // A veces repetida: la segunda no vale.
          if (azar() < 0.1) enviarJugada(quien, jugada);
        }
        await pasar();
        // Quien tiene una Burbuja la usa a veces.
        for (const c of jugadores) {
          const { estado, jugadorId } = c.vista();
          if (estado?.partida?.aire?.atacados.includes(jugadorId!) && azar() < 0.8) c.frenar(estado.partida.turno!.id);
        }
        await pasar();
        const { aire } = anfitrion.estado().partida ?? {};
        if (aire) {
          resumen.burbujas += aire.frenaron.length;
          await pasar(7_000);
        }

        if (paso === 8) {
          // Recarga: la misma cuenta vuelve.
          const i = Math.floor(azar() * jugadores.length);
          const viejo = jugadores[i]!;
          const id = viejo.vista().jugadorId;
          jugadores[i] = invitar(red, codigo, 'otro', {}, viejo.equipo);
          await pasar();
          expect(jugadores[i]!.vista().jugadorId).toBe(id);
        }
        if (paso === 16) {
          // Se cae la red de uno y vuelve.
          const caido = jugadores[1]!;
          caido.equipo.caer();
          await pasar(26_000);
          caido.equipo.volver();
          await pasar(12_000);
        }
        if (paso === 24) {
          jugadores.splice(2, 1)[0]!.salir();
          await pasar();
          jugadores.push(invitar(red, codigo, 'Tarde'));
          await pasar();
          expect(jugadores.at(-1)!.vista().estado!.mano).toBeNull();
        }
        alDia();
      }
      if (anfitrion.estado().partida?.fase === 'finPartida') resumen.terminadas++;
      expect(registro.fugas).toEqual([]);
      resumen.textos += registro.textos;
      for (const c of todos()) c.salir();
      anfitrion.cerrar();
      await pasar();
    }
    console.log('SECRETO', JSON.stringify(resumen));
    expect(resumen.textos).toBeGreaterThan(2_000);
    expect(resumen.terminadas).toBeGreaterThan(3);
    expect(resumen.burbujas).toBeGreaterThan(0);
  });

  /**
   * La misma jugada contra Beto, con una Burbuja en su mano o con otra carta. Devuelve, con su hora, todo lo que
   * reciben los demás: quien ataca, la otra persona y quien mira.
   */
  async function ataque(conBurbuja: boolean, laUsa: boolean) {
    vi.setSystemTime(new Date('2026-01-01'));
    const red = new RedMemoria({ retraso: () => 20 });
    const anfitrion = await abrirSala(Anfitrion, bichos(30, { expansion: true, viti: false }), {
      transport: red.transporte('tele'),
      apodo: null,
      titulo: 'Secreto',
      ubicacion: 'PE',
      enLobby: true,
      ahora: Date.now,
      fecha: Date.now,
      azar: semilla(1),
    });
    const inicio = Date.now();
    const recibido: Record<string, string[]> = { ana: [], caro: [], miron: [] };
    const clientes = ['ana', 'beto', 'caro', 'miron'].map((cuenta) => {
      const equipo = red.transporte(cuenta);
      return invitar(
        red,
        anfitrion.codigo,
        cuenta,
        { mirar: cuenta === 'miron' || undefined },
        {
          ...equipo,
          unirse: async (codigo, corte) => {
            const enlace = await equipo.unirse(codigo, corte);
            return {
              ...enlace,
              enviar: (t) => enlace.enviar(t),
              cerrar: () => enlace.cerrar(),
              alCerrar: (f) => enlace.alCerrar(f),
              alRecibir: (f) =>
                enlace.alRecibir((t) => {
                  recibido[cuenta]?.push(`${Date.now() - inicio} ${t}`);
                  f(t);
                }),
            };
          },
        } as TransporteMemoria,
      );
    });
    await pasar();
    anfitrion.iniciar();
    await pasar();

    const [ana, beto, caro] = clientes.map((c) => c.vista().jugadorId!) as [string, string, string];
    const e = montar({
      expansion: true,
      jugadores: [ana, beto, caro],
      cuerpos: { [beto]: [['Or']], [caro]: [['Oa']], [ana]: [['Ov']] },
      manos: { [ana]: ['Bm', 'Mr', 'Mr'], [beto]: [conBurbuja ? 'burbuja' : 'Mv', 'Ma', 'Ma'], [caro]: ['My', 'My', 'Mm'] },
      mazo: ['Ov', 'Oy', 'Om'],
      segundos: null,
    });
    e.jugadores = motorDe(anfitrion).jugadores;
    Object.assign(anfitrion as unknown as { motor: EstadoBichos }, { motor: e });

    clientes[0]!.jugar(1, enMano(e, ana, 'Bm'), { organo: organoDe(e, beto, 'Or') });
    await pasar(1_000);
    if (laUsa) clientes[1]!.frenar(motorDe(anfitrion).partida!.turno!.id);
    await pasar(9_000);
    const resultado = JSON.stringify(recibido).replaceAll(anfitrion.codigo, 'SALA');
    // Los identificadores de asiento se sortean en cada sala.
    const limpio = [ana, beto, caro, anfitrion.anfitrionId].reduce((texto, id, i) => texto.replaceAll(id, `J${i}`), resultado);
    for (const c of clientes) c.salir();
    anfitrion.cerrar();
    await pasar();
    return JSON.parse(limpio) as Record<string, string[]>;
  }

  it('tener una Burbuja no cambia nada de lo que reciben los demás mientras no se use', async () => {
    const sin = await ataque(false, false);
    const con = await ataque(true, false);
    for (const quien of ['ana', 'caro', 'miron']) {
      expect(sin[quien]!.some((t) => t.includes('"aire":{'))).toBe(true);
      for (let i = 0; i < sin[quien]!.length; i++) expect(con[quien]![i]).toBe(sin[quien]![i]);
      expect(con[quien]).toHaveLength(sin[quien]!.length);
    }
    // Control: al usarla sí se ve.
    const usada = await ataque(true, true);
    expect(usada.caro).not.toEqual(sin.caro);
  });

  // Control: si el filtro se rompe, la revisión de arriba tiene que notarlo.
  const real = bichos(null);
  const rotos: [string, (vista: VistaBichos, e: EstadoBichos, para: string | null) => VistaBichos][] = [
    [
      'quien mira recibe todas las manos',
      (vista, e, para) =>
        para === null && e.partida ? { ...vista, mano: Object.values(e.privado.manos).flat().map(destapar) } : vista,
    ],
    [
      'cada quien recibe la mano de otro',
      (vista, e, para) => {
        const otro = Object.keys(e.privado.manos).find((id) => id !== para);
        return otro ? { ...vista, mano: e.privado.manos[otro]!.map(destapar) } : vista;
      },
    ],
    [
      'la carta de arriba es la siguiente del mazo',
      (vista, e) =>
        vista.partida
          ? { ...vista, partida: { ...vista.partida, descarte: { arriba: destapar(e.privado.mazo.at(-1)!), total: 1 } } }
          : vista,
    ],
    [
      'un campo de más con el mazo',
      (vista, e) => ({ ...vista, resto: e.privado.mazo }) as unknown as VistaBichos,
    ],
    [
      'un suceso nombra una carta de una mano',
      (vista, e) => {
        const mano = Object.values(e.privado.manos)[0];
        return mano
          ? { ...vista, sucesos: [{ id: 999, tipo: 'organo', jugadorId: 'x', organo: destapar(mano[0]!) }] }
          : vista;
      },
    ],
  ];

  it.each(rotos)('control: se detecta si %s', async (_, romper) => {
    const juego: JuegoDeSala<TiposBichos> = { ...real, vista: (e, sala, para) => romper(real.vista(e, sala, para), e, para) };
    const { red, anfitrion, registro } = await montarSala(juego, 1);
    const clientes = [invitar(red, anfitrion.codigo, 'Ana'), invitar(red, anfitrion.codigo, 'Beto')];
    clientes.push(invitar(red, anfitrion.codigo, '', { mirar: true }));
    await pasar();
    anfitrion.iniciar();
    await pasar();
    expect(registro.fugas.length).toBeGreaterThan(0);
    for (const c of clientes) c.salir();
    anfitrion.cerrar();
    await pasar();
  });
});
