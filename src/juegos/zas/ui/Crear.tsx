import { useEffect, useRef, useState, type FormEvent } from 'react';
import { largo } from '../../../texto';
import { crearAnfitrion, validarNombre, type Anfitrion } from '../../../sala/anfitrion';
import type { FalloConexion } from '../../../sala/transporte/tipos';
import type { Ubicacion } from '../../../sala/ubicacion';
import { CATEGORIAS } from '../categorias';
import estilos from './Formulario.module.css';
import { SelectorUbicacion } from './SelectorUbicacion';
import { transporte } from './servicios';
import { FALLOS } from './textos';
import { Titulo } from './Titulo';

interface Props {
  ubicacion: Ubicacion;
  alCambiarUbicacion: (ubicacion: Ubicacion) => void;
  alCrear: (anfitrion: Anfitrion) => void;
  alVolver: () => void;
}

export function Crear({ ubicacion, alCambiarUbicacion, alCrear, alVolver }: Props) {
  const [titulo, ponerTitulo] = useState('');
  const [apodo, ponerApodo] = useState('');
  const [clave, ponerClave] = useState('');
  const [enLobby, ponerEnLobby] = useState(true);
  const [error, ponerError] = useState('');
  const [creando, ponerCreando] = useState(false);
  const montado = useRef(true);
  useEffect(() => {
    montado.current = true;
    return () => void (montado.current = false);
  }, []);

  const crear = async (evento: FormEvent) => {
    evento.preventDefault();
    if (creando) return;
    if (!validarNombre(titulo, 30)) return ponerError('Ponle a la sala un título de 1 a 30 caracteres.');
    if (!validarNombre(apodo, 16)) return ponerError('Escribe un apodo de 1 a 16 caracteres.');
    if (clave && (largo(clave) < 4 || clave.length > 32)) return ponerError('La clave lleva de 4 a 32 caracteres.');
    ponerError('');
    ponerCreando(true);
    try {
      const anfitrion = await crearAnfitrion({
        transport: transporte,
        categorias: CATEGORIAS,
        apodo,
        titulo,
        ubicacion,
        clave: clave || undefined,
        enLobby,
      });
      // Si la persona ya se fue de esta pantalla, la sala no debe quedar viva.
      if (montado.current) alCrear(anfitrion);
      else anfitrion.cerrar();
    } catch (fallo) {
      ponerCreando(false);
      ponerError(FALLOS[fallo as FalloConexion] ?? FALLOS.senalizacion_caida);
    }
  };

  return (
    <main className={estilos.pagina}>
      <Titulo>Crear sala</Titulo>
      <form className={`panel ${estilos.formulario}`} onSubmit={crear} noValidate>
        <label>
          Título de la sala
          <input value={titulo} onChange={(e) => ponerTitulo(e.target.value)} required autoComplete="off" />
        </label>
        <label>
          Tu apodo
          <input value={apodo} onChange={(e) => ponerApodo(e.target.value)} required autoComplete="nickname" />
        </label>
        <SelectorUbicacion valor={ubicacion} alCambiar={alCambiarUbicacion} />
        <label>
          Clave (opcional)
          <input
            type="password"
            value={clave}
            onChange={(e) => ponerClave(e.target.value)}
            autoComplete="off"
            aria-describedby="aviso-clave"
          />
        </label>
        <p id="aviso-clave" className="suave">
          De 4 a 32 caracteres. No uses una contraseña de otra cuenta.
        </p>
        <label className={estilos.casilla}>
          <input type="checkbox" checked={enLobby} onChange={(e) => ponerEnLobby(e.target.checked)} />
          Mostrar en el lobby
        </label>
        {error && (
          <p className="alerta" role="alert">
            {error}
          </p>
        )}
        <div className="fila">
          <button type="submit" className="principal" disabled={creando}>
            {creando ? 'Creando…' : 'Crear sala'}
          </button>
          <button type="button" onClick={alVolver}>
            Volver
          </button>
        </div>
      </form>
      <p className="suave">Las salas funcionan con Firebase, de Google.</p>
    </main>
  );
}
