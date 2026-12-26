// Partida completa de 8 en memoria, para medir lo que viaja por la red.
import { expect, it, vi } from 'vitest';
import { CATEGORIAS } from '../src/juegos/zas/categorias';
import { LETRAS } from '../src/juegos/zas/motor';
import { crearAnfitrion } from '../src/sala/anfitrion';
import { Cliente } from '../src/sala/cliente';
import { RedMemoria } from '../src/sala/transporte/memoria';
import { semilla } from './apoyo';

it('una partida de 8 difunde menos de 8 MB de carga útil', { timeout: 120_000 }, async () => {
  vi.useFakeTimers();
  const azar = semilla(3);
  const red = new RedMemoria({ retraso: () => 100 });
  const anfitrion = await crearAnfitrion({
    transport: red.transporte(),
    categorias: CATEGORIAS,
    apodo: 'Ana',
    titulo: 'Sala',
    ubicacion: 'PE',
    enLobby: true,
    ahora: Date.now,
    fecha: Date.now,
    azar: semilla(5),
  });
  const medida = { bajada: 0, entregas: 0, subida: 0, pings: 0 };
  const clientes = Array.from({ length: 7 }, (_, i) => {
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
              if (t.includes('"ping"')) medida.pings++;
              enlace.enviar(t);
            },
            alRecibir: (f) =>
              enlace.alRecibir((t) => {
                medida.bajada += Buffer.byteLength(t);
                medida.entregas++;
                f(t);
              }),
          };
        },
      },
      codigo: anfitrion.codigo,
      apodo: `Jugador${i}`,
      ahora: Date.now,
    });
  });
  await vi.advanceTimersByTimeAsync(2_000);
  anfitrion.iniciar();

  const inicio = Date.now();
  let turnoVisto = 0;
  let jugarEn = 0;
  let palabra = 0;
  let rondas = 1;
  while (anfitrion.estado().partida!.fase !== 'finPartida') {
    const p = anfitrion.estado().partida!;
    rondas = p.ronda;
    const turno = p.turno;
    if (turno && turno.id !== turnoVisto) {
      turnoVisto = turno.id;
      // Responde en 2,5 a 7 s y falla el 15 % de los turnos.
      jugarEn = azar() < 0.15 ? Infinity : Date.now() + 2_500 + azar() * 4_500;
    }
    if (turno && Date.now() >= jugarEn) {
      jugarEn = Infinity;
      const texto = `${LETRAS.find((l) => p.letras[l] === null)}palabra${palabra++}`;
      const cliente = clientes.find((c) => c.vista().jugadorId === turno.jugadorId);
      if (cliente) cliente.jugar(turno.id, texto);
      else anfitrion.jugar(turno.id, texto);
    }
    await vi.advanceTimersByTimeAsync(250);
  }
  const minutos = (Date.now() - inicio) / 60_000;
  console.log(
    `CONSUMO partida de 8: ${minutos.toFixed(0)} min, ${rondas} rondas, ${palabra} palabras, ` +
      `bajada ${medida.bajada} B en ${medida.entregas} entregas, subida ${medida.subida} B, ${medida.pings} ping`,
  );
  expect(clientes.every((c) => c.vista().situacion === 'dentro')).toBe(true);
  expect(medida.bajada).toBeLessThan(8_000_000);
  anfitrion.cerrar();
  vi.useRealTimers();
});
