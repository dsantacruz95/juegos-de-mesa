// Quién ganó, con qué cartas se quedó cada uno y el marcador de la sala.
import type { CSSProperties, ReactNode } from 'react';
import { BotonEmotes } from '../../../ui/emotes/Emotes';
import { Foto } from '../../../ui/Foto';
import { useDespierto } from '../../../ui/ganchos';
import { Marco } from '../../../ui/Marco';
import { Sentarme } from '../../../ui/Sentarme';
import { Titulo } from '../../../ui/Titulo';
import { Carta } from '../arte/Carta';
import { nombreDeCarta } from '../arte/nombres';
import { Ocho } from '../arte/Ocho';
import { MAX_JUGADORES, MIN_JUGADORES } from '../motor';
import estilos from './Final.module.css';
import { Dialogo, MenuSala } from './MenuSala';
import type { MesaOcho } from './mesa';
import { faltaParaParejas, Marcador, Parejas } from './Parejas';
import { BotonSonido } from './sonido';
import { apodoDe } from './textos';

/** Con muchas, la pantalla se vuelve un muro de cartas: se ven estas y cuántas más. */
const A_LA_VISTA = 10;

export function Final({ mesa, alertas }: { mesa: MesaOcho; alertas: ReactNode }) {
  const { estado, yo, esAnfitrion } = mesa;
  const { puestos, ganadores, manos } = estado.partida!;
  useDespierto(true);
  const nombres = ganadores.map((id) => apodoDe(estado, id)).join(' y ');
  const gane = !!yo && ganadores.includes(yo);
  const jugue = puestos.some((p) => p.id === yo);
  const sentado = estado.jugadores.some((j) => j.id === yo);
  const anfitrion = estado.jugadores.find((j) => j.id === estado.anfitrionId);
  const gana = estado.sucesos.findLast((s) => s.tipo === 'gana');
  const conectados = estado.jugadores.filter((j) => j.conectado).length;
  const falta = faltaParaParejas(estado) ?? (conectados < MIN_JUGADORES ? 'Faltan jugadores: se necesitan al menos 2.' : null);
  // Quien se quedó con menos, primero.
  const conCartas = puestos.filter((p) => manos?.[p.id]?.length).sort((a, b) => a.cartas - b.cartas);

  return (
    <Marco
      className={estilos.final}
      derecha={
        <div className={estilos.botones}>
          <BotonEmotes />
          <BotonSonido />
          <MenuSala mesa={mesa} />
        </div>
      }
    >
      <header className={estilos.gloria} data-gane={gane || undefined}>
        <div className={estilos.rayos} aria-hidden="true" />
        <Ocho pose={gane || !jugue ? 'contenta' : 'sorprendida'} className={estilos.ocho} />
        <Titulo className={estilos.titulo}>{gane ? '¡Ganaste!' : `¡${ganadores.length > 1 ? 'Ganan' : 'Gana'} ${nombres}!`}</Titulo>
        <ul className={estilos.campeones} aria-label="Ganadores">
          {ganadores.map((id) => (
            <li key={id} data-emote={id} data-emote-lado="arriba">
              <svg viewBox="0 0 100 60" className={estilos.corona} aria-hidden="true">
                <path d="M8 56L4 8L30 30L50 2L70 30L96 8L92 56Z" fill="#ffd24a" stroke="#6b3d00" strokeWidth="5" strokeLinejoin="round" />
              </svg>
              <Foto foto={estado.fotos?.[id]} nombre={apodoDe(estado, id)} className={estilos.cara} />
              <b>{apodoDe(estado, id)}</b>
            </li>
          ))}
        </ul>
        {gana && (
          <p>{gana.por === 'sin_cartas'
              ? '¡Ni una carta en la mano!'
              : `Ya no quedaba qué robar: gana ${estado.opciones.parejas ? 'la pareja con' : 'quien tenía'} menos cartas.`}</p>
        )}
      </header>
      {alertas}

      {conCartas.length > 0 && (
        <section className={estilos.manos} aria-labelledby="quedaron">
          <h2 id="quedaron">Se quedaron con cartas</h2>
          <ul>
            {conCartas.map(({ id }, i) => {
              const mano = manos![id]!;
              return (
                <li key={id} style={{ '--i': i } as CSSProperties}>
                  <Foto foto={estado.fotos?.[id]} nombre={apodoDe(estado, id)} className="foto" />
                  <b>{apodoDe(estado, id)}</b>
                  <span className={estilos.cuantas}>{mano.length === 1 ? '1 carta' : `${mano.length} cartas`}</span>
                  <span className={estilos.cartas} role="img" aria-label={mano.map(nombreDeCarta).join(', ')} data-emote={id} data-emote-lado="arriba">
                    {mano.slice(0, A_LA_VISTA).map((carta) => (
                      <span key={carta}>
                        <Carta carta={carta} sinNombre />
                      </span>
                    ))}
                    {mano.length > A_LA_VISTA && <em>+{mano.length - A_LA_VISTA}</em>}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      <Marcador mesa={mesa} />
      {esAnfitrion && estado.opciones.parejas && <Parejas mesa={mesa} />}

      <div className={estilos.pie} data-pie="">
        {esAnfitrion ? (
          <>
            <button type="button" className="principal" disabled={!!falta} onClick={mesa.iniciar}>
              Otra partida
            </button>
            {falta && <p role="status">{falta}</p>}
          </>
        ) : (
          <>
            <p className={estilos.esperando}>
              {anfitrion ? `Esperando a que ${anfitrion.apodo} empiece otra partida.` : 'Esperando a que empiece otra partida.'}
              {sentado && !jugue && ' Juegas desde la próxima.'}
            </p>
            <Sentarme mesa={mesa} cupo={MAX_JUGADORES} Dialogo={Dialogo} />
          </>
        )}
      </div>
    </Marco>
  );
}
