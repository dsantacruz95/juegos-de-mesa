// Bichos que derivan y burbujas que suben, detrás de todo. Solo en pantallas anchas y con movimiento.
import { useEffect, useRef, type CSSProperties } from 'react';
import { colorDe, type Color, type Suceso } from '../motor';
import { ANCHA, useMedia } from './efectos';
import estilos from './Fondo.module.css';

/** Sitio y tamaño en % y en `vmin`; cada uno con su ritmo. */
const BICHOS: [Color, number, number, number, number][] = [
  ['rojo', 3, 12, 24, 17],
  ['verde', 80, 6, 20, 23],
  ['azul', 86, 58, 26, 19],
  ['amarillo', 7, 66, 21, 21],
  ['multi', 44, 34, 30, 29],
];
const BURBUJAS = 14;
const QUIETOS: [Color, number, number, number][] = [
  ['rojo', 2, 14, 30],
  ['verde', 72, 8, 26],
  ['azul', 66, 48, 34],
  ['amarillo', 6, 52, 28],
  ['multi', 36, 26, 32],
];

export function Fondo({ sucesos, jugando }: { sucesos: readonly Suceso[]; jugando: boolean }) {
  const ancha = useMedia(ANCHA);
  const movimiento = useMedia('(prefers-reduced-motion: no-preference)');
  if (!movimiento) return null;
  if (ancha) return <Ambiente sucesos={sucesos} />;
  // En pantallas angostas, solo en la partida de quien juega.
  return jugando ? <Quietos sucesos={sucesos} /> : null;
}

/** El del color que infecta salta. */
function useBrinco(sucesos: readonly Suceso[]) {
  const capa = useRef<HTMLDivElement>(null);
  const ultimo = sucesos.at(-1)?.id ?? 0;
  const visto = useRef(ultimo);

  useEffect(() => {
    const nuevos = sucesos.filter((s) => s.id > visto.current);
    visto.current = ultimo;
    const infeccion = nuevos.findLast((s) => s.tipo === 'bicho' || s.tipo === 'contagio');
    if (!infeccion || document.hidden) return;
    const colores = infeccion.tipo === 'contagio' ? infeccion.movidos.map((m) => colorDe(m.bicho)) : [colorDe(infeccion.organo)];
    for (const color of colores) {
      const bicho = capa.current?.querySelector(`[data-bicho="${color}"]`);
      if (!bicho) continue;
      const opacity = Number(getComputedStyle(bicho).opacity);
      bicho.animate(
        [
          { transform: 'none', opacity },
          { offset: 0.2, transform: 'translateY(6%) scale(1.15, 0.85)', opacity: 0.45 },
          { offset: 0.5, transform: 'translateY(-32%) scale(0.95, 1.12) rotate(-12deg)', opacity: 0.6 },
          { offset: 0.75, transform: 'translateY(4%) scale(1.12, 0.9) rotate(4deg)', opacity: 0.4 },
          { transform: 'none', opacity },
        ],
        { duration: 1100, delay: 900, easing: 'ease-in-out' },
      );
    }
  }, [ultimo]);

  return capa;
}

/** En el celular, quietos: solo se mueven cuando pasa algo. Los que no caben se ven al saltar. */
function Quietos({ sucesos }: { sucesos: readonly Suceso[] }) {
  const capa = useBrinco(sucesos);
  return (
    <div className={estilos.fondo} aria-hidden="true" data-fondo="">
      <div ref={capa} className={estilos.capa}>
        {QUIETOS.map(([color, x, y, lado]) => (
          <span key={color} className={estilos.bicho} data-bicho={color} style={{ left: `${x}%`, top: `${y}%`, width: `${lado}vmin`, height: `${lado}vmin` }}>
            <svg viewBox="0 0 100 100">
              <use href={`#bx-bicho-${color}`} width="100" height="100" />
            </svg>
          </span>
        ))}
      </div>
    </div>
  );
}

function Ambiente({ sucesos }: { sucesos: readonly Suceso[] }) {
  const capa = useBrinco(sucesos);

  // Se mueve un poco en contra del puntero, como si tuviera fondo.
  useEffect(() => {
    let cuadro = 0;
    const mover = (e: PointerEvent) => {
      cancelAnimationFrame(cuadro);
      cuadro = requestAnimationFrame(() => {
        const x = (0.5 - e.clientX / innerWidth) * 24;
        const y = (0.5 - e.clientY / innerHeight) * 16;
        capa.current!.style.transform = `translate(${x}px, ${y}px)`;
      });
    };
    addEventListener('pointermove', mover);
    return () => {
      removeEventListener('pointermove', mover);
      cancelAnimationFrame(cuadro);
    };
  }, []);

  // Parpadeos y miradas, de a pocos y a destiempo.
  useEffect(() => {
    let cierre = 0;
    let turno = 0;
    const gesto = setInterval(() => {
      if (document.hidden) return;
      const vivos = document.querySelectorAll('[data-organo], [data-bicho]');
      // Más por vez cuantos más hay, para que ninguno pase demasiado tiempo quieto.
      const elegidos = Array.from({ length: Math.ceil(vivos.length / 10) }, () => vivos[Math.floor(Math.random() * vivos.length)]!);
      const cual = ['parpadea', 'parpadea', 'izquierda', 'parpadea', 'derecha'][turno++ % 5]!;
      elegidos.forEach((el) => el.setAttribute('data-gesto', cual));
      cierre = window.setTimeout(() => elegidos.forEach((el) => el.removeAttribute('data-gesto')), cual === 'parpadea' ? 140 : 800);
    }, 900);
    return () => {
      clearInterval(gesto);
      clearTimeout(cierre);
    };
  }, []);

  return (
    <div className={estilos.fondo} aria-hidden="true" data-fondo="">
      <div ref={capa} className={estilos.capa}>
        {BICHOS.map(([color, x, y, lado, dura], i) => (
          <span key={color} className={estilos.bicho} data-bicho={color} style={{ left: `${x}%`, top: `${y}%`, width: `${lado}vmin`, height: `${lado}vmin` }}>
            <span className={estilos.deriva} style={{ '--dura': `${dura}s`, '--fase': `${-i * 7}s` } as CSSProperties}>
              <svg viewBox="0 0 100 100">
                <use href={`#bx-bicho-${color}`} width="100" height="100" />
              </svg>
            </span>
          </span>
        ))}
        {Array.from({ length: BURBUJAS }, (_, i) => {
          const lado = 8 + ((i * 7) % 5) * 5;
          return (
            <span
              key={i}
              className={estilos.burbuja}
              style={{ left: `${(i * 67) % 100}%`, width: lado, height: lado, '--dura': `${11 + ((i * 5) % 9)}s`, '--fase': `${-i * 2.3}s` } as CSSProperties}
            />
          );
        })}
      </div>
    </div>
  );
}
