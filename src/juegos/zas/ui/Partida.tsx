import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Escenario } from '../escena/Escenario';
import { Ayuda } from './Ayuda';
import { Confirmar } from '../../../ui/Confirmar';
import { Final } from './Final';
import { useDespierto, useLatido, useVistaCompacta } from '../../../ui/ganchos';
import { Letras } from './Letras';
import { Marcador } from './Marcador';
import type { Mesa } from './mesa';
import estilos from './Partida.module.css';
import { restante } from './reloj';
import { Situacion } from './Situacion';
import { apodoDe, NEGADOS } from './textos';
import { useNarracion } from './useNarracion';

/** El segundo clic de un doble clic en «Enviar» llega cuando la palabra ya salió. */
const REPETIDO_MS = 600;

export function Partida({ mesa, alertas }: { mesa: Mesa; alertas: ReactNode }) {
  const { estado, yo } = mesa;
  const p = estado.partida!;
  const terminada = p.fase === 'finPartida';
  useDespierto(!terminada);
  if (terminada) return <Final mesa={mesa} alertas={alertas} />;
  return <EnJuego mesa={mesa} alertas={alertas} key={yo} />;
}

function EnJuego({ mesa, alertas }: { mesa: Mesa; alertas: ReactNode }) {
  const { estado, yo, esAnfitrion } = mesa;
  const p = estado.partida!;
  useLatido(100);
  const compacta = useVistaCompacta();
  const { ultimo, error, voz, ponerError } = useNarracion(mesa);
  const [borrador, ponerBorrador] = useState('');
  const campo = useRef<HTMLInputElement>(null);
  const titulo = useRef<HTMLHeadingElement>(null);
  const enviado = useRef('');
  const ultimoEnvio = useRef({ palabra: '', hecho: -REPETIDO_MS });

  const turno = p.turno;
  const miTurno = turno?.jugadorId === yo && !p.votacion && p.pausaDesde === null;
  // En pausa, la cuenta va en la franja, en minutos.
  const quedan = p.pausaDesde !== null ? null : restante(p, mesa.tiempo());
  const apurado = quedan !== null && quedan <= 3 && p.fase === 'turno' && !p.votacion;

  useEffect(() => titulo.current?.focus(), []);

  // En mi turno el campo queda listo, sin robar el foco a otro control.
  useEffect(() => {
    const foco = document.activeElement;
    if (miTurno && (foco === document.body || foco === titulo.current)) campo.current?.focus();
  }, [miTurno, turno?.id]);

  // La palabra se borra solo cuando entra en la partida; si se rechaza, se conserva.
  const propia = p.jugadas.findLast((j) => j.autorId === yo)?.id;
  useEffect(() => {
    // Se copia antes: la actualización corre después de vaciar la referencia.
    const texto = enviado.current;
    ponerBorrador((actual) => (actual === texto ? '' : actual));
    enviado.current = '';
  }, [propia]);

  const enviar = (evento: FormEvent) => {
    evento.preventDefault();
    const { palabra, hecho } = ultimoEnvio.current;
    if (performance.now() - hecho < REPETIDO_MS && (borrador === palabra || !borrador)) return;
    if (!miTurno) return ponerError(p.votacion || p.pausaDesde !== null ? NEGADOS.en_pausa : NEGADOS.no_es_tu_turno);
    if (!borrador.trim()) return ponerError(NEGADOS.vacia);
    ponerError('');
    enviado.current = borrador;
    ultimoEnvio.current = { palabra: borrador, hecho: performance.now() };
    mesa.jugar(turno.id, borrador);
  };

  const mira = !p.orden.includes(yo)
    ? 'Miras esta ronda: juegas desde la siguiente.'
    : !p.vivos.includes(yo)
      ? 'Quedaste fuera de esta ronda. Aún puedes impugnar y votar.'
      : '';

  return (
    <main className={`${estilos.partida} ${compacta ? estilos.compacta : ''}`}>
      <div className={estilos.juego}>
        {alertas}
        <header className={estilos.cabecera}>
          <div>
            <p className={estilos.ronda}>
              Ronda {p.ronda} · Sala {estado.codigo}
            </p>
            <h1 ref={titulo} tabIndex={-1} className={estilos.categoria}>
              <span className="oculto">Categoría: </span>
              {p.categoria}
            </h1>
          </div>
          <div className={`${estilos.tiempo} ${apurado ? estilos.apurado : ''}`} role="timer" aria-label="Segundos">
            {quedan ?? '–'}
          </div>
        </header>

        <Situacion mesa={mesa} partida={p} />

        <div className={estilos.escenario}>
          <Escenario partida={p} sucesos={estado.sucesos} apurado={apurado} />
        </div>

        <Letras letras={p.letras} />

        <form className={estilos.enviar} onSubmit={enviar}>
          <label className="oculto" htmlFor="palabra">
            Tu palabra
          </label>
          <input
            id="palabra"
            ref={campo}
            value={borrador}
            onChange={(e) => ponerBorrador(e.target.value)}
            placeholder={miTurno ? 'Escribe tu palabra' : 'Prepara tu palabra'}
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="sentences"
            spellCheck={false}
            enterKeyHint="send"
          />
          <button
            type="submit"
            className="principal"
            aria-disabled={!miTurno}
            // Sin esto, tocar el botón cierra el teclado del celular.
            onPointerDown={(e) => e.preventDefault()}
          >
            Enviar
          </button>
        </form>

        <p className={`${estilos.aviso} ${error ? estilos.error : ''}`}>{error || ultimo || mira}</p>
        <p className="oculto" role="status">
          {error || voz}
        </p>
        {mira && (error || ultimo) && <p className="suave">{mira}</p>}
      </div>

      <aside className={estilos.lado}>
        <Marcador mesa={mesa} />
        {p.jugadas.length > 0 && (
          <section className="panel" aria-labelledby="palabras">
            <h2 id="palabras">Palabras de la ronda</h2>
            <ul className={estilos.palabras}>
              {p.jugadas
                .map((j) => (
                  <li key={j.id} className={j.estado === 'rechazada' ? estilos.rechazada : undefined}>
                    <b>{j.letra}</b> {j.palabra}
                    <span className="suave">
                      {' '}
                      {apodoDe(estado.jugadores, j.autorId)}
                      {j.estado === 'rechazada' ? ' · no valió' : ''}
                    </span>
                  </li>
                ))
                .reverse()}
            </ul>
          </section>
        )}
        <Ayuda />
        {esAnfitrion ? (
          <Confirmar etiqueta="Cerrar sala" pregunta="¿Cerrar la sala para todos?" alConfirmar={mesa.salir} />
        ) : (
          <Confirmar etiqueta="Salir de la sala" pregunta="¿Salir de la partida?" alConfirmar={mesa.salir} />
        )}
      </aside>
    </main>
  );
}
