// Lo común a la partida del celular y a la mesa de PC. Vive por encima de las dos, así que cambiar de tamaño no pierde nada.
import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react';
import { useDespierto } from '../../../ui/ganchos';
import { ANCHA, useMedia } from './efectos';
import { hayPopover } from './Emotes';
import { puedeFrenar } from './Expansion';
import estilos from './Partida.module.css';
import type { MesaBichos } from './Sala';
import * as sonido from './sonido';
import { useNarracion } from './useNarracion';
import { useSeleccion } from './useSeleccion';

/** Desde aquí se ve la mesa; por debajo, la partida de siempre. */
export const usePantallaPC = () => useMedia(ANCHA);

export function useMesa(mesa: MesaBichos) {
  const eleccion = useSeleccion(mesa);
  const { seleccion, opciones, miTurno } = eleccion;
  const narracion = useNarracion(mesa);
  const [menu, ponerMenu] = useState(false);
  const [conQr, ponerConQr] = useState(false);
  const raiz = useRef<HTMLElement>(null);
  useDespierto(true);

  const eligiendo =
    miTurno && seleccion.modo === 'carta' && !!opciones && opciones.tipo !== 'directa' && opciones.tipo !== 'ninguna';

  // Con una Burbuja que usar, nada puede quedar por delante del botón.
  const frenable = puedeFrenar(mesa) ? mesa.estado.partida!.turno!.id : null;
  useEffect(() => {
    if (frenable === null) return;
    document.querySelectorAll<HTMLDialogElement>('dialog[open]').forEach((d) => d.close());
    // Sin popovers, el selector lanza un error.
    if (hayPopover()) document.querySelectorAll<HTMLElement>('[popover]:popover-open').forEach((d) => d.hidePopover());
  }, [frenable]);

  // El foco va al primer objetivo al elegir carta, y vuelve a la mano al cancelar o confirmar.
  const carta = seleccion.modo === 'carta' ? seleccion.carta : null;
  const anterior = useRef<number | null>(null);
  useEffect(() => {
    const buscar = (selector: string) => raiz.current?.querySelector<HTMLElement>(selector);
    if (carta !== null && miTurno) {
      (buscar(`[data-objetivo], .${estilos.objetivos} :is(button, select)`) ?? buscar('[data-confirmar]:enabled'))?.focus();
    } else if (carta === null && anterior.current !== null) {
      (buscar(`[data-carta="${anterior.current}"]`) ?? buscar('[data-carta]'))?.focus();
    }
    anterior.current = carta;
  }, [carta]);

  return {
    eleccion,
    ...narracion,
    eligiendo,
    menu,
    ponerMenu,
    conQr,
    ponerConQr,
    raiz,
    apurar() {
      narracion.avisarApuro();
      sonido.apuro();
    },
    alTeclear(e: KeyboardEvent) {
      // Una tecla sostenida no confirma sola.
      if (e.repeat && (e.key === 'Enter' || e.key === ' ')) e.preventDefault();
      if (e.key === 'Escape' && seleccion.modo !== 'nada') eleccion.cancelar();
    },
    alTocar(e: MouseEvent) {
      if (eleccion.bloqueado() || e.detail > 1) {
        e.preventDefault();
        e.stopPropagation();
      }
    },
  };
}

export type Comun = ReturnType<typeof useMesa>;
