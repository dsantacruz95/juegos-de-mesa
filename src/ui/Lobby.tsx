import { useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { juegoDe, publicado } from '../catalogo';
import type { AnuncioSala } from '../sala/directorio/tipos';
import { nombreDe, type Ubicacion } from '../sala/ubicacion';
import { rutaDeSala, type IdJuego } from './enlace';
import { Ola } from './Cargando';
import { useMarca } from './identidad';
import estilos from './Lobby.module.css';
import { Figura, Marco, Volver } from './Marco';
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
  const { lema } = useMarca();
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
    <Marco volver={antes ?? <Volver />} derecha={<MenuCuenta />} className={estilos.pagina}>
      <div className={estilos.portal}>
        <Figura animo={servicio === 'caido' ? 'triste' : 'normal'} salto={visibles.length} className={estilos.figura} />
        <div>
          <Titulo className={estilos.marca}>{juegoDe(juego).nombre}</Titulo>
          <p className={estilos.lema}>{lema}</p>
        </div>
      </div>
      {pendiente}
      <div className={estilos.acciones}>
        <button type="button" className="principal" onClick={alCrear}>
          <svg viewBox="0 0 100 100" aria-hidden="true">
            <circle cx="50" cy="50" r="27" fill="currentColor" />
            <path d="M50 38v24M38 50h24" stroke="var(--tono)" strokeWidth="8" strokeLinecap="round" />
            <path d="M50 4v8M50 88v8M4 50h8M88 50h8M17 17l6 6M77 77l6 6M17 83l6-6M77 23l6-6" stroke="currentColor" strokeWidth="9" strokeLinecap="round" />
          </svg>
          <span>
            Crear sala<small aria-hidden="true">Tú pones la mesa</small>
          </span>
        </button>
        <button type="button" onClick={() => alEntrar(null)}>
          <svg viewBox="0 0 100 100" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="7" strokeLinejoin="round" strokeLinecap="round">
            <path d="M8 26h84v16a8 8 0 0 0 0 16v16H8V58a8 8 0 0 0 0-16Z" fill="color-mix(in srgb, currentColor 18%, transparent)" />
            <path d="M30 50h.1M50 50h.1M70 50h.1" strokeWidth="12" />
          </svg>
          <span>
            Entrar con código<small aria-hidden="true">Te lo dictan y ya</small>
          </span>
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
        {servicio === 'conectando' && (
          <div className={estilos.buscando}>
            <Ola />
            <p role="status">Buscando salas…</p>
          </div>
        )}
        {servicio === 'activo' && (
          <p role="status" className="suave">
            {visibles.length === 1 ? '1 sala abierta' : `${visibles.length} salas abiertas`}
          </p>
        )}
        {servicio === 'activo' && visibles.length === 0 && (
          <div className={estilos.vacio}>
            <span className={estilos.sillas} aria-hidden="true">
              {[0, 1, 2, 3].map((i) => (
                <i key={i} />
              ))}
            </span>
            <p>Todavía no hay salas. Crea la primera e invita a tu gente.</p>
          </div>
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
            const { nombre, cupo, tono, emblema } = juegoDe(sala.juego ?? 'zas');
            const llena = sala.jugadores >= cupo;
            const estado = llena ? 'Llena' : sala.enPausa ? 'En pausa' : sala.fase === 'esperando' ? 'Esperando' : 'Jugando';
            const aspecto = llena ? estilos.llena : sala.enPausa ? estilos.pausa : estilos[sala.fase];
            return (
              <li key={sala.codigo} className={`${estilos.fila} ${aspecto}`} style={{ '--tono': tono } as CSSProperties}>
                <button type="button" className={estilos.sala} disabled={llena} onClick={() => entrar(sala)}>
                  <svg className={estilos.emblema} viewBox="-14 -14 92 92" aria-hidden="true">
                    <path d={emblema} />
                  </svg>
                  <span className={estilos.nombre}>{sala.titulo}</span>
                  <span className={estilos.datos}>
                    <span className={estilos.juego}>{sala.expansion ? `${nombre} · Expansión` : nombre}</span>
                    <span>{nombreDe(sala.ubicacion)}</span>
                    <span className={estilos.gente}>
                      <svg viewBox="0 0 16 16" aria-hidden="true">
                        <path d="M8 8a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7Zm-7 7c.5-4 3-6 7-6s6.500 2 7 6Z" />
                      </svg>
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
    </Marco>
  );
}
