import { useState, type FormEvent } from 'react';
import { validarNombre } from '../../../sala/anfitrion';
import { leerAsiento, type Asiento } from '../../../sala/asiento';
import { normalizarCodigo } from '../../../sala/codigo';
import estilos from './Formulario.module.css';
import { Titulo } from './Titulo';

interface Props {
  /** El del enlace o el del lobby; sin él se pide. */
  codigo: string | null;
  alEntrar: (codigo: string, apodo: string, secreto?: string) => void;
  alVolver: () => void;
}

export function Entrar({ codigo, alEntrar, alVolver }: Props) {
  const [escrito, ponerEscrito] = useState('');
  const [apodo, ponerApodo] = useState('');
  const [otra, ponerOtra] = useState(false);
  const [error, ponerError] = useState('');
  const final = codigo ?? normalizarCodigo(escrito);
  const guardado: Asiento | null = final && !otra ? leerAsiento(final).guardado : null;

  const entrar = (evento: FormEvent) => {
    evento.preventDefault();
    if (!final) return ponerError('El código tiene 6 letras o números.');
    if (!validarNombre(apodo, 16)) return ponerError('Escribe un apodo de 1 a 16 caracteres.');
    alEntrar(final, apodo);
  };

  return (
    <main className={estilos.pagina}>
      <Titulo>{codigo ? `Entrar a la sala ${codigo}` : 'Entrar con código'}</Titulo>
      <form className={`panel ${estilos.formulario}`} onSubmit={entrar} noValidate>
        {!codigo && (
          <label>
            Código de la sala
            <input
              value={escrito}
              onChange={(e) => ponerEscrito(e.target.value.toUpperCase())}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
            />
          </label>
        )}
        {guardado ? (
          <>
            <p>Ya estuviste en esta sala.</p>
            <button type="button" className="principal" onClick={() => alEntrar(final!, guardado.apodo, guardado.secreto)}>
              Volver como {guardado.apodo}
            </button>
            <button type="button" onClick={() => ponerOtra(true)}>
              Entrar como otra persona
            </button>
          </>
        ) : (
          <label>
            Tu apodo
            <input value={apodo} onChange={(e) => ponerApodo(e.target.value)} autoComplete="nickname" />
          </label>
        )}
        {error && (
          <p className="alerta" role="alert">
            {error}
          </p>
        )}
        <div className="fila">
          {!guardado && (
            <button type="submit" className="principal">
              Entrar
            </button>
          )}
          <button type="button" onClick={alVolver}>
            Volver al lobby
          </button>
        </div>
      </form>
      <p className="suave">Las salas funcionan con Firebase, de Google.</p>
    </main>
  );
}
