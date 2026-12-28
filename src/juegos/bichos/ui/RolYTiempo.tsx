// Lo que BICHOS pregunta al crear la sala, además de lo común.
import estilos from '../../../ui/Formulario.module.css';
import { SEGUNDOS_DE_TURNO, type Segundos } from '../motor';
import propios from './RolYTiempo.module.css';
import { nombreDeTiempo } from './textos';

export type Rol = 'juego' | 'tablero';

const ROLES: [Rol, string][] = [
  ['juego', 'Voy a jugar'],
  ['tablero', 'Esta pantalla es el tablero'],
];

interface Props {
  /** Null mientras no se elija. */
  rol: Rol | null;
  alCambiarRol: (rol: Rol) => void;
  segundos: Segundos;
  alCambiarSegundos: (segundos: Segundos) => void;
}

export function RolYTiempo({ rol, alCambiarRol, segundos, alCambiarSegundos }: Props) {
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
    </>
  );
}
