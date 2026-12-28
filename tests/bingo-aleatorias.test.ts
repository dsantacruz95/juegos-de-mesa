import assert from 'node:assert/strict';
import { expect, it } from 'vitest';
import * as m from '../src/juegos/bingo/motor';
import type { AccionBingo, EstadoBingo } from '../src/juegos/bingo/motor';
import { aplicarCambio, diferencia } from '../src/juegos/bingo/red/cambios';
import { MensajeAnfitrion } from '../src/juegos/bingo/red/mensajes';
import { vistaPara } from '../src/juegos/bingo/red/vista';
import * as v from 'valibot';
import { DATOS, dependenDelHistorial, fugas, sala } from './bingo-apoyo';

const DE_RED = ['marcar', 'cantar', 'cambiar'];

/** Lo que debe cumplirse en cualquier momento. */
function revisar(antes: EstadoBingo, e: EstadoBingo): void {
  const puestos = Object.values(e.privado.puestos);
  const cartillas = puestos.map((p) => p.cartilla.numeros);
  for (const c of cartillas) assert(m.cartillaValida(c));
  assert.equal(new Set(cartillas.map((c) => m.claveDe(c, e.objetivo.casillas))).size, cartillas.length);
  assert.equal(new Set(e.privado.entregadas).size, e.privado.entregadas.length);
  assert.equal(new Set(e.privado.salidas).size, e.privado.salidas.length);
  const { partida: p } = e;
  if (p?.fase === 'jugando') {
    assert(cartillas.length >= 2);
    assert.equal(p.ganador, null);
    for (const puesto of puestos) {
      puesto.cartilla.numeros.forEach((n, i) => assert(!m.tiene(puesto.marcas, i) || e.privado.salidas.includes(n)));
    }
    // Nadie está en la cola sin la figura, ni dos veces.
    for (const c of p.cantos) assert(m.completa(e.privado.puestos[c.jugadorId]!.marcas, e.objetivo.casillas));
    assert.equal(new Set(p.cantos.map((c) => c.jugadorId)).size, p.cantos.length);
  } else {
    assert.equal(cartillas.length, e.jugadores.length);
    if (p) assert.equal(p.cantos.length, 0);
  }
  // Un ganador no se cambia por otro, y solo puede serlo quien estaba en la cola.
  const ganador = e.partida?.ganador;
  if (ganador && antes.partida?.id === p!.id) {
    if (antes.partida.ganador) assert.deepEqual(ganador, antes.partida.ganador);
    else assert(antes.partida.cantos.some((c) => c.jugadorId === ganador.jugadorId));
  }
}

it('salas al azar con semilla fija cumplen las reglas y no envían nada secreto', { timeout: 60_000 }, () => {
  const vistos = { gana: 0, rechazado: 0, sin_ganador: 0, partida_detenida: 0 };
  for (let semillaDe = 1; semillaDe <= 8; semillaDe++) {
    // En una de cada cuatro no se acepta a nadie: se llega a las 75 bolillas.
    const sinGanador = semillaDe % 4 === 0;
    const s = sala(0, m.objetivoDe((['l', 'x', 'esquinas', 'full'] as const)[semillaDe % 4]!), semillaDe);
    const azar = s.azar;
    const alguno = <T,>(lista: readonly T[]) => lista[Math.floor(azar() * lista.length)]!;
    const vistas = new Map<string | null, ReturnType<typeof vistaPara>>();
    let paso = 0;
    let ultimoSuceso = 0;
    const hacer = (accion: Parameters<typeof s.hacer>[0], quien = 'j0') => {
      const antes = s.e;
      const negado = s.hacer(accion, quien);
      // Lo que viaja solo se niega con motivos que el protocolo admite.
      if (negado && DE_RED.includes(accion.tipo)) {
        expect(v.safeParse(MensajeAnfitrion, { tipo: 'negado', accion: (accion as AccionBingo).tipo, motivo: negado }).success).toBe(true);
      }
      revisar(antes, s.e);
      for (const suceso of s.e.sucesos) {
        if (suceso.id <= ultimoSuceso) continue;
        ultimoSuceso = suceso.id;
        if (suceso.tipo in vistos) vistos[suceso.tipo as keyof typeof vistos]++;
      }
      return negado;
    };
    /** Lo que mandaría el anfitrión a cada quien: bienvenida al llegar y luego solo cambios. */
    const difundir = () => {
      assert.equal(dependenDelHistorial(vistaPara, s.e, azar).length, 0);
      const enviados: string[] = [];
      for (const id of [null, ...s.e.jugadores.map((j) => j.id)]) {
        const vista = vistaPara(s.e, DATOS, id);
        const previa = vistas.get(id);
        vistas.set(id, vista);
        if (!previa) enviados.push(JSON.stringify({ tipo: 'bienvenida', jugadorId: id, seq: 0, estado: vista }));
        else {
          const cambio = diferencia(previa, vista);
          if (cambio) enviados.push(JSON.stringify({ tipo: 'cambio', seq: 0, ...cambio }));
          assert.deepEqual(cambio ? aplicarCambio(previa, JSON.parse(JSON.stringify(cambio))) : previa, vista);
        }
      }
      assert.deepEqual(fugas(enviados), []);
    };

    let n = 0;
    for (const cuantos = 2 + Math.floor(azar() * 19); n < cuantos; n++) s.unir(`j${n}`);
    for (; paso < 260; paso++) {
      s.pasar(400 + azar() * 1_500);
      s.sinRed = azar() < 0.05;
      const p = s.e.partida;
      const quien = s.e.jugadores.length ? alguno(s.e.jugadores).id : 'j0';
      const dado = azar();
      if (dado < 0.02) hacer({ tipo: 'salir' }, quien);
      else if (dado < 0.05) s.unir(`j${n++}`);
      else if (!p || p.fase === 'finPartida') {
        const mia = s.e.privado.puestos[quien];
        if (dado < 0.3 && mia) hacer({ tipo: 'cambiar', cartilla: mia.cartilla.id }, quien);
        else if (dado < 0.4) hacer({ tipo: 'objetivo', objetivo: m.objetivoDe(alguno(['l', 'x', 'esquinas'] as const)) });
        else hacer({ tipo: 'iniciar' });
      } else if (dado < 0.5) hacer({ tipo: 'sacar', partida: p.id, van: s.e.privado.salidas.length });
      else if (dado < 0.55) hacer({ tipo: 'terminar', partida: p.id });
      else if (sinGanador && dado < 0.9) hacer({ tipo: 'sacar', partida: p.id, van: s.e.privado.salidas.length });
      else if (dado < 0.65 && s.e.privado.puestos[quien]) {
        // A lo loco: un número suyo cualquiera, cantar sin tener o cambiar en plena partida.
        const { cartilla } = s.puesto(quien);
        hacer({ tipo: 'marcar', partida: p.id, numero: alguno(cartilla.numeros) }, quien);
        hacer({ tipo: 'cantar', partida: p.id }, quien);
        hacer({ tipo: 'cambiar', cartilla: cartilla.id }, quien);
      } else {
        for (const id of Object.keys(s.e.privado.puestos)) {
          const { cartilla, marcas } = s.puesto(id);
          cartilla.numeros.forEach((numero, i) => {
            if (numero && !m.tiene(marcas, i) && s.e.privado.salidas.includes(numero)) hacer({ tipo: 'marcar', partida: p.id, numero }, id);
          });
          if (hacer({ tipo: 'cantar', partida: p.id }, id) === null && azar() < 0.5) break;
        }
        const canto = s.e.partida?.cantos[0];
        if (canto) hacer({ tipo: !sinGanador && azar() < 0.3 ? 'aceptar' : 'rechazar', canto: canto.id });
        if (sinGanador) for (const { id } of s.e.partida!.cantos) hacer({ tipo: 'rechazar', canto: id });
      }
      if (paso % 8 === 0) difundir();
    }
  }
  // Las partidas al azar llegan a todos los finales.
  expect(Object.entries(vistos).filter(([, cuantos]) => !cuantos)).toEqual([]);
});
