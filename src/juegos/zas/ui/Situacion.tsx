// La franja que cambia según el momento: de quién es el turno, impugnar, votar o el resultado.
import { useEffect, useState } from 'react';
import { Cuenta } from '../../../ui/Ausencia';
import { Confirmar } from '../../../ui/Confirmar';
import { PAUSA_MS, siguienteVivo, type Jugada, type Partida } from '../motor';
import type { Mesa } from './mesa';
import estilos from './Partida.module.css';
import { instante, segundos } from './reloj';
import { apodoDe } from './textos';

/** Un doble clic en «Impugnar» no debe caer en el voto que aparece en su lugar. */
const ARMAR_VOTO_MS = 500;

function Voto({ votar }: { votar: (vale: boolean) => void }) {
  const [armado, armar] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => armar(true), ARMAR_VOTO_MS);
    return () => clearTimeout(id);
  }, []);
  return (
    <div className={estilos.botones}>
      <button type="button" className="principal" disabled={!armado} onClick={() => votar(true)}>
        Vale
      </button>
      <button type="button" className="peligro" disabled={!armado} onClick={() => votar(false)}>
        No vale
      </button>
    </div>
  );
}

/** Las palabras que esta persona puede impugnar ahora. */
function impugnables(p: Partida, yo: string, ahora: number): Jugada[] {
  if (p.votacion || p.pausaDesde !== null || !p.orden.includes(yo)) return [];
  return p.jugadas.filter((j) => j.estado === 'abierta' && j.autorId !== yo && j.ventanaHasta > ahora);
}

export function Situacion({ mesa, partida: p }: { mesa: Mesa; partida: Partida }) {
  const { yo, estado } = mesa;
  const nombre = (id: string | null) => apodoDe(estado.jugadores, id);
  const ahora = mesa.tiempo();

  if (p.pausaDesde !== null) {
    return (
      <div className={estilos.situacion}>
        <strong>
          <Cuenta frase="Falta gente. La esperamos" quedan={() => p.pausaDesde! + PAUSA_MS - mesa.tiempo()} />
        </strong>
        {mesa.esAnfitrion && (
          <Confirmar etiqueta="Terminar partida" pregunta="¿Terminar la partida?" alConfirmar={() => mesa.detener!()} />
        )}
      </div>
    );
  }

  // Un estado incoherente del anfitrión no debe dejar la página en blanco.
  const jugada = p.votacion && p.jugadas.find((j) => j.id === p.votacion!.jugadaId);
  if (p.votacion && jugada) {
    const { id, votaron } = p.votacion;
    const puede = p.orden.includes(yo) && jugada.autorId !== yo && !votaron.includes(yo);
    return (
      <div className={`${estilos.situacion} ${estilos.votacion}`}>
        <strong className={estilos.recorte}>
          {puede ? '¿Vale' : jugada.autorId === yo ? 'Votan tu' : votaron.includes(yo) ? 'Voto enviado:' : 'Se vota'} «
          {jugada.palabra}»{puede ? '?' : ''}
        </strong>
        {puede ? (
          <Voto key={id} votar={(vale) => mesa.votar(id, vale)} />
        ) : (
          <span className="suave">{votaron.length === 1 ? '1 voto' : `${votaron.length} votos`}</span>
        )}
      </div>
    );
  }

  if (p.fase === 'cuenta') {
    const primero = siguienteVivo(p.orden, p.vivos, p.cursor);
    return (
      <div className={estilos.situacion}>
        <strong>{primero === yo ? '¡Prepárate, empiezas tú!' : `Prepárense: empieza ${nombre(primero)}.`}</strong>
      </div>
    );
  }

  if (p.fase === 'finRonda') {
    return (
      <div className={`${estilos.situacion} ${estilos.ganador}`}>
        <strong>
          {p.ganadorId === null
            ? 'Ronda sin ganador.'
            : p.ganadorId === yo
              ? '¡Ganaste la ronda!'
              : `${nombre(p.ganadorId)} gana la ronda.`}
        </strong>
        <span className="suave">Ya viene la siguiente.</span>
      </div>
    );
  }

  const turno = p.turno;
  const mio = turno?.jugadorId === yo;
  const abiertas = impugnables(p, yo, instante(p, ahora));
  const ultima = p.jugadas.at(-1);
  return (
    <div className={`${estilos.situacion} ${mio ? estilos.miTurno : ''}`}>
      <strong className={estilos.turno}>
        {turno ? (mio ? '¡Tu turno!' : `Turno de ${nombre(turno.jugadorId)}`) : 'Última llamada'}
        {turno?.tipo === 'reintento' && ' (reintento)'}
      </strong>
      {abiertas.length > 0 ? (
        <div className={estilos.botones}>
          {abiertas.slice(-2).map((jugada) => (
            <button
              key={jugada.id}
              type="button"
              className={estilos.impugnar}
              onPointerDown={(e) => e.preventDefault()}
              onClick={() => mesa.impugnar(jugada.id)}
            >
              <span className={estilos.palabra}>
                <small>Impugnar </small>
                <span className={estilos.recorte}>«{jugada.palabra}»</span>
              </span>
              <span className="oculto"> de {nombre(jugada.autorId)}</span>
              <span aria-hidden="true">{segundos(jugada.ventanaHasta - instante(p, ahora))}</span>
            </button>
          ))}
        </div>
      ) : (
        ultima && (
          <span className={`suave ${estilos.recorte}`}>
            {nombre(ultima.autorId)}: «{ultima.palabra}»{ultima.estado === 'rechazada' ? ' no valió' : ''}
          </span>
        )
      )}
    </div>
  );
}
