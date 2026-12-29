// Qué pantalla toca en una sala de Ocho locos: la espera, la mesa o el final.
import { useEffect, useState, type ReactNode } from 'react';
import { ConEmotes, BotonEmotes } from '../../../ui/emotes/Emotes';
import { Espera } from '../../../ui/Espera';
import { Ganador } from '../../../ui/Ganador';
import { useDespierto, useMedia } from '../../../ui/ganchos';
import type { Avisos } from '../../../ui/mesa';
import { Qr } from '../../../ui/Qr';
import { Sentarme } from '../../../ui/Sentarme';
import { MAX_JUGADORES, type Partida as DatosDePartida } from '../motor';
import { useAnuncio } from './Anuncio';
import { Ayuda } from './Ayuda';
import { Final } from './Final';
import { LISTA_DE_EMOTES } from './listaDeEmotes';
import { Dialogo, MenuSala } from './MenuSala';
import type { MesaOcho } from './mesa';
import { faltaParaParejas, Marcador, Parejas, Reglas } from './Parejas';
import { Partida } from './Partida';
import estilos from './Sala.module.css';
import { BotonSonido } from './sonido';
import { apodoDe } from './textos';
import { useNarracion } from './useNarracion';

/** Lo que la mesa queda a la vista tras la última carta, antes de que la tape el final. */
const ANTES_DEL_FINAL_MS = 2_000;

const OCHO = { nombre: 'Ocho locos', cupo: MAX_JUGADORES };

export function Sala({ mesa, avisos }: { mesa: MesaOcho; avisos: Avisos }) {
  const { estado, yo } = mesa;
  // Aquí arriba, montados también en la espera: así se anima el primer reparto.
  const anuncio = useAnuncio(estado, yo);
  const { error, voz, urgente } = useNarracion(mesa);
  const final = useFinal(estado.partida?.fase);
  const gana = final ? estado.sucesos.findLast((s) => s.tipo === 'gana') : undefined;

  const alertas = avisos.map((aviso) =>
    typeof aviso === 'string' ? (
      <p key={aviso} className="alerta" role="alert">
        {aviso}
      </p>
    ) : (
      aviso
    ),
  );
  if (error) {
    alertas.push(
      <p key="negado" className="alerta" role="alert">
        {error}
      </p>,
    );
  }

  return (
    <ConEmotes mesa={mesa} lista={LISTA_DE_EMOTES} apodoDe={(id) => apodoDe(estado, id)}>
      {!estado.partida ? (
        <EnEspera mesa={mesa} alertas={alertas} />
      ) : final ? (
        <Final mesa={mesa} alertas={alertas} />
      ) : (
        <EnJuego mesa={mesa} alertas={alertas} anuncio={anuncio} />
      )}
      <p className="oculto" role="status">
        {voz}
      </p>
      <p className="oculto" aria-live="assertive">
        <span key={urgente.id}>{urgente.texto}</span>
      </p>
      <Ganador fin={gana?.id ?? null} nombres={gana?.ganadores.map((id) => apodoDe(estado, id)) ?? []} gane={!!yo && !!gana?.ganadores.includes(yo)} />
    </ConEmotes>
  );
}

/** Al entrar o recargar con la partida terminada, el final sale de frente. */
function useFinal(fase: DatosDePartida['fase'] | undefined): boolean {
  const [tapado, tapar] = useState(fase === 'finPartida');
  useEffect(() => {
    if (fase !== 'finPartida') return tapar(false);
    const id = setTimeout(() => tapar(true), ANTES_DEL_FINAL_MS);
    return () => clearTimeout(id);
  }, [fase]);
  return fase === 'finPartida' && tapado;
}

function EnJuego({ mesa, alertas, anuncio }: { mesa: MesaOcho; alertas: ReactNode[]; anuncio: ReturnType<typeof useAnuncio> }) {
  const { estado, yo, esAnfitrion } = mesa;
  const holgado = useMedia('(min-width: 400px)');
  const sentado = estado.jugadores.some((j) => j.id === yo);
  useDespierto(true);
  return (
    <>
      <Partida
        mesa={mesa}
        {...anuncio}
        avisos={<div className={estilos.avisos}>{alertas}</div>}
        botones={
          <>
            {/* En la tele, para quien llega tarde. */}
            {estado.mano === null && holgado && <span className={estilos.codigo}>Sala {estado.codigo}</span>}
            <Sentarme mesa={mesa} cupo={MAX_JUGADORES} enCurso={estado.partida!.fase === 'turno'} Dialogo={Dialogo} />
            <BotonEmotes />
            {holgado && <BotonSonido />}
            <MenuSala mesa={mesa} conSonido={!holgado} />
          </>
        }
      />
      {sentado && !esAnfitrion && estado.mano === null && <p className={estilos.tarde}>Juegas desde la próxima partida.</p>}
    </>
  );
}

function EnEspera({ mesa, alertas }: { mesa: MesaOcho; alertas: ReactNode }) {
  // Si la pantalla que dirige la sala se apaga, la sala queda en pausa.
  useDespierto(mesa.esAnfitrion);
  const { opciones, codigo } = mesa.estado;
  return (
    <Espera
      mesa={mesa}
      alertas={alertas}
      juego={OCHO}
      falta={faltaParaParejas(mesa.estado)}
      qr={<Qr codigo={codigo} juego="ocholocos" />}
      ayuda={<Ayuda opciones={opciones} />}
    >
      <Reglas opciones={opciones} />
      {opciones.parejas && <Parejas mesa={mesa} />}
      <Marcador mesa={mesa} />
      <Sentarme mesa={mesa} cupo={MAX_JUGADORES} Dialogo={Dialogo} />
      <div className={estilos.sonidos}>
        <BotonEmotes conTexto />
        <BotonSonido />
      </div>
    </Espera>
  );
}
