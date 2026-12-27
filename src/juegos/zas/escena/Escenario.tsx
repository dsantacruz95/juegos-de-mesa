// Punto de entrada de lo decorativo de la partida. No lleva texto ni controles: el tiempo, las
// letras y la palabra van en HTML. Muestra el disco 2D mientras carga la escena 3D, y se queda
// con él si no hay WebGL 2 o se pierde el contexto.
import { useEffect, useRef } from 'react';
import { useEscena } from '../../../escena/useEscena';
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

export function Escenario({ partida, sucesos, apurado = false, celebrar = false }: PropsEscenario) {
  const marco = useRef<HTMLDivElement>(null);
  const visto = useRef(sucesos.at(-1)?.id ?? 0);
  const actual = useRef({ partida, sucesos, apurado });
  actual.current = { partida, sucesos, apurado };

  const { escena, lista } = useEscena<Escena>(marco, () => import('./escena').then((m) => m.crearEscena), {
    clave: celebrar,
    alMontar: (creada) => {
      creada.actualizar(actual.current);
      const campeon = celebrar && actual.current.sucesos.findLast((s) => s.tipo === 'gana_partida');
      if (campeon) creada.animar(campeon);
    },
  });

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
