import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { largo } from '../texto';
import { apodoSugerido, useCuenta } from './cuenta';
import { validarNombre } from '../sala/nucleo/anfitrion';
import type { FalloConexion } from '../sala/transporte/tipos';
import type { Ubicacion } from '../sala/ubicacion';
import estilos from './Formulario.module.css';
import { SelectorUbicacion } from './SelectorUbicacion';
import { FALLOS } from './textos';
import { Titulo } from './Titulo';

/** Lo común a las salas de cualquier juego; cada uno suma lo suyo en `crear`. */
export interface DatosDeCrear {
  /** Null: esta pantalla dirige la sala sin asiento. */
  apodo: string | null;
  titulo: string;
  ubicacion: Ubicacion;
  clave?: string;
  enLobby: boolean;
}

interface Props<A> {
  ubicacion: Ubicacion;
  alCambiarUbicacion: (ubicacion: Ubicacion) => void;
  /** Rechaza con un `FalloConexion`. */
  crear: (datos: DatosDeCrear) => Promise<A>;
  /** Por defecto sí. */
  pideApodo?: boolean;
  /** Campos propios del juego. */
  children?: ReactNode;
  /** Qué falta en esos campos; vacío si nada. */
  validar?: () => string;
  alCrear: (anfitrion: A) => void;
  alVolver: () => void;
}

export function Crear<A extends { cerrar(): void }>({
  ubicacion,
  alCambiarUbicacion,
  crear,
  pideApodo = true,
  children,
  validar,
  alCrear,
  alVolver,
}: Props<A>) {
  const [titulo, ponerTitulo] = useState('');
  const cuenta = useCuenta();
  const [apodo, ponerApodo] = useState(() => apodoSugerido(cuenta));
  const [clave, ponerClave] = useState('');
  const [enLobby, ponerEnLobby] = useState(true);
  const [error, ponerError] = useState('');
  const [creando, ponerCreando] = useState(false);
  const montado = useRef(true);
  useEffect(() => {
    montado.current = true;
    return () => void (montado.current = false);
  }, []);

  const enviar = async (evento: FormEvent) => {
    evento.preventDefault();
    if (creando) return;
    if (!validarNombre(titulo, 30)) return ponerError('Ponle a la sala un título de 1 a 30 caracteres.');
    // Va primero: de lo que elijan ahí puede depender que se pida apodo.
    const falta = validar?.();
    if (falta) return ponerError(falta);
    if (pideApodo && !validarNombre(apodo, 16)) return ponerError('Escribe un apodo de 1 a 16 caracteres.');
    if (clave && (largo(clave) < 4 || clave.length > 32)) return ponerError('La clave lleva de 4 a 32 caracteres.');
    ponerError('');
    ponerCreando(true);
    try {
      const anfitrion = await crear({
        apodo: pideApodo ? apodo : null,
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
      <form className={`panel ${estilos.formulario}`} onSubmit={enviar} onChange={() => ponerError('')} noValidate>
        <label>
          Título de la sala
          <input value={titulo} onChange={(e) => ponerTitulo(e.target.value)} required autoComplete="off" />
        </label>
        {children}
        {pideApodo && (
          <label>
            Tu apodo
            <input value={apodo} onChange={(e) => ponerApodo(e.target.value)} required autoComplete="nickname" />
          </label>
        )}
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
