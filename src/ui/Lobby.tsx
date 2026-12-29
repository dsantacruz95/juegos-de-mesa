import { useRef, useState, type ReactNode } from 'react';
import { juegoDe, publicado } from '../catalogo';
import type { AnuncioSala } from '../sala/directorio/tipos';
import { nombreDe, type Ubicacion } from '../sala/ubicacion';
import { rutaDeSala, type IdJuego } from './enlace';
import estilos from './Lobby.module.css';
import { MenuCuenta } from './MenuCuenta';
import { SelectorUbicacion } from './SelectorUbicacion';
import { Titulo } from './Titulo';
import { useSalas } from './useSalas';

const OCULTAS = 'jdm:ocultas';
const leerOcultas = (): string[] => {
  try {
    return JSON.parse(sessionStorage.getItem(OCULTAS) ?? '[]');
  } catch {
    return [];
  }
};

interface Props {
  /** El juego de esta página. La lista trae las salas de todos. */
  juego: IdJuego;
  /** Encima del título: cómo volver, si el juego tiene de dónde. */
  antes?: ReactNode;
  ayuda: ReactNode;
  /** La sala propia que aún se puede retomar. */
  pendiente?: ReactNode;
  ubicacion: Ubicacion;
  alCambiarUbicacion: (ubicacion: Ubicacion) => void;
  alCrear: () => void;
  alEntrar: (codigo: string | null) => void;
}

export function Lobby({ juego, antes, ayuda, pendiente, ubicacion, alCambiarUbicacion, alCrear, alEntrar }: Props) {
  const lista = useRef<HTMLUListElement>(null);
  const tocando = useRef(false);
  const { salas, servicio } = useSalas(
    ubicacion,
    () => tocando.current || (lista.current?.contains(document.activeElement) ?? false),
  );
  const [soloMia, ponerSoloMia] = useState(false);
  const [ocultas, ponerOcultas] = useState(leerOcultas);

  // De un juego sin publicar, sus salas solo se ven desde su propia página.
  const visibles = salas.filter((s) => {
    const suyo = s.juego ?? 'zas';
    return !ocultas.includes(s.codigo) && (suyo === juego || publicado(suyo));
  });
  const propias = visibles.filter((s) => s.ubicacion === ubicacion);
  const sinPropias = soloMia && propias.length === 0 && visibles.length > 0;
  const mostradas = soloMia && !sinPropias ? propias : visibles;

  // La sala de otro juego se abre en su página.
  const entrar = (sala: AnuncioSala) => {
    const suyo = sala.juego ?? 'zas';
    if (suyo === juego) alEntrar(sala.codigo);
    else location.assign(rutaDeSala(suyo, sala.codigo));
  };

  const ocultar = (codigo: string) => {
    const nuevas = [...ocultas, codigo];
    try {
      sessionStorage.setItem(OCULTAS, JSON.stringify(nuevas));
    } catch {
      // Queda oculta hasta recargar.
    }
    ponerOcultas(nuevas);
  };

  return (
    <main className={estilos.pagina} data-juego={juego}>
      <div className={estilos.arriba}>
        {antes}
        <MenuCuenta />
      </div>
      <Titulo className={estilos.marca}>{juegoDe(juego).nombre}</Titulo>
      {pendiente}
      <div className={estilos.acciones}>
        <button type="button" className="principal" onClick={alCrear}>
          Crear sala
        </button>
        <button type="button" onClick={() => alEntrar(null)}>
          Entrar con código
        </button>
      </div>

      <section aria-labelledby="salas">
        <h2 id="salas">Salas abiertas</h2>
        <div className={estilos.filtros}>
          <SelectorUbicacion valor={ubicacion} alCambiar={alCambiarUbicacion} />
          <label>
            Mostrar
            <select value={soloMia ? 'mia' : 'todas'} onChange={(e) => ponerSoloMia(e.target.value === 'mia')}>
              <option value="todas">Todas</option>
              <option value="mia">Mi ubicación</option>
            </select>
          </label>
        </div>

        {servicio === 'caido' && (
          <p className="alerta" role="alert">
            No podemos cargar la lista de salas. Puedes probar a crear una o entrar con código; si tampoco funciona, el
            servicio está caído: vuelve en un rato.
          </p>
        )}
        {servicio === 'conectando' && <p role="status">Buscando salas…</p>}
        {servicio === 'activo' && (
          <p role="status" className="suave">
            {visibles.length === 1 ? '1 sala abierta' : `${visibles.length} salas abiertas`}
          </p>
        )}
        {servicio === 'activo' && visibles.length === 0 && (
          <p className="panel">Todavía no hay salas. Crea la primera e invita a tu gente.</p>
        )}
        {sinPropias && <p>No hay salas en {nombreDe(ubicacion)}. Estas son las de otros lugares.</p>}

        <ul
          ref={lista}
          className={estilos.lista}
          onPointerDown={() => (tocando.current = true)}
          onPointerUp={() => (tocando.current = false)}
          onPointerCancel={() => (tocando.current = false)}
          onPointerLeave={() => (tocando.current = false)}
        >
          {mostradas.map((sala) => {
            const { nombre, cupo } = juegoDe(sala.juego ?? 'zas');
            const llena = sala.jugadores >= cupo;
            const estado = llena ? 'Llena' : sala.enPausa ? 'En pausa' : sala.fase === 'esperando' ? 'Esperando' : 'Jugando';
            const aspecto = llena ? estilos.llena : sala.enPausa ? estilos.pausa : estilos[sala.fase];
            return (
              <li key={sala.codigo} data-juego={sala.juego} className={`${estilos.fila} ${aspecto}`}>
                <button type="button" className={estilos.sala} disabled={llena} onClick={() => entrar(sala)}>
                  <span className={estilos.nombre}>{sala.titulo}</span>
                  <span className={estilos.datos}>
                    <span className={estilos.juego}>{sala.expansion ? `${nombre} · Expansión` : nombre}</span>
                    <span>{nombreDe(sala.ubicacion)}</span>
                    <span>
                      {sala.jugadores}
                      {`/${cupo}`}
                    </span>
                    <span className={estilos.estado}>{estado}</span>
                    {sala.conClave && (
                      <span className={estilos.clave}>
                        <svg viewBox="0 0 16 16" aria-hidden="true">
                          <path d="M4 7V5a4 4 0 0 1 8 0v2h1v8H3V7zm2 0h4V5a2 2 0 0 0-4 0z" />
                        </svg>
                        Con clave
                      </span>
                    )}
                  </span>
                </button>
                <button
                  type="button"
                  className={estilos.ocultar}
                  aria-label={`Ocultar la sala ${sala.titulo}`}
                  onClick={() => ocultar(sala.codigo)}
                >
                  Ocultar
                </button>
              </li>
            );
          })}
        </ul>
      </section>
      {ayuda}
      <p className="suave">Las salas funcionan con Firebase, de Google.</p>
    </main>
  );
}
