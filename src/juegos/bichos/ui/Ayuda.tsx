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

/** Las de la expansión se explican con ella. */
type DeSiempre = Exclude<Tratamiento, 'burbuja' | 'trueque' | 'cafecito' | 'frasco'>;

const EFECTOS: Record<DeSiempre, string> = {
  contagio: 'pasa los bichos de tus órganos a órganos libres de los demás.',
  ladron: 'te llevas un órgano ajeno que no sea inmune y de un color que no tengas.',
  trasplante: 'intercambia un órgano entre dos personas, contigo o sin ti.',
  guante: 'los demás tiran sus cartas, roban otras y pierden el turno.',
  error: 'cambias tu cuerpo entero con el de otra persona.',
  viti: 'shhh, Viti duerme. Solo hay una en todo el mazo, y entra si se eligió al crear la sala. Se va un bicho de tu cuerpo, si tienes, y nadie puede atacar a nadie hasta tu próximo turno. Sí se pueden poner órganos y medicinas, o descartar.',
};

/** Lo que suma la expansión. */
function DeLaExpansion() {
  return (
    <>
      <h3>Expansión</h3>
      <ul>
        <li>
          <b>{ORGANOS.gris}:</b> un sexto órgano. No le entran bichos ni medicinas, pero se puede robar e intercambiar.
        </li>
        <li>
          <b>Bicho mutante:</b> solo lo curan las megamedicinas.
        </li>
        <li>
          <b>Megamedicina:</b> cura cualquier bicho de su color, y sola vuelve inmune un órgano libre.
        </li>
        <li>
          <b>{TRATAMIENTOS.burbuja}:</b> cuando una carta viene hacia ti tienes 5 segundos para anularla. Quien atacó busca
          otro objetivo, que puede ser su propio cuerpo.
        </li>
        <li>
          <b>{TRATAMIENTOS.trueque}:</b> cambias tus cartas con las de otra persona y puedes jugar una.
        </li>
        <li>
          <b>{TRATAMIENTOS.cafecito}:</b> juegas hasta dos cartas más en este turno.
        </li>
        <li>
          <b>{TRATAMIENTOS.frasco}:</b> saca del juego un bicho de tu cuerpo, también uno mutante.
        </li>
      </ul>
    </>
  );
}

function DeViti() {
  return (
    <>
      <h3>{TRATAMIENTOS.viti}</h3>
      <p>{EFECTOS.viti[0]!.toUpperCase() + EFECTOS.viti.slice(1)}</p>
    </>
  );
}

/** Con `mazoCon`, lo de esta sala va primero. */
export function Ayuda({ mazoCon }: { mazoCon?: { expansion: boolean; viti: boolean } }) {
  const extras = [
    { clave: 'expansion', en: !!mazoCon?.expansion, texto: <DeLaExpansion key="expansion" /> },
    { clave: 'viti', en: !!mazoCon?.viti, texto: <DeViti key="viti" /> },
  ];
  return (
    <details className={`panel ${estilos.ayuda}`}>
      <summary>¿Cómo se juega?</summary>
      {mazoCon && (
        <p>
          <b>
            En esta sala: {mazoCon.expansion ? 'Expansión' : 'Básica'}, {mazoCon.viti ? 'con' : 'sin'} Viti.
          </b>
        </p>
      )}
      {extras.map((x) => x.en && x.texto)}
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
          <b>Órganos:</b> {Object.entries(ORGANOS)
            .flatMap(([color, nombre]) => (color === 'gris' ? [] : [nombre]))
            .join(', ')}. Van en tu cuerpo, sin repetir color.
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
        {(Object.keys(EFECTOS) as DeSiempre[]).filter((cual) => cual !== 'viti').map((cual) => (
          <li key={cual}>
            <b>{TRATAMIENTOS[cual]}</b>: {EFECTOS[cual]}
          </li>
        ))}
      </ul>

      {/* Lo que esta sala no usa, al final. */}
      {extras.map((x) => !x.en && x.texto)}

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
