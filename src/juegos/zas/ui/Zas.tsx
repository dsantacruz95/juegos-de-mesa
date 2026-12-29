import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { normalizarCodigo } from '../../../sala/codigo';
import { Cargando } from '../../../ui/Cargando';
import { ConMarca } from '../../../ui/identidad';
import { IDENTIDAD_ZAS } from './identidad';

const Selector = lazy(() => import('../mesa/Selector').then((m) => ({ default: m.Selector })));
const Mesa = lazy(() => import('../mesa/Mesa').then((m) => ({ default: m.Mesa })));
// Aquí no se importa nada de salas: el modo mesa no pide cuenta ni descarga Firebase.
const SalasZas = lazy(() => import('./Salas').then((m) => ({ default: m.SalasZas })));

type Modo = 'modos' | 'mesa' | 'salas';

/** Cada modo tiene su dirección, para que recargar no saque de él. Sin ninguna se elige en el selector. */
const MODOS: Record<string, Modo> = { '#modos': 'modos', '#mesa': 'mesa', '#salas': 'salas' };
const modoDelEnlace = (): Modo | null =>
  normalizarCodigo(new URLSearchParams(location.hash.slice(1)).get('sala') ?? '') ? 'salas' : (MODOS[location.hash] ?? null);

const cambiarHash = (hash: string) => history.replaceState(null, '', location.pathname + location.search + hash);

export function Zas() {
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
    <ConMarca juego="zas" identidad={IDENTIDAD_ZAS}>
      <Suspense fallback={<Cargando momento="cargando" />}>
        {modo === 'modos' ? (
          <Selector alElegir={(elegido) => irA(elegido === 'mesa' ? 'mesa' : 'salas')} />
        ) : modo === 'mesa' ? (
          <Mesa alSalir={() => irA('modos')} />
        ) : (
          <SalasZas ocupada={ocupada} alSalirDeSalas={alCambiar} />
        )}
      </Suspense>
    </ConMarca>
  );
}
