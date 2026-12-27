import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react';
import { Confirmar } from '../../../ui/Confirmar';
import { useDespierto } from '../../../ui/ganchos';
import { BarraAccion } from './BarraAccion';
import { Cuerpo } from './Cuerpo';
import { Dialogo } from './DetalleRival';
import { BotonSonido } from './efectos';
import { Mano } from './Mano';
import { Objetivos } from './Objetivos';
import estilos from './Partida.module.css';
import { Registro } from './Registro';
import { Rivales } from './Rivales';
import type { MesaBichos } from './Sala';
import * as sonido from './sonido';
import { Personas } from './Tablero';
import { apodoDe } from './textos';
import { Tiempo } from './Tiempo';
import { useNarracion } from './useNarracion';
import { useSeleccion } from './useSeleccion';

/** La partida en el celular de quien juega: todo cabe sin desplazar la página. */
interface Props {
  mesa: MesaBichos;
  alertas?: ReactNode;
  qr?: ReactNode;
  ayuda?: ReactNode;
}

export function Partida({ mesa, alertas, qr, ayuda }: Props) {
  const { estado, yo } = mesa;
  const p = estado.partida!;
  const eleccion = useSeleccion(mesa);
  const { seleccion, opciones, miTurno } = eleccion;
  const { ultimo, error, voz, avisarApuro } = useNarracion(mesa);
  const [menu, ponerMenu] = useState(false);
  const [conQr, ponerConQr] = useState(false);
  const raiz = useRef<HTMLElement>(null);
  const centro = useRef<HTMLDivElement>(null);
  const [hayMas, ponerHayMas] = useState(false);
  useDespierto(true);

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
  const eligiendo =
    miTurno && seleccion.modo === 'carta' && !!opciones && opciones.tipo !== 'directa' && opciones.tipo !== 'ninguna';

  // El foco va al primer objetivo al elegir carta, y vuelve a la mano al cancelar o confirmar.
  const carta = seleccion.modo === 'carta' ? seleccion.carta : null;
  const anterior = useRef<number | null>(null);
  useEffect(() => {
    const buscar = (selector: string) => raiz.current?.querySelector<HTMLElement>(selector);
    if (carta !== null && miTurno) {
      (buscar(`.${estilos.objetivos} :is(button, select)`) ?? buscar('[data-confirmar]:enabled'))?.focus();
    } else if (carta === null && anterior.current !== null) {
      (buscar(`[data-carta="${anterior.current}"]`) ?? buscar('[data-carta]'))?.focus();
    }
    anterior.current = carta;
  }, [carta]);

  const alTeclear = (e: KeyboardEvent) => {
    // Una tecla sostenida no confirma sola.
    if (e.repeat && (e.key === 'Enter' || e.key === ' ')) e.preventDefault();
    if (e.key === 'Escape' && seleccion.modo !== 'nada') eleccion.cancelar();
  };
  const alTocar = (e: MouseEvent) => {
    if (eleccion.bloqueado() || e.detail > 1) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  return (
    <main
      ref={raiz}
      className={[estilos.partida, miTurno && estilos.miTurno, eligiendo && estilos.eligiendo].filter(Boolean).join(' ')}
      onKeyDown={alTeclear}
      onClickCapture={alTocar}
    >
      <header className={estilos.cabecera}>
        <h1>{miTurno ? '¡Tu turno!' : p.turno ? `Turno de ${apodoDe(estado, p.turno.jugadorId)}` : 'BICHOS'}</h1>
        {p.turno && (
          <Tiempo
            limite={p.turno.limite}
            tiempo={mesa.tiempo}
            alApurar={
              miTurno
                ? () => {
                    avisarApuro();
                    sonido.apuro();
                  }
                : undefined
            }
          />
        )}
        <BotonSonido />
        <button type="button" onClick={() => ponerMenu(true)}>
          Menú
        </button>
      </header>

      {/* Mientras se elige, la última jugada deja su sitio a la lista. */}
      <div className={estilos.sucedido}>
        {alertas}
        {!eligiendo && <Registro mesa={mesa} ultimo={ultimo} />}
      </div>

      <div ref={centro} className={estilos.centro} onScroll={medir}>
        {eligiendo ? <Objetivos mesa={mesa} eleccion={eleccion} /> : <Rivales mesa={mesa} />}
        {hayMas && (
          <div className={estilos.mas} aria-hidden="true">
            <span>▼ Hay más abajo</span>
          </div>
        )}
      </div>

      <div className={estilos.mia}>
        <Cuerpo jugador={mio.id} cuerpo={mio.cuerpo} />
        <Mano cartas={estado.mano!} eleccion={eleccion} />
        <BarraAccion mesa={mesa} eleccion={eleccion} error={error} />
      </div>

      <p role="status" className="oculto">
        {voz}
      </p>

      {menu && (
        <Dialogo titulo={`Sala ${estado.codigo}`} alCerrar={() => ponerMenu(false)}>
          <div className="fila">
            {mesa.esAnfitrion && (
              <button type="button" onClick={() => mesa.cerrarEntrada(estado.entradaAbierta)}>
                {estado.entradaAbierta ? 'Cerrar entrada' : 'Abrir entrada'}
              </button>
            )}
            <Confirmar
              etiqueta={mesa.esAnfitrion ? 'Cerrar sala' : 'Salir'}
              pregunta={mesa.esAnfitrion ? '¿Cerrar la sala para todos?' : '¿Salir? Tus cartas van al descarte y no podrás volver a esta partida.'}
              alConfirmar={mesa.salir}
            />
            {mesa.esAnfitrion && qr && (
              <button type="button" aria-pressed={conQr} onClick={() => ponerConQr(!conQr)}>
                Mostrar QR
              </button>
            )}
          </div>
          {conQr && qr}
          {mesa.esAnfitrion && <Personas mesa={mesa} />}
          {ayuda}
        </Dialogo>
      )}
    </main>
  );
}
