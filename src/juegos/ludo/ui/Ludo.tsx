// Lo que se ve al entrar a `/ludo/`: elegir cómo jugar, un solo celular o las salas.
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { normalizarCodigo } from '../../../sala/codigo';
import { Cargando } from '../../../ui/Cargando';
import { ConMarca } from '../../../ui/identidad';
import { IDENTIDAD_LUDO } from './identidad';

const Selector = lazy(() => import('./Selector').then((m) => ({ default: m.Selector })));
const Mesa = lazy(() => import('../mesa/Mesa'));
// Aquí no se importa nada de salas: con un solo celular no se pide cuenta ni se descarga Firebase.
const SalasLudo = lazy(() => import('./Salas').then((m) => ({ default: m.SalasLudo })));

type Modo = 'modos' | 'mesa' | 'salas';

/** Cada modo tiene su dirección, para que recargar no saque de él. Sin ninguna se elige en el selector. */
const MODOS: Record<string, Modo> = { '#modos': 'modos', '#mesa': 'mesa', '#salas': 'salas' };
const modoDelEnlace = (): Modo | null =>
  normalizarCodigo(new URLSearchParams(location.hash.slice(1)).get('sala') ?? '') ? 'salas' : (MODOS[location.hash] ?? null);

const cambiarHash = (hash: string) => history.replaceState(null, '', location.pathname + location.search + hash);

export function Ludo() {
  const [modo, poner] = useState<Modo>(() => modoDelEnlace() ?? 'modos');
  /** Lo llenan las salas mientras hay una abierta. */
  const ocupada = useRef<(() => boolean) | null>(null);

  const alCambiar = () => {
    const nuevo = modoDelEnlace();
    if (nuevo && !ocupada.current?.()) {
      if (nuevo !== 'salas') ocupada.current = null;
      poner(nuevo);
    }
  };
  useEffect(() => {
    window.addEventListener('hashchange', alCambiar);
    return () => window.removeEventListener('hashchange', alCambiar);
  }, []);

  const irA = (nuevo: Modo) => {
    cambiarHash(`#${nuevo}`);
    poner(nuevo);
  };

  return (
    <ConMarca juego="ludo" identidad={IDENTIDAD_LUDO}>
      <Suspense fallback={<Cargando momento="cargando" />}>
        {modo === 'modos' ? (
          <Selector alElegir={irA} />
        ) : modo === 'mesa' ? (
          <Mesa alVolver={() => irA('modos')} />
        ) : (
          <SalasLudo ocupada={ocupada} alSalirDeSalas={alCambiar} />
        )}
      </Suspense>
    </ConMarca>
  );
}
