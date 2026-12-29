import { useLatido } from '../../../ui/ganchos';
import type { Segundos } from '../motor';
import estilos from './Partida.module.css';

interface Props {
  limite: number | null;
  segundos: Segundos;
  tiempo: () => number;
}

/** Se repinta solo. El límite trae el margen de la animación: nunca se muestra más de lo que dura un turno. */
export function Tiempo({ limite, segundos, tiempo }: Props) {
  useLatido(250);
  if (limite === null || segundos === null) return null;
  const quedan = Math.min(segundos, Math.max(0, Math.ceil((limite - tiempo()) / 1000)));
  return (
    <span className={[estilos.tiempo, quedan <= 5 && estilos.apurado].filter(Boolean).join(' ')} role="timer" aria-label={`${quedan} segundos`}>
      {quedan}
    </span>
  );
}
