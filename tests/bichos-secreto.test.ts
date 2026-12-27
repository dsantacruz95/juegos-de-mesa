// Ninguna mano ajena, ni el mazo, ni el descarte tapado sale del anfitrión: se revisa cada texto enviado.
import * as v from 'valibot';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { destapar, type EstadoBichos } from '../src/juegos/bichos/motor';
import { Anfitrion } from '../src/juegos/bichos/red/anfitrion';
import { bichos, type TiposBichos } from '../src/juegos/bichos/red/juego';
import { MensajeAnfitrion, type VistaBichos } from '../src/juegos/bichos/red/mensajes';
import { abrirSala } from '../src/sala/nucleo/anfitrion';
import type { JuegoDeSala } from '../src/sala/nucleo/juego';
import { RedMemoria } from '../src/sala/transporte/memoria';
import type { Transport } from '../src/sala/transporte/tipos';
import {
  elegirJugada,
  enviarJugada,
  invitar,
  motorDe,
  semilla,
  vistaDe,
  type Invitado,
} from './bichos-apoyo';

/** Claves con números que no son cartas. Si una trae una lista, sus elementos sí se revisan. */
const NO_SON_CARTAS = new Set(['seq', 'id', 'limite', 'segundos', 'cartas', 'mazo', 'total', 't', 'ahora', 'esperaMs']);
const CARTAS_DE_SUCESO = new Set(['organo', 'organos', 'bicho']);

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
    const resumen = { textos: 0, jugadas: 0, terminadas: 0 };
    for (let caso = 1; caso <= 6; caso++) {
      const azar = semilla(caso * 31);
      const { red, anfitrion, registro } = await montarSala(bichos(null), caso);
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

        if (paso === 8) {
          // Recarga: el mismo navegador vuelve con su secreto.
          const i = Math.floor(azar() * jugadores.length);
          const viejo = jugadores[i]!;
          const id = viejo.vista().jugadorId;
          jugadores[i] = invitar(red, codigo, 'otro', { secreto: viejo.secreto }, viejo.equipo);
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
