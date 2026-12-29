// Las reglas, con palabras propias y las cartas a la vista.
import { Carta } from '../arte/Carta';
import { Ocho } from '../arte/Ocho';
import type { CartaId, Opciones } from '../motor';
import { reglasDe } from './Parejas';
import estilos from './Ayuda.module.css';

const ESPECIALES: [CartaId, string, string][] = [
  [18 as CartaId, '+2', 'El siguiente roba dos y pierde el turno.'],
  [44 as CartaId, 'Salta', 'El siguiente pierde el turno.'],
  [70 as CartaId, 'Vuelta', 'La ronda gira al otro lado. Entre dos, repites turno.'],
  [96 as CartaId, '8 loco', 'Va sobre cualquier carta y tú pides el color.'],
  [100 as CartaId, '8 loco +4', 'Pides el color y el siguiente roba cuatro.'],
];

/** Con `opciones`, las de esta sala van primero. */
export function Ayuda({ opciones }: { opciones?: Opciones }) {
  return (
    <details className={`panel ${estilos.ayuda}`}>
      <summary>¿Cómo se juega?</summary>
      <div className={estilos.meta}>
        <Ocho pose="contenta" className={estilos.ocho} />
        <p>Gana quien primero se quede sin cartas. De 2 a 8 personas, con 7 cartas cada una.</p>
      </div>
      {opciones && (
        <p>
          <b>En esta sala:</b> {reglasDe(opciones).join(' · ')}.
        </p>
      )}
      <p>
        En tu turno pones una carta del mismo color, número o símbolo que la de arriba. Si no tienes, robas: si la que sale
        sirve, puedes jugarla ahí mismo.
      </p>
      <ul className={estilos.cartas}>
        {ESPECIALES.map(([carta, nombre, efecto]) => (
          <li key={nombre}>
            <span className={estilos.carta}>
              <Carta carta={carta} sinNombre />
            </span>
            <span>
              <b>{nombre}.</b> {efecto}
            </span>
          </li>
        ))}
      </ul>
      <h3>¡Última!</h3>
      <p>
        Cuando vayas a quedarte con una carta, enciende «¡Última!» antes de jugar (o tócalo justo después). Si no lo haces,
        cualquiera puede tocar «¡Pillado!» y robas dos. Si sí gritaste, roba una quien te acusó.
      </p>
      <h3>Castigos y parejas</h3>
      <p>
        Si los +2 y +4 se acumulan, ante un castigo puedes sumar uno igual o mayor y que lo pague quien siga. En parejas, tu
        compañero se sienta enfrente y gana la pareja apenas uno se quede sin cartas.
      </p>
      <p className="suave">
        El equipo que crea la sala lleva las cuentas y quien lo maneje podría llegar a ver todas las cartas: juega con gente
        de confianza.
      </p>
    </details>
  );
}
