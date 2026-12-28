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

export function Fondo({ sucesos }: { sucesos: readonly Suceso[] }) {
  const vivo = useMedia(`${ANCHA} and (prefers-reduced-motion: no-preference)`);
  return vivo ? <Ambiente sucesos={sucesos} /> : null;
}

function Ambiente({ sucesos }: { sucesos: readonly Suceso[] }) {
  const capa = useRef<HTMLDivElement>(null);
  const ultimo = sucesos.at(-1)?.id ?? 0;
  const visto = useRef(ultimo);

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

  // El del color que infecta salta.
  useEffect(() => {
    const nuevos = sucesos.filter((s) => s.id > visto.current);
    visto.current = ultimo;
    const infeccion = nuevos.findLast((s) => s.tipo === 'bicho' || s.tipo === 'contagio');
    if (!infeccion || document.hidden) return;
    const colores = infeccion.tipo === 'contagio' ? infeccion.movidos.map((m) => colorDe(m.bicho)) : [colorDe(infeccion.organo)];
    for (const color of colores) {
      capa.current?.querySelector(`[data-bicho="${color}"]`)?.animate(
        [
          { transform: 'none', opacity: 0.17 },
          { offset: 0.2, transform: 'translateY(6%) scale(1.15, 0.85)', opacity: 0.45 },
          { offset: 0.5, transform: 'translateY(-32%) scale(0.95, 1.12) rotate(-12deg)', opacity: 0.6 },
          { offset: 0.75, transform: 'translateY(4%) scale(1.12, 0.9) rotate(4deg)', opacity: 0.4 },
          { transform: 'none', opacity: 0.17 },
        ],
        { duration: 1100, delay: 900, easing: 'ease-in-out' },
      );
    }
  }, [ultimo]);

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
