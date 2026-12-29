import { useEffect, useRef, useState, type FormEvent } from 'react';
import { limpiarTexto } from '../../../texto';
import { useMarca } from '../../../ui/identidad';
import { Figura, Marco, Volver } from '../../../ui/Marco';
import { Interruptor } from '../../../ui/Opciones';
import { cargarEscena } from '../escena/Escenario';
import { CATEGORIAS, IDS, type IdCategoria } from '../motor/categorias';
import { conNombres, DEBATES, errorDeNombre, MIN_JUGADORES, topeImpostores, type Ajustes } from '../motor/motor';
import { Antifaz } from '../escena/Naipe2D';
import estilos from './Preparacion.module.css';

interface Props {
  ajustes: Ajustes;
  alCambiar: (ajustes: Ajustes) => void;
  alRepartir: (ajustes: Ajustes) => void;
}

export function Preparacion({ ajustes, alCambiar, alRepartir }: Props) {
  const { nombres, impostores, categorias } = ajustes;
  const [texto, ponerTexto] = useState('');
  /** Puesto del nombre que se corrige, o -1. */
  const [editando, ponerEditando] = useState(-1);
  const [error, ponerError] = useState<string | null>(null);
  const [anuncio, ponerAnuncio] = useState('');
  const campo = useRef<HTMLInputElement>(null);

  // La escena se descarga en segundo plano: así la partida funciona aunque después se corte internet.
  useEffect(() => void cargarEscena().catch(() => {}), []);

  const lista = (nuevos: string[]) => alCambiar(conNombres(ajustes, nuevos));
  const olvidarCampo = () => {
    ponerTexto('');
    ponerEditando(-1);
    ponerError(null);
  };

  /** Mete lo escrito en la lista. Devuelve la lista resultante, o null si no vale. */
  const agregar = (): string[] | null => {
    const nombre = limpiarTexto(texto);
    const falla = errorDeNombre(nombre, nombres, editando);
    if (falla) {
      ponerError(falla);
      return null;
    }
    const nuevos = editando < 0 ? [...nombres, nombre] : nombres.map((n, i) => (i === editando ? nombre : n));
    ponerAnuncio(editando < 0 ? `Agregaste a ${nombre}, van ${nuevos.length}.` : `Cambiado a ${nombre}.`);
    lista(nuevos);
    olvidarCampo();
    return nuevos;
  };

  const enviar = (e: FormEvent) => {
    e.preventDefault();
    agregar();
    // El foco no sale del campo: así el teclado no se cierra.
    campo.current?.focus();
  };

  const repartir = () => {
    const final = limpiarTexto(texto) ? agregar() : nombres;
    if (!final) return campo.current?.focus();
    const faltan = MIN_JUGADORES - final.length;
    if (faltan > 0) {
      ponerError(faltan === 1 ? 'Falta 1 jugador.' : `Faltan ${faltan} jugadores.`);
      return campo.current?.focus();
    }
    alRepartir(conNombres(ajustes, final));
  };

  const mover = (desde: number, a: number) => {
    const nuevos = [...nombres];
    [nuevos[desde], nuevos[a]] = [nuevos[a]!, nuevos[desde]!];
    olvidarCampo();
    lista(nuevos);
  };

  const marcar = (id: IdCategoria, si: boolean) => {
    const nuevas = IDS.filter((c) => (c === id ? si : categorias.includes(c)));
    // La última marcada no se puede quitar.
    if (nuevas.length) alCambiar({ ...ajustes, categorias: nuevas });
  };

  const tope = topeImpostores(nombres.length);

  return (
    <Marco volver={<Volver />} derecha={<></>} className={estilos.preparacion}>
      <div className={estilos.saludo}>
        <Figura salto={nombres.length} animo={nombres.length >= MIN_JUGADORES ? 'feliz' : 'normal'} className={estilos.figura} />
        <div>
          <h1>El Impostor</h1>
          <p>{useMarca().lema}</p>
        </div>
      </div>
      <div className={estilos.arriba}>
        <form className={estilos.alta} onSubmit={enviar}>
          <input
            ref={campo}
            value={texto}
            onChange={(e) => {
              ponerTexto(e.target.value);
              ponerError(null);
            }}
            placeholder={editando < 0 ? `Nombre del jugador ${nombres.length + 1}` : 'Corrige el nombre'}
            aria-label={editando < 0 ? `Nombre del jugador ${nombres.length + 1}` : `Corregir a ${nombres[editando]}`}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? 'error-nombre' : undefined}
            enterKeyHint="next"
            autoCapitalize="words"
            autoComplete="off"
          />
          <button type="submit">{editando < 0 ? 'Agregar' : 'Guardar'}</button>
        </form>
        {error && (
          <p id="error-nombre" role="alert" className={estilos.error}>
            {error}
          </p>
        )}
        <p role="status" className="oculto">
          {anuncio}
        </p>
      </div>

      <h2>Jugadores ({nombres.length})</h2>
      {nombres.length === 0 && <p className="suave">De 3 a 20, en el orden en que se pasarán el celular.</p>}
      <ol className={estilos.jugadores}>
        {nombres.map((nombre, i) => (
          <li key={nombre} data-editando={i === editando || undefined}>
            <span aria-hidden="true" className={estilos.numero}>
              {i + 1}
            </span>
            <button
              type="button"
              className={estilos.nombre}
              aria-label={`Corregir a ${nombre}`}
              onClick={() => {
                ponerEditando(i);
                ponerTexto(nombre);
                ponerError(null);
                campo.current?.focus();
              }}
            >
              {nombre}
            </button>
            <button type="button" aria-label={`Subir a ${nombre}`} disabled={i === 0} onClick={() => mover(i, i - 1)}>
              ▲
            </button>
            <button type="button" aria-label={`Bajar a ${nombre}`} disabled={i === nombres.length - 1} onClick={() => mover(i, i + 1)}>
              ▼
            </button>
            <button
              type="button"
              aria-label={`Quitar a ${nombre}`}
              onClick={() => {
                olvidarCampo();
                lista(nombres.filter((_, j) => j !== i));
              }}
            >
              ✕
            </button>
          </li>
        ))}
      </ol>
      {nombres.length > 0 && (
        <button
          type="button"
          onClick={() => {
            olvidarCampo();
            lista([]);
          }}
        >
          Borrar nombres
        </button>
      )}

      <fieldset className={estilos.opciones}>
        <legend>Impostores</legend>
        {[1, 2, 3].map((n) => (
          <button key={n} type="button" aria-pressed={impostores === n} disabled={n > tope} onClick={() => alCambiar({ ...ajustes, impostores: n })}>
            <span className={estilos.antifaces} aria-hidden="true">
              {Array.from({ length: n }, (_, i) => (
                <Antifaz key={i} />
              ))}
            </span>
            {n}
          </button>
        ))}
      </fieldset>
      <fieldset className={estilos.opciones}>
        <legend>Reloj para debatir</legend>
        {DEBATES.map((debate) => (
          <button key={debate} type="button" aria-pressed={ajustes.debate === debate} onClick={() => alCambiar({ ...ajustes, debate })}>
            {debate ? `${debate} min` : 'Sin reloj'}
          </button>
        ))}
      </fieldset>

      <details className={estilos.categorias}>
        <summary>Categorías: {categorias.length === IDS.length ? `todas (${IDS.length})` : `${categorias.length} de ${IDS.length}`}</summary>
        <button type="button" onClick={() => alCambiar({ ...ajustes, categorias: [...IDS] })}>
          Todas
        </button>
        <div>
          {IDS.map((id) => (
            <label key={id}>
              <input type="checkbox" checked={categorias.includes(id)} onChange={(e) => marcar(id, e.target.checked)} />
              {CATEGORIAS[id]}
            </label>
          ))}
        </div>
      </details>

      <div className={estilos.interruptores}>
        <Interruptor
          texto="El impostor ve la categoría"
          puesto={ajustes.pista}
          alCambiar={(pista) => alCambiar({ ...ajustes, pista })}
          dibujo={
            <svg viewBox="0 0 100 100" fill="none" stroke="currentColor" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 46V12h34l44 44-34 34Z" />
              <circle cx="33" cy="33" r="5" fill="currentColor" />
            </svg>
          }
        />
        <Interruptor
          texto="Ver sin mantener presionado"
          puesto={ajustes.sinMantener}
          alCambiar={(sinMantener) => alCambiar({ ...ajustes, sinMantener })}
          dibujo={
            <svg viewBox="0 0 100 100" fill="none" stroke="currentColor" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M36 62V22a9 9 0 0 1 18 0v28l22 5q10 3 9 13l-3 22H42L22 66q-3-8 5-9Z" />
              <path d="M18 24a27 27 0 0 1 54 0" />
            </svg>
          }
        />
      </div>
      {ajustes.sinMantener && <p className="suave">Con lector de pantalla, usa audífonos.</p>}

      <div className={estilos.abajo} data-pie="">
        <button type="button" className="principal" onClick={repartir}>
          {nombres.length >= MIN_JUGADORES ? `Repartir ${nombres.length} cartas` : 'Repartir'}
        </button>
      </div>
    </Marco>
  );
}
