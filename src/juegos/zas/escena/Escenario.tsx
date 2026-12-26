// Punto de entrada de lo decorativo de la partida. No lleva texto ni controles: el tiempo, las
// letras y la palabra van en HTML. Muestra el disco 2D mientras carga la escena 3D, y se queda
// con él si no hay WebGL 2 o se pierde el contexto.
import { useEffect, useRef, useState } from 'react';
import type { Partida, Suceso } from '../motor';
import { Disco2D } from './Disco2D';
import estilos from './Disco2D.module.css';
import type { Escena } from './tipos';

export interface PropsEscenario {
  partida: Partida;
  /** Los últimos, con `id` creciente: la escena anima solo los nuevos. */
  sucesos: readonly Suceso[];
  apurado?: boolean;
  /** En la pantalla final, repite el barrido de quien ganó. */
  celebrar?: boolean;
}

const REDUCIDO = '(prefers-reduced-motion: reduce)';

export function Escenario({ partida, sucesos, apurado = false, celebrar = false }: PropsEscenario) {
  const marco = useRef<HTMLDivElement>(null);
  const escena = useRef<Escena | null>(null);
  const [lista, ponerLista] = useState(false);
  const visto = useRef(sucesos.at(-1)?.id ?? 0);
  const actual = useRef({ partida, sucesos, apurado });
  actual.current = { partida, sucesos, apurado };

  useEffect(() => {
    const contenedor = marco.current!;
    let cancelado = false;
    let soltar = () => {};

    import('./escena').then(
      ({ crearEscena }) => {
        if (cancelado) return;
        // Un canvas nuevo cada vez: al liberar, el contexto queda inservible.
        const canvas = document.createElement('canvas');
        contenedor.appendChild(canvas);
        const movimiento = window.matchMedia(REDUCIDO);
        let creada: Escena;
        try {
          const modesto = window.matchMedia('(pointer: coarse)').matches && navigator.hardwareConcurrency <= 4;
          creada = crearEscena(canvas, { calidad: modesto ? 'baja' : 'alta', movimientoReducido: movimiento.matches });
        } catch {
          canvas.remove();
          return;
        }
        const observador = new ResizeObserver(() => creada.redimensionar());
        const alCambiarMovimiento = () => creada.reducirMovimiento(movimiento.matches);
        const alCambiarVista = () => creada.pausar(document.hidden);
        const alPerder = () => soltar();
        soltar = () => {
          soltar = () => {};
          observador.disconnect();
          movimiento.removeEventListener('change', alCambiarMovimiento);
          document.removeEventListener('visibilitychange', alCambiarVista);
          canvas.removeEventListener('webglcontextlost', alPerder);
          creada.liberar();
          canvas.remove();
          escena.current = null;
          ponerLista(false);
        };
        canvas.addEventListener('webglcontextlost', alPerder);
        movimiento.addEventListener('change', alCambiarMovimiento);
        document.addEventListener('visibilitychange', alCambiarVista);
        escena.current = creada;
        creada.pausar(document.hidden);
        creada.redimensionar();
        creada.actualizar(actual.current);
        const campeon = celebrar && actual.current.sucesos.findLast((s) => s.tipo === 'gana_partida');
        if (campeon) creada.animar(campeon);
        observador.observe(canvas);
        // Para las pruebas: el build no lo incluye.
        if (import.meta.env.DEV) Object.assign(contenedor, { escena: creada });
        ponerLista(true);
      },
      // Sin el archivo de la escena se sigue con el disco 2D.
      () => {},
    );

    return () => {
      cancelado = true;
      soltar();
    };
  }, [celebrar]);

  useEffect(() => escena.current?.actualizar({ partida, apurado }), [partida, apurado]);

  useEffect(() => {
    for (const suceso of sucesos) if (suceso.id > visto.current) escena.current?.animar(suceso);
    visto.current = sucesos.at(-1)?.id ?? visto.current;
  }, [sucesos]);

  return (
    <div className={estilos.marco} aria-hidden="true" data-escena={lista ? '3d' : '2d'}>
      {!lista && <Disco2D letras={partida.letras} apurado={apurado} />}
      <div ref={marco} className={estilos.lienzo} />
    </div>
  );
}
