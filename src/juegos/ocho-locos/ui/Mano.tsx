import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { Carta } from '../arte/Carta';
import { ordenar, type CartaId } from '../motor';
import { disponer } from './disponer';
import estilos from './Mano.module.css';
import type { Jugada } from './useJugada';

interface Props {
  cartas: readonly CartaId[];
  jugada: Jugada;
  /** De quién es, para las animaciones. */
  yo: string;
  /** La que acabo de robar y puedo jugar: se trae a la vista. */
  robada: CartaId | null;
  /** Lo más alto que puede ser, en px. */
  alto: number;
  /** En la mesa ancha, una sola fila en abanico mientras asome lo suficiente de cada una. */
  abanico?: boolean;
}

/** Hacia dónde sigue la mano cuando no cabe. */
interface Resto {
  izquierda: boolean;
  derecha: boolean;
}

/** Lo que asoma como mínimo de cada carta del abanico; con menos, la mano pasa a filas. */
const ASOMA_EN_ABANICO = 20;

export function Mano({ cartas, jugada, yo, robada, alto, abanico: pideAbanico }: Props) {
  const marco = useRef<HTMLDivElement>(null);
  const [ancho, medir] = useState(0);
  const [resto, ponerResto] = useState<Resto>({ izquierda: false, derecha: false });
  /** Las cartas se acomodan con movimiento solo después de haberse visto una vez. */
  const [listo, alistar] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => alistar(true));
    return () => cancelAnimationFrame(id);
  }, []);
  const enOrden = ordenar(cartas);
  const { miTurno, valen, loca, mala } = jugada;

  const mirar = () => {
    const m = marco.current;
    if (!m) return;
    medir(m.clientWidth);
    ponerResto({ izquierda: m.scrollLeft > 4, derecha: m.scrollWidth - m.clientWidth - m.scrollLeft > 4 });
  };
  useLayoutEffect(() => {
    const observador = new ResizeObserver(mirar);
    observador.observe(marco.current!);
    return () => observador.disconnect();
  }, []);
  useLayoutEffect(mirar, [cartas.length]);
  // Al tocarme, la mano muestra la primera que sirve.
  const primera = enOrden.find((c) => valen.includes(c));
  useLayoutEffect(() => {
    if (miTurno && primera !== undefined && resto.derecha) {
      marco.current!.querySelector(`[data-carta="${primera}"]`)?.scrollIntoView({ inline: 'center', block: 'nearest' });
    }
  }, [miTurno]);
  useLayoutEffect(() => {
    if (robada !== null) marco.current!.querySelector(`[data-carta="${robada}"]`)?.scrollIntoView({ inline: 'center', block: 'nearest' });
  }, [robada, ancho]);

  /** La que se tocó: al irse (o sacudirse) con el foco encima, el foco se queda en la mano y no al inicio de la página. */
  const tocada = useRef<number | null>(null);
  useEffect(() => {
    const activo = document.activeElement as HTMLButtonElement | null;
    if (activo && activo !== document.body && !activo.disabled) return;
    const botones = marco.current!.querySelectorAll<HTMLElement>('button[data-carta]');
    const destino =
      robada !== null
        ? marco.current!.querySelector<HTMLElement>(`[data-carta="${robada}"]`)
        : tocada.current === null
          ? null
          : botones[Math.min(tocada.current, botones.length - 1)];
    destino?.focus({ preventScroll: true });
    destino?.scrollIntoView({ inline: 'nearest', block: 'nearest' });
  }, [cartas.length, robada, mala?.vez]);

  const n = cartas.length;
  const w = Math.round((alto - 34) / 1.4);
  // Las puntas giran y se salen: el abanico deja aire a los lados.
  const paso = n > 1 ? Math.min(w * 0.78, (ancho - w * 2.2) / (n - 1)) : 0;
  const abanico = pideAbanico && (n === 1 || paso >= ASOMA_EN_ABANICO);
  let hueco: CSSProperties;
  let lugar: (i: number) => CSSProperties;
  let desplaza = false;
  let columnas = n;
  if (abanico) {
    const total = w + paso * (n - 1);
    const giro = Math.min(2.6, 26 / n);
    hueco = { height: alto, '--ancho': `${w}px` } as CSSProperties;
    lugar = (i) => {
      const lejos = i - (n - 1) / 2;
      return {
        left: (ancho - total) / 2 + paso * i,
        top: 26 + (lejos * lejos * 26) / Math.max(9, (n * n) / 4),
        '--giro': `${lejos * giro}deg`,
        '--toque': `${i === n - 1 ? w : paso}px`,
      } as CSSProperties;
    };
  } else {
    const d = disponer(n, ancho || 300, pideAbanico ? alto - 22 : alto);
    desplaza = d.desplaza;
    columnas = d.columnas;
    const filas = Math.ceil(n / d.columnas);
    const total = d.carta + d.paso * (d.columnas - 1);
    hueco = { width: Math.max(total, 0), height: d.carta * 1.4 + d.fila * (filas - 1), '--ancho': `${d.carta}px` } as CSSProperties;
    lugar = (i) => {
      const fila = Math.floor(i / d.columnas);
      return { left: d.paso * (i % d.columnas), top: d.fila * fila, '--giro': '0deg' } as CSSProperties;
    };
  }

  return (
    <div className={[estilos.marco, abanico && estilos.abanico, desplaza && estilos.desplaza].filter(Boolean).join(' ')} data-izquierda={resto.izquierda || undefined} data-derecha={resto.derecha || undefined}>
      <div ref={marco} className={estilos.rollo} onScroll={mirar} data-ancla={`mano:${yo}`}>
        <ul aria-label="Tu mano" className={[estilos.mano, miTurno && estilos.miTurno, listo && estilos.fluye, !abanico && n > columnas && estilos.filas].filter(Boolean).join(' ')} style={hueco}>
          {enOrden.map((carta, i) => {
            const vale = valen.includes(carta);
            return (
              <li key={carta} style={lugar(i)} className={[vale && estilos.vale, (loca === carta || jugada.enviada === carta) && estilos.elegida].filter(Boolean).join(' ')}>
                <button
                  key={mala?.carta === carta ? mala.vez : 0}
                  type="button"
                  data-carta={carta}
                  className={mala?.carta === carta ? estilos.mala : undefined}
                  aria-disabled={!vale}
                  aria-pressed={loca === carta || undefined}
                  onClick={() => {
                    tocada.current = i;
                    jugada.tocar(carta);
                  }}
                >
                  <Carta carta={carta} />
                  <span className="oculto">
                    , carta {i + 1} de {n}
                    {miTurno && (vale ? ', se puede jugar' : ', no sirve ahora')}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
      {resto.derecha && (
        <span className={estilos.sigue} aria-hidden="true">
          ›
        </span>
      )}
      {resto.izquierda && (
        <span className={`${estilos.sigue} ${estilos.antes}`} aria-hidden="true">
          ‹
        </span>
      )}
    </div>
  );
}
