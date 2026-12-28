import { useEffect, useRef, useState, type ReactNode } from 'react';
import { BarraAccion } from './BarraAccion';
import { Cuerpo } from './Cuerpo';
import { BotonSonido, useMedia } from './efectos';
import { BotonEmotes } from './Emotes';
import { AvisoDePaso, Ventana } from './Expansion';
import { Franja } from './Franja';
import { useGestos } from './gestos';
import { Mano } from './Mano';
import { MenuSala } from './MenuSala';
import { Objetivos } from './Objetivos';
import estilos from './Partida.module.css';
import { PartidaPC } from './PartidaPC';
import { Rivales } from './Rivales';
import { Siesta } from './Siesta';
import type { MesaBichos } from './Sala';
import { apodoDe } from './textos';
import { Tiempo } from './Tiempo';
import { useMesa, usePantallaPC, type Comun } from './useMesa';

export interface PropsDePartida {
  mesa: MesaBichos;
  alertas?: ReactNode;
  qr?: ReactNode;
  ayuda?: ReactNode;
}

export function Partida(props: PropsDePartida) {
  const comun = useMesa(props.mesa);
  return usePantallaPC() ? <PartidaPC {...props} comun={comun} /> : <PartidaMovil {...props} comun={comun} />;
}

/** La partida en el celular de quien juega: todo cabe sin desplazar la página. */
function PartidaMovil({ mesa, alertas, qr, ayuda, comun }: PropsDePartida & { comun: Comun }) {
  const { estado, yo } = mesa;
  const angosto = useMedia('(max-width: 399px), (orientation: landscape) and (max-height: 500px)');
  const p = estado.partida!;
  const { eleccion, eligiendo, ultimo, error, voz, raiz } = comun;
  const { miTurno } = eleccion;
  const centro = useRef<HTMLDivElement>(null);
  const [hayMas, ponerHayMas] = useState(false);
  useGestos(raiz);

  // Si la lista sigue por debajo, se dice.
  const medir = () => {
    const c = centro.current;
    // Al terminar la partida, el observador puede avisar antes de desconectarse.
    if (!c) return;
    ponerHayMas(c.scrollHeight - c.scrollTop - c.clientHeight > 4);
  };
  useEffect(medir);
  useEffect(() => {
    const observador = new ResizeObserver(medir);
    observador.observe(centro.current!);
    return () => observador.disconnect();
  }, []);

  const mio = p.puestos.find((puesto) => puesto.id === yo)!;

  return (
    <main
      ref={raiz}
      className={[estilos.partida, miTurno && estilos.miTurno, eligiendo && estilos.eligiendo].filter(Boolean).join(' ')}
      onKeyDown={comun.alTeclear}
      onClickCapture={comun.alTocar}
    >
      <header className={estilos.cabecera}>
        <h1>{miTurno ? '¡Tu turno!' : p.turno ? `Turno de ${apodoDe(estado, p.turno.jugadorId)}` : 'BICHOS'}</h1>
        {p.turno && (
          <Tiempo limite={p.aire?.limite ?? p.turno.limite} tiempo={mesa.tiempo} alApurar={miTurno && !p.aire ? comun.apurar : undefined} />
        )}
        <BotonEmotes />
        {!angosto && <BotonSonido />}
        <button type="button" onClick={() => comun.ponerMenu(true)}>
          Menú
        </button>
      </header>

      <div className={estilos.sucedido}>
        {alertas}
        <Siesta mesa={mesa} />
        <AvisoDePaso mesa={mesa} />
      </div>

      <div ref={centro} className={[estilos.centro, p.aire && estilos.conVentana].filter(Boolean).join(' ')} onScroll={medir}>
        {eligiendo ? <Objetivos mesa={mesa} eleccion={eleccion} /> : <Rivales mesa={mesa} />}
        <Ventana mesa={mesa} />
        {hayMas && !p.aire && (
          <div className={estilos.mas} aria-hidden="true">
            <span>▼ Hay más abajo</span>
          </div>
        )}
      </div>

      {/* Mientras se elige, la mesa deja su sitio a la lista. */}
      {!eligiendo && !p.aire && <Franja mesa={mesa} ultimo={ultimo} />}

      <div className={estilos.mia}>
        <Cuerpo jugador={mio.id} cuerpo={mio.cuerpo} />
        <Mano cartas={estado.mano!} eleccion={eleccion} />
        <BarraAccion mesa={mesa} eleccion={eleccion} error={error} />
      </div>

      <p role="status" className="oculto">
        {voz}
      </p>

      <MenuSala mesa={mesa} comun={comun} qr={qr} ayuda={ayuda} conSonido={angosto} />
    </main>
  );
}
