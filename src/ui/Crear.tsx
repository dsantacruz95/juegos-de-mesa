import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { limpiarTexto, largo } from '../texto';
import { Frases, Ola } from './Cargando';
import estilos from './Crear.module.css';
import { apodoSugerido, useCuenta } from './cuenta';
import { validarNombre } from '../sala/nucleo/anfitrion';
import type { FalloConexion } from '../sala/transporte/tipos';
import { nombreDe, type Ubicacion } from '../sala/ubicacion';
import { Foto } from './Foto';
import { useMarca } from './identidad';
import { Marco, Volver } from './Marco';
import { Interruptor } from './Opciones';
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
  /** Lo elegido en esos campos, en pocas palabras, para el resumen de la sala. */
  resumen?: readonly string[];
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
  resumen = [],
  validar,
  alCrear,
  alVolver,
}: Props<A>) {
  const { salas, cupo = 0 } = useMarca();
  const [propuesto, proponer] = useState(() => Math.floor(Math.random() * salas.length));
  // Ya viene con nombre: con lo de siempre, la sala se abre sin escribir nada.
  const [titulo, ponerTitulo] = useState(salas[propuesto]!);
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

  const otroNombre = () => {
    const siguiente = (propuesto + 1) % salas.length;
    proponer(siguiente);
    ponerTitulo(salas[siguiente]!);
    ponerError('');
  };
  const yo = pideApodo ? apodo.trim() || cuenta?.nombre || '?' : null;
  // En el resumen, los asientos que caben en una fila.
  const libres = Math.min(cupo, 8) - (yo === null ? 0 : 1);
  const datos = [...resumen, nombreDe(ubicacion), clave ? 'Con clave' : 'Sin clave', enLobby ? 'En el lobby' : 'Solo con código'];

  return (
    <Marco volver={<Volver />} className={estilos.pagina}>
      <Titulo>Crear sala</Titulo>
      <form className={estilos.formulario} onSubmit={enviar} onChange={() => ponerError('')} noValidate>
        <div className={estilos.campos}>
          <div className={estilos.nombre}>
            <label>
              Título de la sala
              <input value={titulo} onChange={(e) => ponerTitulo(e.target.value)} required autoComplete="off" />
            </label>
            <button type="button" className={estilos.dado} aria-label="Otro título" onClick={otroNombre}>
              <svg key={propuesto} viewBox="0 0 100 100" aria-hidden="true">
                <rect x="14" y="14" width="72" height="72" rx="18" fill="#f4f2ff" />
                <path d="M34 34v.1M66 34v.1M50 50v.1M34 66v.1M66 66v.1" stroke="#12102a" strokeWidth="15" strokeLinecap="round" />
              </svg>
            </button>
          </div>
          {children}
          {pideApodo && (
            <label className={estilos.apodo}>
              Tu apodo
              <Foto foto={cuenta?.foto} nombre={apodo || '?'} className="foto" />
              <input value={apodo} onChange={(e) => ponerApodo(e.target.value)} required autoComplete="nickname" />
            </label>
          )}
          <fieldset className={estilos.quienes}>
            <legend>¿Quién puede entrar?</legend>
            <Interruptor
              texto="Mostrar en el lobby"
              puesto={enLobby}
              alCambiar={ponerEnLobby}
              dibujo={
                <svg viewBox="0 0 100 100" fill="none" stroke="currentColor" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M6 50q44-58 88 0q-44 58-88 0Z" />
                  {enLobby ? <circle cx="50" cy="50" r="14" fill="currentColor" /> : <path d="M20 86 80 14" />}
                </svg>
              }
            />
            <label className={estilos.clave} data-puesta={clave !== '' || undefined}>
              Clave (opcional)
              <svg viewBox="0 0 100 100" aria-hidden="true">
                <path className={estilos.arco} d="M29 48V32a21 21 0 0 1 42 0v16" fill="none" stroke="currentColor" strokeWidth="10" strokeLinecap="round" />
                <rect x="15" y="44" width="70" height="48" rx="13" fill="currentColor" />
              </svg>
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
            <SelectorUbicacion valor={ubicacion} alCambiar={alCambiarUbicacion} />
          </fieldset>
          <p className="suave">Las salas funcionan con Firebase, de Google.</p>
        </div>

        <div className={estilos.boleto} data-pie="">
          <div className={estilos.vista} aria-hidden="true">
            <Emblema />
            <strong>{limpiarTexto(titulo) || 'Tu sala'}</strong>
            <span className={estilos.asientos}>
              {yo !== null && <Foto key="yo" foto={cuenta?.foto} nombre={yo} className="foto" />}
              {Array.from({ length: Math.max(0, libres) }, (_, i) => (
                <i key={i} />
              ))}
              {cupo > 8 && <b>+{cupo - 8}</b>}
            </span>
            {creando ? (
              <span className={estilos.creando}>
                <Ola />
                <Frases momento="creando" />
              </span>
            ) : (
              <span className={estilos.datos}>
                {datos.map((dato) => (
                  <span key={dato}>{dato}</span>
                ))}
              </span>
            )}
          </div>
          {error && (
            <p className="alerta" role="alert">
              {error}
            </p>
          )}
          <div className={estilos.acciones}>
            <button type="submit" className="principal" disabled={creando}>
              {creando ? 'Creando…' : 'Crear sala'}
            </button>
            <button type="button" onClick={alVolver}>
              Volver
            </button>
          </div>
        </div>
      </form>
    </Marco>
  );
}

function Emblema() {
  return (
    <svg className={estilos.emblema} viewBox="-14 -14 92 92">
      <path d={useMarca().emblema} />
    </svg>
  );
}
