// La ronda entera sobre una sola escena 3D (un único contexto WebGL): reparto, listos, debate,
// repaso y revelación. Cada fase pone sus textos y botones; la carta cae donde esté su caja.
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Ajustado } from '../../../ui/Ajustado';
import { Escenario } from '../escena/Escenario';
import { Naipe2D } from '../escena/Naipe2D';
import type { Escena } from '../escena/tipos';
import { debatir, pasar, revelar, secretoDe, type Ronda as Datos } from '../motor/motor';
import { Carta } from './Carta';
import { Lineas, Reloj, Resultado, Revelar } from './Debate';
import { Opciones } from './Opciones';
import { Repaso } from './Repaso';
import estilos from './Ronda.module.css';
import * as sonido from './sonido';

interface Props {
  ronda: Datos;
  alCambiar: (ronda: Datos) => void;
  sinMantener: boolean;
  alPonerSinMantener: (si: boolean) => void;
  /** Se usó "atrás". */
  saliendo: boolean;
  alQuedarse: () => void;
  alOtra: () => void;
  alSalir: () => void;
}

/** Con nombre: la lista para elegir; con puesto: su carta. */
type Mirando = 'lista' | number | null;

export function Ronda({ ronda, alCambiar, sinMantener, alPonerSinMantener, saliendo, alQuedarse, alOtra, alSalir }: Props) {
  const { fase, turno, nombres } = ronda;
  const [caja, ponerCaja] = useState<HTMLElement | null>(null);
  const [capa, ponerCapa] = useState<HTMLElement | null>(null);
  const [tres, ponerTres] = useState(false);
  const [mano, ponerMano] = useState({ presionada: false, alza: 0 });
  /** Al soltar, el naipe de CSS tapa hasta que la escena dibuja la carta cerrada. */
  const [cubriendo, ponerCubriendo] = useState(false);
  const presionada = useRef(false);
  const [mirando, ponerMirando] = useState<Mirando>(null);
  const [opciones, ponerOpciones] = useState(false);
  const [carga, ponerCarga] = useState(0);
  const [pasadas, ponerPasadas] = useState(0);
  const escena = useRef<Escena | null>(null);
  const titular = useRef<HTMLHeadingElement>(null);

  const repartiendo = fase === 'reparto';
  const revelada = fase === 'revelada';
  const repaso = repartiendo || revelada ? null : mirando;
  const faltan = repartiendo ? nombres.length - 1 - turno : 0;
  const conCarta = repaso !== 'lista';
  /** La vio y la tapó: desde aquí, presionar no abre nada. */
  const entregando = repartiendo && !!ronda.vista;
  const cubre = cubriendo && !mano.presionada;
  const menu = saliendo ? 'salir' : opciones ? 'opciones' : null;

  // Cada persona y cada pantalla nueva llevan el foco a su titular.
  const primera = useRef(true);
  useLayoutEffect(() => {
    if (!primera.current) titular.current?.focus({ preventScroll: true });
    primera.current = false;
  }, [fase, turno, repaso, entregando]);
  useLayoutEffect(() => ponerMirando(null), [ronda.palabra]);

  const cargar = (parte: number) => {
    ponerCarga(parte);
    escena.current?.cargar(parte);
  };
  const cerrarMenu = () => {
    ponerOpciones(false);
    if (saliendo) alQuedarse();
  };
  const cambiarMano = (ahora: boolean, alza: number) => {
    if (presionada.current && !ahora && escena.current) {
      ponerCubriendo(true);
      escena.current.alCubrir(() => ponerCubriendo(false));
    }
    presionada.current = ahora;
    ponerMano({ presionada: ahora, alza });
  };
  const tapado = mano.presionada || undefined;

  const titulo = (chico: string, grande?: string, nombre = false) => (
    <h1 className={estilos.titular} ref={titular} tabIndex={-1} data-tapado={tapado}>
      <span className={estilos.chico}>{chico} </span>
      {grande &&
        (nombre ? <Ajustado className={estilos.nombre!} texto={grande} /> : <span className={estilos.grande}>{grande}</span>)}
    </h1>
  );

  const carta = (puesto: number, hijos: ReactNode, alVer?: () => void) => (
    <Carta
      key={`${ronda.palabra}-${repartiendo ? 'turno' : 'repaso'}-${puesto}`}
      nombre={nombres[puesto]!}
      secreto={secretoDe(ronda, puesto)}
      faltan={faltan}
      sinMantener={sinMantener}
      recienPasada={repartiendo && pasadas > 0}
      cerrar={menu !== null}
      alVer={alVer}
      alCambiar={cambiarMano}
      cubre={cubre}
      refCaja={ponerCaja}
      refCapa={ponerCapa}
      escena={escena}
    >
      {hijos}
    </Carta>
  );

  /** La carta cerrada de las fases sin secreto; al revelar, lleva el resultado. */
  const naipe = (
    <div className={estilos.hueco}>
      <div className={estilos.carta} ref={ponerCaja} data-carta>
        <div className={estilos.naipe} data-cubre={cubre || undefined}>
          <Naipe2D vuelta={false} revelada={revelada} faltan={faltan} carga={carga} />
        </div>
        <div className={estilos.alzada}>
          <div className={estilos.capa} ref={ponerCapa}>
            {revelada && <Resultado ronda={ronda} />}
          </div>
        </div>
      </div>
    </div>
  );

  let cuerpo: ReactNode;
  let cuenta: string;
  if (entregando) {
    const siguiente = nombres[turno + 1];
    cuenta = `${turno + 1} de ${nombres.length}`;
    cuerpo = (
      <>
        {siguiente ? titulo('Pásale el celular a', siguiente, true) : titulo('Ya la vieron todos', 'Celular al centro')}
        {naipe}
        <div className={estilos.pie}>
          <button
            type="button"
            className={`principal ${estilos.listo}`}
            onClick={() => {
              sonido.pasar();
              ponerPasadas((n) => n + 1);
              alCambiar(pasar(ronda));
            }}
          >
            {siguiente ? `Soy ${siguiente}` : 'Ya está al centro'}
          </button>
          <button type="button" className={estilos.listo} onClick={() => alCambiar({ ...ronda, vista: false })}>
            {nombres[turno]} quiere verla otra vez
          </button>
        </div>
      </>
    );
  } else if (repartiendo) {
    cuenta = `${turno + 1} de ${nombres.length}`;
    cuerpo = (
      <>
        {titulo('Pásale el celular a', nombres[turno], true)}
        {carta(turno, <p className={estilos.nadie}>Que nadie más mire</p>, () => alCambiar({ ...ronda, vista: true }))}
      </>
    );
  } else if (revelada) {
    cuenta = 'Se acabó';
    cuerpo = (
      <>
        <h1 className="oculto" ref={titular} tabIndex={-1}>
          Cayó el antifaz
        </h1>
        {naipe}
        <div className={estilos.pie}>
          <button type="button" className="principal" onClick={alOtra}>
            Otra ronda
          </button>
          <button type="button" onClick={alSalir}>
            Cambiar jugadores
          </button>
        </div>
      </>
    );
  } else if (repaso === 'lista') {
    cuenta = 'Repaso';
    cuerpo = (
      <Repaso nombres={nombres} titulo={titulo('Ver mi carta otra vez', '¿Quién eres?')} alElegir={ponerMirando} alVolver={() => ponerMirando(null)} />
    );
  } else if (repaso !== null) {
    cuenta = 'Repaso';
    cuerpo = (
      <>
        {titulo('Que nadie más mire', `¿Eres ${nombres[repaso]}?`)}
        {carta(
          repaso,
          <button type="button" className="principal" onClick={() => ponerMirando(null)}>
            Listo
          </button>,
        )}
      </>
    );
  } else if (fase === 'listos') {
    cuenta = 'Reparto listo';
    cuerpo = (
      <>
        {titulo('Celular al centro', '¿Todos vieron su carta?')}
        {naipe}
        <div className={estilos.pie}>
          <button type="button" onClick={() => ponerMirando('lista')}>
            Falta alguien
          </button>
          <button type="button" className="principal" onClick={() => alCambiar(debatir(ronda, Date.now()))}>
            Sí, a jugar
          </button>
        </div>
      </>
    );
  } else {
    cuenta = 'A debatir';
    cuerpo = (
      <>
        {titulo('Da la primera pista', nombres[ronda.empieza], true)}
        {naipe}
        <div className={estilos.extra}>
          {ronda.fin !== null && <Reloj fin={ronda.fin} />}
          <Lineas />
        </div>
        <div className={`${estilos.pie} ${estilos.enFila}`}>
          <button type="button" onClick={() => ponerMirando('lista')}>
            Ver mi carta otra vez
          </button>
          <Revelar
            sinMantener={sinMantener}
            alAvanzar={cargar}
            alRevelar={() => {
              sonido.revelar();
              cargar(0);
              alCambiar(revelar(ronda));
            }}
          />
        </div>
      </>
    );
  }

  return (
    <div className={estilos.ronda} data-fase={fase} data-3d={tres || undefined} onContextMenu={(e) => e.preventDefault()}>
      <Escenario
        className={`${estilos.escena} ${conCarta ? '' : estilos.sinCarta}`}
        estado={{
          turno: repartiendo ? turno : nombres.length,
          faltan,
          destapada: mano.presionada,
          alza: mano.alza,
          revelada,
        }}
        caja={conCarta ? caja : null}
        capa={conCarta ? capa : null}
        control={escena}
        alEstar={ponerTres}
      />
      <main className={estilos.tablero}>
        <div className={estilos.barra} data-tapado={tapado} inert={mano.presionada}>
          <span className={estilos.cuenta}>{cuenta}</span>
          <button type="button" onClick={() => ponerOpciones(true)}>
            Opciones
          </button>
        </div>
        {cuerpo}
      </main>
      {menu && (
        <Opciones
          key={menu}
          modo={menu}
          sinMantener={sinMantener}
          alPonerSinMantener={alPonerSinMantener}
          alAnular={() => {
            cerrarMenu();
            alOtra();
          }}
          alSalir={alSalir}
          alCerrar={cerrarMenu}
        />
      )}
    </div>
  );
}
