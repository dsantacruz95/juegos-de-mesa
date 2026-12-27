import { useEffect } from 'react';
import { useLatido } from '../../../ui/ganchos';
import estilos from './Partida.module.css';
import { APURO_S } from './useNarracion';

interface Props {
  limite: number | null;
  tiempo: () => number;
  /** Solo para quien juega: se pone en rojo y avisa una vez. */
  alApurar?: () => void;
}

/** Se repinta solo, para no mover el resto de la pantalla. */
export function Tiempo({ limite, tiempo, alApurar }: Props) {
  useLatido(250);
  const quedan = limite === null ? null : Math.max(0, Math.ceil((limite - tiempo()) / 1000));
  const apurado = !!alApurar && quedan !== null && quedan <= APURO_S;
  useEffect(() => {
    if (apurado) alApurar!();
  }, [apurado]);

  if (quedan === null) return <span className={estilos.sinLimite}>sin límite</span>;
  return (
    <span className={[estilos.tiempo, apurado && estilos.apurado].filter(Boolean).join(' ')} role="timer" aria-label={`${quedan} segundos`}>
      {Math.floor(quedan / 60)}:{String(quedan % 60).padStart(2, '0')}
    </span>
  );
}
