// La misma carta con CSS, para mientras carga la escena o si no hay WebGL 2. Igual para todos.
import { ANTIFAZ_SVG } from './formas';
import estilos from './Naipe2D.module.css';

interface Props {
  vuelta: boolean;
  revelada: boolean;
  /** Cartas del mazo detrás. */
  faltan: number;
  /** Avance de "Revelar", de 0 a 1. */
  carga: number;
}

export function Antifaz({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 64 64" aria-hidden="true">
      <path d={ANTIFAZ_SVG} fillRule="evenodd" />
    </svg>
  );
}

export function Naipe2D({ vuelta, revelada, faltan, carga }: Props) {
  return (
    <div
      className={estilos.naipe}
      data-naipe
      data-vuelta={vuelta || revelada || undefined}
      data-revelada={revelada || undefined}
      aria-hidden="true"
    >
      {faltan > 0 && <div className={estilos.mazo} />}
      {faltan > 1 && <div className={`${estilos.mazo} ${estilos.otro}`} />}
      <div className={estilos.giro}>
        <div className={estilos.dorso} />
        <div className={estilos.cara}>
          <i />
        </div>
      </div>
      <div className={estilos.antifaz} style={{ scale: String(1 + 0.12 * carga) }}>
        <Antifaz />
      </div>
    </div>
  );
}
