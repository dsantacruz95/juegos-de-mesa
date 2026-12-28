// En el celular nada se mueve en bucle, por la batería: cada tanto, un solo personaje hace un gesto corto.
import { useEffect, type RefObject } from 'react';
import { ANCHA, useMedia } from './efectos';

const azar = (n: number) => Math.floor(Math.random() * n);

const LATE = [1, 1.16, 0.97, 1.1, 1].map((k) => ({ transform: `scale(${k})` }));
const TIRITA = [0, -1, 1, -1, 1, -0.5, 0].map((k) => ({ transform: `translateX(${k * 5}%) rotate(${k * 4}deg)` }));
const SALTA = [
  { transform: 'none' },
  { transform: 'scale(1.18, 0.8)' },
  { transform: 'translateY(-16%) scale(0.9, 1.14) rotate(-10deg)' },
  { transform: 'scale(1.14, 0.86)' },
  { transform: 'none' },
];

export function useGestos(raiz: RefObject<HTMLElement | null>) {
  const ancha = useMedia(ANCHA);
  const movimiento = useMedia('(prefers-reduced-motion: no-preference)');
  const vivo = movimiento && !ancha;
  useEffect(() => {
    if (!vivo) return;
    let espera = 0;
    let cierre = 0;
    const gesto = () => {
      espera = window.setTimeout(gesto, 2000 + azar(3000));
      if (document.hidden) return;
      const organos = raiz.current?.querySelectorAll('[data-organo]');
      if (!organos?.length) return;
      const organo = organos[azar(organos.length)]!;
      const cuerpo = organo.querySelector('[data-capa="vida"]');
      const bicho = organo.querySelector('[data-capa="bicho"]');
      if (bicho && azar(2)) bicho.animate(SALTA, { duration: 700 });
      else if (bicho) cuerpo?.animate(TIRITA, { duration: 600 });
      else if (azar(2)) cuerpo?.animate(LATE, { duration: 700 });
      else {
        organo.setAttribute('data-gesto', 'parpadea');
        cierre = window.setTimeout(() => organo.removeAttribute('data-gesto'), 160);
      }
    };
    espera = window.setTimeout(gesto, 2000 + azar(3000));
    return () => {
      clearTimeout(espera);
      clearTimeout(cierre);
    };
  }, [vivo]);
}
