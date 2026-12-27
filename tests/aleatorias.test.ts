import { expect, it } from 'vitest';
import { CATEGORIAS } from '../src/juegos/zas/categorias';
import {
  aplicar,
  avanzar,
  crearEstado,
  LETRAS,
  MAX_SUCESOS,
  proximoVencimiento,
  type Accion,
  type EstadoJuego,
} from '../src/juegos/zas/motor';
import { aplicarCambio, diferencia } from '../src/sala/cambios';
import { MensajeAnfitrion, type EstadoPublico } from '../src/sala/mensajes';
import * as v from 'valibot';
import { semilla } from './apoyo';

const PARTIDAS = 1_000;
const PASOS = 300;

function publico(e: EstadoJuego): EstadoPublico {
  return {
    codigo: 'AAAAAA',
    titulo: 'Sala',
    ubicacion: 'PE',
    conClave: false,
    enLobby: true,
    entradaAbierta: true,
    anfitrionId: 'j0',
    fotos: {},
    quietoEn: null,
    jugadores: e.jugadores,
    partida: e.partida,
    sucesos: e.sucesos,
  };
}

/** Lo que ve un invitado aplicando solo los cambios que viajan por la red. */
function seguir() {
  let visto: EstadoPublico | null = null;
  let anterior: EstadoPublico | null = null;
  return (e: EstadoJuego, contexto: string) => {
    const ahora = publico(e);
    if (!visto || !anterior) visto = structuredClone(ahora);
    else {
      const cambio = diferencia(anterior, ahora);
      if (cambio) {
        const mensaje = v.parse(MensajeAnfitrion, JSON.parse(JSON.stringify({ tipo: 'cambio', seq: 1, ...cambio })));
        if (mensaje.tipo !== 'cambio') throw new Error('tipo');
        const { tipo: _tipo, seq: _seq, ...datos } = mensaje;
        visto = aplicarCambio(visto, datos);
      }
    }
    anterior = ahora;
    expect(visto, contexto).toEqual(ahora);
  };
}

function comprobar(e: EstadoJuego, contexto: string): void {
  const falla = (que: string) => {
    throw new Error(`${contexto}: ${que}\n${JSON.stringify(e.partida)}`);
  };
  if (e.sucesos.length > MAX_SUCESOS) falla('demasiados sucesos');
  if (e.sucesos.some((s, i) => i > 0 && s.id <= e.sucesos[i - 1]!.id)) falla('ids de sucesos');
  const p = e.partida;
  if (!p) return;
  const abiertas = p.jugadas.filter((j) => j.estado === 'abierta');
  const libres = LETRAS.filter((l) => p.letras[l] === null).length;
  const pausada = p.pausaDesde !== null;

  if (p.fase === 'turno' && !p.turno) falla('sin turno');
  if (p.fase !== 'turno' && p.turno) falla('turno fuera de fase');
  if ((p.fase === 'cuenta' || p.fase === 'finRonda') && p.limiteFase === null) falla('sin límite de fase');
  if (p.fase === 'cierre' && abiertas.length === 0) falla('cierre sin ventanas');
  if (p.fase !== 'finPartida' && proximoVencimiento(e) === null) falla('nada vence');
  if (libres < p.pendientes.length + (p.turno ? 1 : 0)) falla('faltan letras para los turnos');
  if (libres === 0 && p.pendientes.length > 0) falla('cierre con pendientes');
  if (p.fase !== 'finRonda' && p.fase !== 'finPartida') {
    if (p.turno && !p.vivos.includes(p.turno.jugadorId)) falla('turno de un eliminado');
    if (p.pendientes.some((t) => !p.vivos.includes(t.jugadorId))) falla('pendiente de un eliminado');
    if (abiertas.some((j) => !p.vivos.includes(j.autorId))) falla('ventana de un eliminado');
  }
  if (p.votacion && !abiertas.some((j) => j.id === p.votacion!.jugadaId)) falla('votación sin jugada');
  if (!pausada && p.fase !== 'finPartida' && e.jugadores.filter((j) => j.conectado).length < 2) {
    falla('debía estar en pausa');
  }
  for (const letra of LETRAS) {
    const id = p.letras[letra];
    if (id !== null && !p.jugadas.some((j) => j.id === id && j.letra === letra && j.estado !== 'rechazada')) {
      falla(`letra ${letra} sin jugada`);
    }
  }
  if (e.jugadores.reduce((suma, j) => suma + j.puntos, 0) > p.ronda) falla('más de un punto por ronda');
}

it(`${PARTIDAS} partidas aleatorias cumplen las invariantes y terminan`, { timeout: 300_000 }, () => {
  const vistos = new Set<string>();
  for (let n = 1; n <= PARTIDAS; n++) {
    const azar = semilla(n);
    const entero = (max: number) => Math.floor(azar() * max);
    const elegir = <T>(lista: readonly T[]) => lista[entero(lista.length)]!;
    let e = crearEstado(CATEGORIAS);
    let t = 0;
    let nuevos = 0;
    const hacer = (accion: Accion) => {
      e = aplicar(e, accion, { ahora: t, azar }).estado;
    };
    const unir = () => hacer({ tipo: 'unir', jugadorId: `j${nuevos}`, apodo: `j${nuevos++}` });
    for (let i = 2 + entero(7); i > 0; i--) unir();
    hacer({ tipo: 'iniciar' });
    // El rearmado con cambios se comprueba en una de cada diez partidas, paso a paso.
    const rearmar = n % 10 === 0 ? seguir() : null;

    // Cada partida tiene su temperamento: cuánto se juega, se impugna y se cae la gente.
    const juega = 0.3 + azar() * 0.6;
    const enContra = azar();
    const revuelta = azar() * 0.06;
    for (let paso = 0; paso < PASOS; paso++) {
      const p = e.partida;
      const ids = e.jugadores.map((j) => j.id);
      const dado = azar();
      if (!p) {
        for (const id of ids) hacer({ tipo: 'conexion', jugadorId: id, conectado: true });
        while (e.jugadores.length < 2) unir();
        hacer({ tipo: 'iniciar' });
      } else if (dado < revuelta) {
        const que = azar();
        if (que < 0.35) hacer({ tipo: 'conexion', jugadorId: elegir(ids), conectado: false });
        else if (que < 0.8) hacer({ tipo: 'conexion', jugadorId: elegir(ids), conectado: true });
        else if (que < 0.85 && ids.length > 2) hacer({ tipo: 'expulsar', jugadorId: elegir(ids) });
        else if (que < 0.9) hacer({ tipo: 'salir', jugadorId: elegir(ids) });
        else unir();
      } else if (p.votacion && dado < 0.6) {
        hacer({ tipo: 'votar', jugadorId: elegir(ids), votoId: p.votacion.id, vale: azar() > enContra });
      } else if (dado < 0.3 && p.jugadas.length) {
        const abiertas = p.jugadas.filter((j) => j.estado === 'abierta');
        if (abiertas.length) hacer({ tipo: 'impugnar', jugadorId: elegir(ids), jugadaId: elegir(abiertas).id });
      } else if (p.turno && azar() < juega) {
        const libres = LETRAS.filter((l) => p.letras[l] === null);
        const letra = azar() < 0.95 ? elegir(libres) : 'Z';
        hacer({
          tipo: 'jugar',
          jugadorId: p.turno.jugadorId,
          turnoId: p.turno.id,
          palabra: `${letra}${entero(30)}`,
        });
      }
      t += azar() < 0.02 ? 2_500 + entero(10_000) : entero(1_900);
      e = avanzar(e, t);
      comprobar(e, `partida ${n}, paso ${paso}`);
      rearmar?.(e, `cambios: partida ${n}, paso ${paso}`);
      for (const s of e.sucesos) vistos.add(s.tipo === 'eliminado' ? `eliminado:${s.motivo}` : s.tipo);
    }

    // Sin más acciones, todo acaba en fin de partida o en la sala de espera.
    for (let i = 0; i < 2_000 && e.partida && e.partida.fase !== 'finPartida'; i++) {
      t += 1_000;
      e = avanzar(e, t);
      comprobar(e, `partida ${n}, final`);
      // Una pausa solo vence aquí: dura más que cualquier salto del recorrido.
      for (const s of e.sucesos) vistos.add(s.tipo);
    }
    expect(e.partida === null || e.partida.fase === 'finPartida', `partida ${n} no termina`).toBe(true);
  }
  // El recorrido llegó a las ramas importantes.
  for (const tipo of ['recarga', 'gana_partida', 'letra_devuelta', 'partida_detenida', 'eliminado:rechazos', 'eliminado:expulsado']) {
    expect(vistos, tipo).toContain(tipo);
  }
});
