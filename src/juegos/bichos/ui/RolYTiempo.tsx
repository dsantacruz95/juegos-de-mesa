// Lo que BICHOS pregunta al crear la sala, además de lo común.
import estilos from '../../../ui/Formulario.module.css';
import { SEGUNDOS_DE_TURNO, type OpcionesDeMazo, type Segundos } from '../motor';
import propios from './RolYTiempo.module.css';
import { nombreDeTiempo } from './textos';

export type Rol = 'juego' | 'tablero';

const ROLES: [Rol, string][] = [
  ['juego', 'Voy a jugar'],
  ['tablero', 'Esta pantalla es el tablero'],
];

const VERSIONES: [boolean, string, string][] = [
  [false, 'Básica', 'El juego de siempre.'],
  [
    true,
    'Expansión',
    '33 cartas más, con bichos mutantes, megamedicinas, Riñón robot y Burbuja para defenderte. Cada ataque espera 5 segundos.',
  ],
];

interface Props {
  /** Null mientras no se elija. */
  rol: Rol | null;
  alCambiarRol: (rol: Rol) => void;
  segundos: Segundos;
  alCambiarSegundos: (segundos: Segundos) => void;
  mazoCon: OpcionesDeMazo;
  alCambiarMazo: (mazoCon: OpcionesDeMazo) => void;
}

export function RolYTiempo({ rol, alCambiarRol, segundos, alCambiarSegundos, mazoCon, alCambiarMazo }: Props) {
  return (
    <>
      <fieldset className={propios.grupo}>
        <legend>¿Cómo usarás esta pantalla?</legend>
        {ROLES.map(([valor, nombre]) => (
          <label key={valor} className={estilos.casilla}>
            <input type="radio" name="rol" checked={rol === valor} onChange={() => alCambiarRol(valor)} />
            {nombre}
          </label>
        ))}
        {rol === 'tablero' && (
          <p className="suave">El tablero no juega. Déjalo encendido y a la vista. Si sale un momento, la sala espera 10 minutos; si se cierra, puedes retomarla en menos de 1 hora.</p>
        )}
      </fieldset>
      <fieldset className={`${propios.grupo} ${propios.tiempos}`}>
        <legend>Tiempo por turno</legend>
        {SEGUNDOS_DE_TURNO.map((valor) => (
          <label key={String(valor)} className={estilos.casilla}>
            <input type="radio" name="tiempo" checked={segundos === valor} onChange={() => alCambiarSegundos(valor)} />
            {nombreDeTiempo(valor)}
          </label>
        ))}
      </fieldset>
      <fieldset className={propios.grupo}>
        <legend>Versión</legend>
        {VERSIONES.map(([expansion, nombre, que]) => (
          <div key={nombre}>
            <label className={estilos.casilla}>
              <input
                type="radio"
                name="version"
                aria-describedby={`version-${nombre}`}
                checked={mazoCon.expansion === expansion}
                onChange={() => alCambiarMazo({ ...mazoCon, expansion })}
              />
              {nombre}
            </label>
            <p id={`version-${nombre}`} className="suave">
              {que}
            </p>
          </div>
        ))}
      </fieldset>
      <fieldset className={propios.grupo}>
        <legend>Carta especial</legend>
        <label className={estilos.casilla}>
          <input type="checkbox" checked={mazoCon.viti} onChange={(e) => alCambiarMazo({ ...mazoCon, viti: e.target.checked })} />
          Incluir a Viti
        </label>
        <p className="suave">
          Hay una sola en todo el mazo. Shhh, Viti duerme: se va un bicho de tu cuerpo y nadie puede atacar a nadie hasta tu próximo turno.
        </p>
      </fieldset>
    </>
  );
}
