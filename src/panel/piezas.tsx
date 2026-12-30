import { CATALOGO } from '../catalogo';
import estilos from './Panel.module.css';

const juegoDe = (id: string) => CATALOGO.find((j) => j.id === id);
/** Un juego que el catálogo no tiene se ve igual, con su id. */
export const nombreDe = (id: string): string => juegoDe(id)?.nombre ?? id;

export function Icono({ id }: { id: string }) {
  const juego = juegoDe(id);
  return (
    <svg className={estilos.icono} viewBox="0 0 64 64" aria-hidden="true">
      <path fill={juego?.tono ?? 'currentColor'} d={juego?.emblema ?? 'M32 8a24 24 0 1 1 0 48 24 24 0 0 1 0-48z'} />
    </svg>
  );
}

/** Siempre va junto a su número, que es lo que se lee. */
export const Medidor = ({ parte }: { parte: number }) => (
  <span className={estilos.medidor} aria-hidden="true">
    <i style={{ width: `${parte}%` }} />
  </span>
);
