// Lo que encontró la revisión: vistas sin carta arriba, el nombre de quien ya salió y la vuelta tras un corte.
import * as v from 'valibot';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { aplicar } from '../src/juegos/ocho-locos/motor';
import { Guardado, MensajeAnfitrion } from '../src/juegos/ocho-locos/red/mensajes';
import { vistaPara } from '../src/juegos/ocho-locos/red/vista';
import { apodoDe, narrar } from '../src/juegos/ocho-locos/ui/textos';
import type { DatosDeSala } from '../src/sala/nucleo/juego';
import { RedMemoria } from '../src/sala/transporte/memoria';
import { abrir, contexto, invitar, jugar, montar } from './ocho-apoyo';

const sala: DatosDeSala = {
  codigo: 'K7MQ2R',
  titulo: 'Sala',
  ubicacion: 'PE' as DatosDeSala['ubicacion'],
  conClave: false,
  enLobby: true,
  entradaAbierta: true,
  anfitrionId: 'A',
  fotos: {},
  quietoEn: null,
};

afterEach(() => void vi.useRealTimers());

describe('un descarte sin cartas', () => {
  it('no pasa ni en la vista ni en la copia', () => {
    const e = montar();
    const estado = vistaPara(e, sala, 'A');
    const bienvenida = { tipo: 'bienvenida', jugadorId: 'A', seq: 1, estado };
    expect(v.safeParse(MensajeAnfitrion, bienvenida).success).toBe(true);
    estado.partida!.descarte.arriba = [];
    expect(v.safeParse(MensajeAnfitrion, bienvenida).success).toBe(false);
    expect(v.safeParse(Guardado, e).success).toBe(true);
    e.privado.descarte = [];
    expect(v.safeParse(Guardado, e).success).toBe(false);
  });
});

describe('quien ganó y ya salió', () => {
  it('conserva su nombre en el final, también su pareja', () => {
    let e = montar({ jugadores: ['A', 'B', 'C', 'D'], manos: { A: ['f1'] }, opciones: { parejas: true } });
    e = jugar(e, 'f1');
    for (const jugadorId of ['A', 'C']) e = aplicar(e, { tipo: 'salir', jugadorId }, contexto()).estado;
    const vista = vistaPara(e, sala, 'B');
    expect(vista.partida!.ganadores.map((id) => apodoDe(vista, id))).toEqual(['Apodo A', 'Apodo C']);
    const gana = vista.sucesos.findLast((s) => s.tipo === 'gana')!;
    expect(narrar(gana, vista, 'B')).toBe('Ganan Apodo A y Apodo C');
  });
});

describe('tras un corte', () => {
  it('el invitado sabe que está sin conexión y avisa al volver', async () => {
    vi.useFakeTimers();
    const red = new RedMemoria({ retraso: () => 20 });
    const anfitrion = await abrir(red, {});
    const cliente = invitar(red, anfitrion.codigo, 'Beto', {}, red.transporte());
    let vueltas = 0;
    cliente.alReconectar(() => vueltas++);
    await vi.advanceTimersByTimeAsync(300);
    expect([cliente.conectado(), vueltas]).toEqual([true, 0]);
    red.ausentar(anfitrion.codigo, true);
    await vi.advanceTimersByTimeAsync(100);
    expect(cliente.conectado()).toBe(false);
    red.ausentar(anfitrion.codigo, false);
    await vi.advanceTimersByTimeAsync(6_000);
    expect([cliente.conectado(), vueltas]).toEqual([true, 1]);
    cliente.salir();
    anfitrion.cerrar();
  });
});
