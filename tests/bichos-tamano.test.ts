// El mensaje más grande que puede salir de una sala de BICHOS y lo que gasta una partida de 6.
import * as v from 'valibot';
import { expect, it, vi } from 'vitest';
import type { CartaId, Suceso } from '../src/juegos/bichos/motor';
import { MensajeAnfitrion, type VistaBichos } from '../src/juegos/bichos/red/mensajes';
import { validarNombre } from '../src/sala/nucleo/anfitrion';
import { MAX_HACIA_CLIENTE } from '../src/sala/nucleo/mensajes';
import { RedMemoria } from '../src/sala/transporte/memoria';
import { Cliente } from '../src/juegos/bichos/red/cliente';
import { abrir, elegirJugada, enviarJugada, semilla } from './bichos-apoyo';

const TOPE = 12_288;
const id = 'f'.repeat(16);
const carta = 101 as CartaId;
/** De dos cifras, como la mayoría. */
const [organo, bicho, medicina] = [10, 30, 40] as CartaId[] as [CartaId, CartaId, CartaId];
const entero = 999_999_999;
const seis = <T>(x: () => T) => Array.from({ length: 6 }, x);

/** Emojis: dos unidades y cuatro bytes por carácter. Comillas: dos unidades al escaparse. */
it.each(['😀', '"'])('el peor caso de bienvenida y de cambio cabe (%s)', (caracter) => {
  const apodo = caracter.repeat(16);
  const titulo = caracter.repeat(30);
  // Son nombres que el anfitrión admite tal cual.
  expect(validarNombre(apodo, 16)).toBe(apodo);
  expect(validarNombre(titulo, 30)).toBe(titulo);

  const sala = {
    codigo: 'ABCDEF',
    titulo,
    ubicacion: 'otro-america' as const,
    conClave: false,
    enLobby: false,
    entradaAbierta: false,
    anfitrionId: id,
    fotos: {},
    quietoEn: null,
  };
  // El suceso más largo, repetido hasta llenar el registro.
  const contagio: Suceso = {
    id: entero,
    tipo: 'contagio',
    jugadorId: id,
    movidos: Array.from({ length: 6 }, () => ({ duenoId: id, bicho, organo })),
  };
  const otros: Suceso[] = [
    { id: entero, tipo: 'trasplante', jugadorId: id, duenos: [id, id], organos: [organo, organo] },
    { id: entero, tipo: 'salio', jugadorId: id, apodo },
    { id: entero, tipo: 'gana', ganadores: seis(() => id) },
    { id: entero, tipo: 'viti', jugadorId: id, organo },
  ];
  for (const otro of otros) expect(JSON.stringify(otro).length).toBeLessThan(JSON.stringify(contagio).length);

  const estado: VistaBichos = {
    ...sala,
    segundos: null,
    mazoCon: { expansion: true, viti: false },
    jugadores: seis(() => ({ id, apodo, conectado: false })),
    partida: {
      fase: 'finPartida',
      // Imposible con 102 cartas: sobra a propósito.
      puestos: seis(() => ({ id, cuerpo: Array.from({ length: 6 }, () => [organo, medicina, medicina]), cartas: 3 })),
      turno: { id: entero, jugadorId: id, limite: 123456789012.34567 },
      tregua: id,
      aire: {
        carta,
        jugadorId: id,
        objetivo: { reparto: Array.from({ length: 6 }, () => [bicho, organo] as [CartaId, CartaId]) },
        atacados: seis(() => id),
        frenaron: seis(() => id),
        limite: 123456789012.34567,
      },
      paso: { tipo: 'redirige', carta, protegidos: seis(() => id), quedan: 1, bichos: seis(() => bicho) },
      saltados: seis(() => id),
      // Todos los bichos del juego, fuera.
      fuera: Array.from({ length: 26 }, () => bicho),
      mazo: 102,
      descarte: { arriba: carta, total: 102 },
      ganadores: seis(() => id),
    },
    mano: [carta, carta, carta],
    sucesos: Array.from({ length: 20 }, () => contagio),
  };
  const bienvenida = { tipo: 'bienvenida', jugadorId: id, seq: entero, estado };
  const { jugadores, partida, mano, sucesos } = estado;
  const cambio = { tipo: 'cambio', seq: entero, sala, jugadores, partida, mano, sucesos };

  for (const mensaje of [bienvenida, cambio]) {
    const texto = JSON.stringify(mensaje);
    console.log(`TAMAÑO ${mensaje.tipo} con ${caracter}: ${texto.length} caracteres, ${Buffer.byteLength(texto)} B`);
    expect(v.safeParse(MensajeAnfitrion, mensaje).success).toBe(true);
    expect(texto.length).toBeLessThan(TOPE);
  }
  expect(TOPE).toBeLessThan(MAX_HACIA_CLIENTE);
});

it.each([false, true])('una partida de 6 con tablero difunde menos de 3 MB de carga útil (expansión: %s)', { timeout: 120_000 }, async (expansion) => {
  vi.useFakeTimers();
  const medida = { bajada: 0, entregas: 0, subida: 0, mayor: 0 };
  // La partida más larga de unas cuantas semillas.
  let larga = { bajada: 0, turnos: 0, minutos: 0, entregas: 0, subida: 0 };
  for (let caso = 1; caso <= 5; caso++) {
    Object.assign(medida, { bajada: 0, entregas: 0, subida: 0 });
    const azar = semilla(caso);
    const red = new RedMemoria({ retraso: () => 100 });
    const tablero = await abrir(red, { segundos: 60, azar: semilla(caso + 40), mazoCon: { expansion, viti: true } });
    const clientes = Array.from({ length: 6 }, (_, i) => {
      const transporte = red.transporte();
      return new Cliente({
        transport: {
          abrir: transporte.abrir,
          unirse: async (codigo, corte) => {
            const enlace = await transporte.unirse(codigo, corte);
            return {
              identidad: enlace.identidad,
              cerrar: () => enlace.cerrar(),
              alCerrar: (f) => enlace.alCerrar(f),
              enviar: (t) => {
                medida.subida += t.length;
                enlace.enviar(t);
              },
              alRecibir: (f) =>
                enlace.alRecibir((t) => {
                  medida.bajada += Buffer.byteLength(t);
                  medida.mayor = Math.max(medida.mayor, t.length);
                  medida.entregas++;
                  f(t);
                }),
            };
          },
        },
        codigo: tablero.codigo,
        apodo: `Jugador${i}`,
        ahora: Date.now,
      });
    });
    await vi.advanceTimersByTimeAsync(2_000);
    tablero.iniciar();

    const inicio = Date.now();
    let turnoVisto = 0;
    let turnos = 0;
    let jugarEn = 0;
    while (tablero.estado().partida!.fase !== 'finPartida') {
      const turno = tablero.estado().partida!.turno!;
      if (turno.id !== turnoVisto) {
        turnoVisto = turno.id;
        turnos++;
        jugarEn = Date.now() + 5_000 + azar() * 30_000;
      }
      const cliente = clientes.find((c) => c.vista().jugadorId === turno.jugadorId)!;
      if (Date.now() >= jugarEn && cliente.vista().estado!.partida!.turno!.id === turno.id) {
        jugarEn = Infinity;
        // Con la carta en el aire no hay nada que enviar; el turno cambia al resolverse.
        const jugada = elegirJugada(cliente.vista().estado!, turno.jugadorId, azar);
        if (jugada) enviarJugada(cliente, jugada);
      }
      await vi.advanceTimersByTimeAsync(500);
    }
    expect(clientes.every((c) => c.vista().situacion === 'dentro')).toBe(true);
    if (medida.bajada > larga.bajada) {
      larga = { ...medida, turnos, minutos: Math.round((Date.now() - inicio) / 60_000) };
    }
    for (const c of clientes) c.salir();
    tablero.cerrar();
    await vi.advanceTimersByTimeAsync(500);
  }
  console.log(`CONSUMO partida de 6 con tablero, expansión ${expansion} (la mayor de 5): ${JSON.stringify(larga)}; mensaje mayor ${medida.mayor}`);
  expect(larga.bajada).toBeLessThan(3_000_000);
  expect(medida.mayor).toBeLessThan(TOPE);
  vi.useRealTimers();
});
