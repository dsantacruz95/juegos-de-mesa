// Lo que llega por la red o se guardó solo se acepta si la partida se puede pintar y seguir jugando.
import * as v from 'valibot';
import { describe, expect, it } from 'vitest';
import { horaDe } from '../src/juegos/ludo/mesa/partida';
import { programar, cuadroEn } from '../src/juegos/ludo/guion';
import { Guardado, MensajeAnfitrion } from '../src/juegos/ludo/red/mensajes';
import type { EstadoLudo, Partida } from '../src/juegos/ludo/motor';
import { sala } from './ludo-apoyo';

function iniciada(personas = 2, opciones = {}) {
  const s = sala(personas, opciones);
  s.iniciar(0);
  return s.e;
}

const DANOS: [string, (p: Partida) => void][] = [
  ['terminada sin orden', (p) => Object.assign(p, { fase: 'finPartida', turno: null, orden: [] })],
  ['orden con un color sin puesto', (p) => Object.assign(p, { fase: 'finPartida', turno: null, orden: [0, 1] })],
  ['turno de un color sin puesto', (p) => Object.assign(p.turno!, { color: 1, mueve: 1 })],
  ['mueve las de otro', (p) => void (p.turno!.mueve = 2)],
  ['jugando sin turno', (p) => void (p.turno = null)],
  ['elegir sin número', (p) => void (p.turno!.paso = 'elegir')],
  ['elegir sin nada que mover', (p) => Object.assign(p.turno!, { paso: 'elegir', dado: 3 })],
  ['un solo puesto', (p) => void p.puestos.pop()],
  ['puestos en desorden', (p) => void p.puestos.reverse()],
  ['fichas de otro largo', (p) => void p.puestos[0]!.fichas.pop()],
  ['parejas entre dos', (p) => void (p.modo = 'parejas')],
];

const acepta = (e: EstadoLudo) => {
  const { privado, version, ...vista } = e;
  const estado = { ...vista, codigo: 'K7QP', anfitrionId: 'j0', entradaAbierta: true, hora: privado.revisado ?? version };
  const bienvenida = v.safeParse(MensajeAnfitrion, { tipo: 'bienvenida', jugadorId: 'j0', seq: 1, estado });
  return {
    guardado: v.safeParse(Guardado, e).success,
    cambio: v.safeParse(MensajeAnfitrion, { tipo: 'cambio', seq: 2, partida: e.partida }).success,
    bienvenida: bienvenida.success,
  };
};

describe('coherencia de la partida de Ludo', () => {
  it.each(DANOS)('rechaza %s en la copia y en lo que se difunde', (_, danar) => {
    const e = structuredClone(iniciada());
    expect(acepta(e)).toMatchObject({ guardado: true, cambio: true });
    danar(e.partida!);
    expect(acepta(e)).toMatchObject({ guardado: false, cambio: false, bienvenida: false });
  });
});

describe('mesa con el reloj atrasado', () => {
  it('lo guardado se termina de contar en segundos, no cuando el reloj alcance', () => {
    const e = structuredClone(iniciada());
    const adelante = Date.now() + 3_600_000;
    e.sucesos = e.sucesos.map((s) => ({ ...s, t: adelante }));
    const actos = programar([], e.sucesos, 0, horaDe(e), true);
    expect(cuadroEn(e.partida!, actos, 5_000).libre).toBe(true);
  });
});
