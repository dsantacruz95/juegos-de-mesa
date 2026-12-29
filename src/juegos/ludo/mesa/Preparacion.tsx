// Antes de jugar: cuántos son, quién se sienta en cada lado y qué partida. Lo marcado ya sirve para empezar.
import { useState, type CSSProperties } from 'react';
import { Titulo } from '../../../ui/Titulo';
import { TONOS } from '../escena/colores';
import { MAX_JUGADORES, type Color, type Largo, type Modo } from '../motor';
import { Simbolo } from '../ui/Simbolo';
import * as sonido from '../ui/sonido';
import { Muneco } from './Muneco';
import { LARGO_DE_NOMBRE, type Armado, type Jugador } from './partida';
import estilos from './Preparacion.module.css';

/** Cada color es un lado de la mesa: 0 abajo y en sentido horario. */
export const LADOS = ['abajo', 'izquierda', 'arriba', 'derecha'] as const;
const DE_FABRICA: readonly Color[] = [0, 2, 1, 3];
const CUANTOS = [2, 3, 4] as const;
/** Minutos, según las partidas simuladas del análisis. */
const MINUTOS: Record<Largo, Record<number, number>> = { rapido: { 2: 6, 3: 10, 4: 13 }, clasico: { 2: 14, 3: 25, 4: 40 } };

export function Preparacion({ inicial, alEmpezar, alVolver }: { inicial: Armado | null; alEmpezar: (armado: Armado) => void; alVolver: () => void }) {
  const [cuantos, ponerCuantos] = useState<number>(inicial?.jugadores.length ?? MAX_JUGADORES);
  // Siempre cuatro sitios: al bajar y volver a subir no se pierden los nombres.
  const [sitios, ponerSitios] = useState<Jugador[]>(() => {
    const previos = inicial?.jugadores ?? [];
    const libres = DE_FABRICA.filter((c) => !previos.some((p) => p.color === c));
    return Array.from({ length: MAX_JUGADORES }, (_, i) => previos[i] ?? { nombre: '', color: libres[i - previos.length]! });
  });
  const [modo, ponerModo] = useState<Modo>(inicial?.modo ?? 'todos');
  const [largo, ponerLargo] = useState<Largo>(inicial?.largo ?? 'rapido');

  const jugadores = sitios.slice(0, cuantos);
  const nombreDe = (j: Jugador) => j.nombre.trim() || TONOS[j.color].nombre;
  const parejas = modo === 'parejas' && cuantos === MAX_JUGADORES;

  const cambiarCuantos = (n: number) => {
    ponerCuantos(n);
    // Con dos, siempre enfrentados.
    if (n === 2) {
      ponerSitios((antes) => {
        const [uno, otro] = [antes[0]!, antes[1]!];
        const enfrente = ((uno.color + 2) % 4) as Color;
        return antes.map((s, i) => (i === 1 ? { ...s, color: enfrente } : s.color === enfrente && i > 1 ? { ...s, color: otro.color } : s));
      });
    }
  };

  /** El muñequito pasa al siguiente lado; si hay alguien, cambian de sitio. Con dos giran juntos. */
  const mudar = (quien: number) =>
    ponerSitios((antes) => {
      const siguiente = (c: Color) => ((c + 1) % 4) as Color;
      if (cuantos === 2) return antes.map((s) => ({ ...s, color: siguiente(s.color) }));
      const mio = antes[quien]!.color;
      const destino = siguiente(mio);
      return antes.map((s, i) => (i === quien ? { ...s, color: destino } : s.color === destino ? { ...s, color: mio } : s));
    });

  return (
    <form
      className={estilos.preparacion}
      onSubmit={(e) => {
        e.preventDefault();
        sonido.activar();
        alEmpezar({ jugadores, modo: parejas ? 'parejas' : 'todos', largo });
      }}
    >
      <header>
        <Titulo className={estilos.titulo}>Ludo en la mesa</Titulo>
        <p>Un solo equipo al centro. Cada quien toca su dado.</p>
      </header>

      <fieldset className={estilos.cuantos}>
        <legend>¿Cuántos juegan?</legend>
        {CUANTOS.map((n) => (
          <button key={n} type="button" aria-pressed={n === cuantos} onClick={() => cambiarCuantos(n)}>
            {n}
          </button>
        ))}
      </fieldset>

      <fieldset className={estilos.mesa}>
        <legend>¿Quién se sienta dónde?</legend>
        {jugadores.map((j, i) => (
          <div key={i} className={estilos.sitio} data-lado={j.color} style={{ '--jugador': TONOS[j.color].neon } as CSSProperties}>
            <button
              type="button"
              className={estilos.muneco}
              aria-label={`Cambiar de sitio a ${nombreDe(j)}: ahora ${TONOS[j.color].nombre}, ${LADOS[j.color]}`}
              onClick={() => mudar(i)}
            >
              <Muneco color={j.color} />
            </button>
            <input
              value={j.nombre}
              maxLength={LARGO_DE_NOMBRE}
              placeholder={TONOS[j.color].nombre}
              aria-label={`Nombre del jugador ${TONOS[j.color].nombre}`}
              autoComplete="off"
              enterKeyHint="done"
              onChange={(e) => ponerSitios((antes) => antes.map((s, k) => (k === i ? { ...s, nombre: e.target.value } : s)))}
            />
            <span className={estilos.lado}>
              <Simbolo color={j.color} />
              {LADOS[j.color]}
            </span>
          </div>
        ))}
        {DE_FABRICA.filter((c) => !jugadores.some((j) => j.color === c)).map((c) => (
          <div key={c} className={estilos.libre} data-lado={c} aria-hidden="true">
            libre
          </div>
        ))}
        <p className={estilos.pista}>Toca un muñequito para cambiarlo de sitio.</p>
      </fieldset>

      <fieldset className={estilos.opciones}>
        <legend>¿Cómo juegan?</legend>
        <button type="button" aria-pressed={!parejas} onClick={() => ponerModo('todos')}>
          <b>Todos contra todos</b>
          <small>Gana quien llega primero</small>
        </button>
        <button type="button" aria-pressed={parejas} aria-disabled={cuantos < MAX_JUGADORES} onClick={() => cuantos === MAX_JUGADORES && ponerModo('parejas')}>
          <b>Parejas</b>
          <small>
            {cuantos < MAX_JUGADORES
              ? 'Solo entre 4'
              : [0, 1].map((a) => [a, a + 2].map((c) => nombreDe(jugadores.find((j) => j.color === c)!)).join(' y ')).join(' contra ')}
          </small>
        </button>
        <button type="button" aria-pressed={largo === 'rapido'} onClick={() => ponerLargo('rapido')}>
          <b>Rápido</b>
          <small>2 fichas, unos {MINUTOS.rapido[cuantos]} min</small>
        </button>
        <button type="button" aria-pressed={largo === 'clasico'} onClick={() => ponerLargo('clasico')}>
          <b>Clásico</b>
          <small>4 fichas, unos {MINUTOS.clasico[cuantos]} min</small>
        </button>
      </fieldset>

      <footer className={estilos.pie}>
        <button type="button" onClick={alVolver}>
          Volver
        </button>
        <button type="submit" className={`principal ${estilos.empezar}`}>
          ¡Empezar!
        </button>
      </footer>
    </form>
  );
}
