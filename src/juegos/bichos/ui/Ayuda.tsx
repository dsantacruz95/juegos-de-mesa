// Las reglas, con palabras propias.
import { ORGANOS, TRATAMIENTOS } from '../arte/nombres';
import { Simbolo } from '../arte/Simbolo';
import { SANOS_PARA_GANAR, type Color, type Tratamiento } from '../motor';
import estilos from './Ayuda.module.css';

const COLORES: [Color, string][] = [
  ['rojo', 'Rojo (triángulo)'],
  ['verde', 'Verde (círculo)'],
  ['azul', 'Azul (cuadrado)'],
  ['amarillo', 'Amarillo (rombo)'],
  ['multi', 'Multicolor (estrella): combina con todos'],
];

const EFECTOS: Record<Tratamiento, string> = {
  contagio: 'pasa los bichos de tus órganos a órganos libres de los demás.',
  ladron: 'te llevas un órgano ajeno que no sea inmune y de un color que no tengas.',
  trasplante: 'intercambia un órgano entre dos personas, contigo o sin ti.',
  guante: 'los demás tiran sus cartas, roban otras y pierden el turno.',
  error: 'cambias tu cuerpo entero con el de otra persona.',
};

export function Ayuda() {
  return (
    <details className={`panel ${estilos.ayuda}`}>
      <summary>¿Cómo se juega?</summary>
      <p>
        Gana quien primero junte {SANOS_PARA_GANAR} órganos sanos de distinto color. De 2 a 6 personas, con 3 cartas cada una.
      </p>
      <p>
        En tu turno juegas una carta, o descartas las que quieras. Después robas hasta tener 3. Si la sala tiene límite de
        tiempo y se acaba, se descarta una de tus cartas al azar y pasa el turno.
      </p>

      <h3>Cartas</h3>
      <ul>
        <li>
          <b>Órganos:</b> {Object.values(ORGANOS).join(', ')}. Van en tu cuerpo, sin repetir color.
        </li>
        <li>
          <b>Bichos:</b> contra órganos ajenos de su color. Infecta un órgano libre, quita una vacuna o destruye uno que ya
          estaba infectado.
        </li>
        <li>
          <b>Medicinas:</b> para tus órganos de su color. Cura uno infectado, vacuna uno libre y la segunda vacuna lo vuelve
          inmune: ya no le pasa nada.
        </li>
      </ul>

      <h3>Tratamientos</h3>
      <ul>
        {(Object.keys(EFECTOS) as Tratamiento[]).map((cual) => (
          <li key={cual}>
            <b>{TRATAMIENTOS[cual]}</b>: {EFECTOS[cual]}
          </li>
        ))}
      </ul>

      <h3>Colores</h3>
      <ul className={estilos.colores}>
        {COLORES.map(([color, nombre]) => (
          <li key={color}>
            <Simbolo color={color} />
            {nombre}
          </li>
        ))}
      </ul>
      <p>Para curar o quitar una vacuna manda el color de la carta que está encima del órgano.</p>

      <p className="suave">
        El equipo que crea la sala lleva las cuentas y quien lo maneje podría llegar a ver todas las cartas: juega con gente
        de confianza. Si ese equipo sale, otra persona de la sala puede seguir dirigiendo, y entonces es su equipo el que lleva
        las cuentas.
      </p>
    </details>
  );
}
