// Las 75 con las salidas resaltadas. Solo se pinta en la pestaña de quien canta.
import { COLORES, css } from '../escena/colores';
import { LETRAS } from '../motor/cartillas';
import estilos from './Cantador.module.css';

export function Historial({ salidas, className = '' }: { salidas: readonly number[]; className?: string }) {
  const ultima = salidas.at(-1);
  return (
    <section className={`${estilos.historial} ${className}`} aria-label="Bolillas que han salido">
      <p>
        Van <b>{salidas.length}</b> de 75
      </p>
      <div>
        {LETRAS.map((letra, c) => (
          <ul key={letra} aria-label={letra}>
            <li aria-hidden="true" style={{ color: css(COLORES[c]!) }}>
              {letra}
            </li>
            {Array.from({ length: 15 }, (_, k) => {
              const n = c * 15 + k + 1;
              const salio = salidas.includes(n);
              return (
                <li key={n} data-salio={salio || undefined} data-ultima={n === ultima || undefined} style={salio ? { background: css(COLORES[c]!) } : undefined}>
                  {n}
                  {salio && <span className="oculto">{n === ultima ? ', la última' : ', salió'}</span>}
                </li>
              );
            })}
          </ul>
        ))}
      </div>
    </section>
  );
}
