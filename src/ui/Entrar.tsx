import { useState, type FormEvent, type ReactNode } from 'react';
import { validarNombre } from '../sala/nucleo/anfitrion';
import { leerAsiento, type Asiento } from '../sala/asiento';
import { normalizarCodigo } from '../sala/codigo';
import { apodoSugerido, useCuenta } from './cuenta';
import { Codigo, Entrada } from './Entrada';
import estilos from './Entrada.module.css';
import { Volver } from './Marco';

interface Props {
  /** El del enlace o el del lobby; sin él se pide. */
  codigo: string | null;
  alEntrar: (codigo: string, apodo: string) => void;
  /** Entrar sin asiento; sin esto no se ofrece mirar. */
  alMirar?: (codigo: string) => void;
  alVolver: () => void;
  /** Encima del formulario, como la tarjeta de la sala propia. */
  antes?: ReactNode;
}

export function Entrar({ codigo, alEntrar, alMirar, alVolver, antes }: Props) {
  const [escrito, ponerEscrito] = useState('');
  const cuenta = useCuenta();
  const [apodo, ponerApodo] = useState(() => apodoSugerido(cuenta));
  const [otra, ponerOtra] = useState(false);
  const [error, ponerError] = useState('');
  const final = codigo ?? normalizarCodigo(escrito);
  const leido: Asiento | null = final && !otra ? leerAsiento(final).guardado : null;
  // Quien solo miraba se guarda con el apodo vacío.
  const guardado = leido && (leido.apodo || alMirar) ? leido : null;

  const mirar = () => {
    if (!final) return ponerError('El código tiene 6 letras o números.');
    alMirar!(final);
  };

  const entrar = (evento: FormEvent) => {
    evento.preventDefault();
    if (!final) return ponerError('El código tiene 6 letras o números.');
    if (!validarNombre(apodo, 16)) return ponerError('Escribe un apodo de 1 a 16 caracteres.');
    alEntrar(final, apodo);
  };

  return (
    <Entrada
      titulo={codigo ? <>Entrar a la sala <Codigo>{codigo}</Codigo></> : 'Entrar con código'}
      animo={final ? 'feliz' : 'normal'}
      salto={!!final}
      volver={<Volver />}
    >
      {antes}
      <form className={estilos.formulario} onSubmit={entrar} noValidate>
        {!codigo && (
          <label>
            Código de la sala
            <span className={estilos.cajon}>
              <input
                className={estilos.casillas}
                value={escrito}
                onChange={(e) => ponerEscrito(e.target.value.toUpperCase())}
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
              />
            </span>
          </label>
        )}
        {guardado ? (
          <>
            <p>Ya estuviste en esta sala.</p>
            <button
              type="button"
              className="principal"
              onClick={() => (guardado.apodo ? alEntrar(final!, guardado.apodo) : mirar())}
            >
              {guardado.apodo ? `Volver como ${guardado.apodo}` : 'Volver a mirar'}
            </button>
            <button type="button" onClick={() => ponerOtra(true)}>
              Entrar como otra persona
            </button>
          </>
        ) : (
          <label>
            Tu apodo
            <input value={apodo} onChange={(e) => ponerApodo(e.target.value)} autoComplete="nickname" autoFocus={otra} />
          </label>
        )}
        {error && (
          <p className="alerta" role="alert">
            {error}
          </p>
        )}
        <div className={estilos.acciones}>
          {!guardado && (
            <button type="submit" className="principal">
              Entrar
            </button>
          )}
          {!guardado && alMirar && (
            <button type="button" onClick={() => mirar()}>
              Solo mirar
            </button>
          )}
          <button type="button" onClick={alVolver}>
            Volver al lobby
          </button>
        </div>
      </form>
      <p className="suave">Las salas funcionan con Firebase, de Google.</p>
    </Entrada>
  );
}
