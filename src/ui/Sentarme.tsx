// Quien mira ocupa un asiento libre sin salir de la sala.
import { useState, type ComponentType, type FormEvent, type ReactNode } from 'react';
import { validarNombre } from '../sala/nucleo/anfitrion';
import type { JugadorDeSala } from '../sala/nucleo/juego';
import { apodoSugerido, useCuenta } from './cuenta';
import estilos from './Sentarme.module.css';

interface Props {
  mesa: {
    estado: { entradaAbierta: boolean; jugadores: readonly JugadorDeSala[] };
    yo: string | null;
    esAnfitrion: boolean;
    sentarse(apodo: string): void;
  };
  cupo: number;
  /** Con una partida en curso se avisa de que jugará la siguiente. */
  enCurso?: boolean;
  /** El diálogo de cada juego. */
  Dialogo: ComponentType<{ titulo: string; alCerrar: () => void; children: ReactNode }>;
}

export function Sentarme({ mesa, cupo, enCurso, Dialogo }: Props) {
  const { estado, yo, esAnfitrion } = mesa;
  const [abierto, abrir] = useState(false);
  const cuenta = useCuenta();
  const [apodo, ponerApodo] = useState(() => apodoSugerido(cuenta));
  const [error, ponerError] = useState('');
  if (yo !== null || esAnfitrion || !estado.entradaAbierta || estado.jugadores.length >= cupo) return null;

  const sentarse = (evento: FormEvent) => {
    evento.preventDefault();
    if (!validarNombre(apodo, 16)) return ponerError('Escribe un apodo de 1 a 16 caracteres.');
    abrir(false);
    mesa.sentarse(apodo);
  };

  return (
    <>
      <button type="button" className="principal" onClick={() => abrir(true)}>
        Sentarme
      </button>
      {abierto && (
        <Dialogo titulo="Sentarme" alCerrar={() => abrir(false)}>
          <form className={estilos.formulario} onSubmit={sentarse} noValidate>
            {enCurso && <p>Hay una partida en curso: jugarás desde la próxima.</p>}
            <label>
              Tu apodo
              <input value={apodo} onChange={(e) => ponerApodo(e.target.value)} autoComplete="nickname" />
            </label>
            {error && (
              <p className="alerta" role="alert">
                {error}
              </p>
            )}
            <button type="submit" className="principal">
              Ocupar un asiento
            </button>
          </form>
        </Dialogo>
      )}
    </>
  );
}
