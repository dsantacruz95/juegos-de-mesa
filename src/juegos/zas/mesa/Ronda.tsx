// La partida en la mesa: cuenta, ruleta, "¡ZAS!" y marcador. Las reglas viven en `motor.ts`.
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { CUENTA_MS, PUNTOS_PARA_GANAR, TURNO_MS } from '../motor/constantes';
import { LETRAS, type Letra } from '../motor/letras';
import { Confirmar } from '../../../ui/Confirmar';
import { Ajustado } from '../../../ui/Ajustado';
import { Cuenta } from './Cuenta';
import estilos from './Mesa.module.css';
import {
  avanzar,
  categoriaDe,
  noVale,
  pausar,
  restante,
  seguir,
  siguienteRonda,
  tocar,
  ZAS_MS,
  type Mesa,
} from './motor';
import { colorDe, giroDe, nombreDe } from './puestos';
import * as sonido from './sonido';

const URGENTE_MS = 3_000;
const PAPELITOS = Array.from({ length: 40 }, (_, i) => i);

const conColor = (puesto: number, extra: Record<string, string | number> = {}) =>
  ({ '--color': colorDe(puesto), ...extra }) as CSSProperties;

/** Número de la cuenta: 3, 2, 1; 0 es el "¡ZAS!" y null, la categoría sola. */
function pasoDeCuenta(queda: number): number | null {
  const enCuenta = queda - ZAS_MS;
  if (enCuenta > CUENTA_MS) return null;
  return Math.max(0, Math.ceil(enCuenta / 1000));
}

/** Punto del borde de la pantalla hacia donde está ese puesto. */
function hacia(giro: number): CSSProperties {
  const [x, y] = [-Math.sin((giro * Math.PI) / 180), Math.cos((giro * Math.PI) / 180)];
  const borde = Math.max(Math.abs(x), Math.abs(y));
  return { left: `${50 + (50 * x) / borde}%`, top: `${50 + (50 * y) / borde}%` };
}

/** Cada cuánto suena el tictac: más rápido al final. */
const ritmo = (queda: number) => (queda > URGENTE_MS ? 1000 : queda > 1000 ? 500 : 250);

interface Props {
  inicial: Mesa;
  alRepetir: () => void;
  alSalir: () => void;
}

export function Ronda({ inicial, alRepetir, alSalir }: Props) {
  const actual = useRef(inicial);
  const [mesa, ponerMesa] = useState(inicial);
  const [ahora, ponerAhora] = useState(() => performance.now());
  const [callado, ponerCallado] = useState(sonido.estaEnSilencio);
  const [saliendo, ponerSaliendo] = useState(false);
  const oido = useRef('');
  const giro = useRef(0);

  const queda = restante(mesa, ahora);
  const pausado = mesa.pausado !== null;
  const jugadores = mesa.puntos.length;
  const paso = mesa.fase === 'cuenta' ? pasoDeCuenta(queda) : null;
  const urgente = mesa.fase === 'turno' && queda <= URGENTE_MS;
  const categoria = categoriaDe(mesa);

  const aplicar = (cambio: (m: Mesa, ahora: number) => Mesa) => {
    const instante = performance.now();
    const antes = actual.current;
    const despues = cambio(antes, instante);
    actual.current = despues;
    ponerMesa(despues);
    ponerAhora(instante);
    // Los sonidos salen aquí mismo, sin esperar a que se pinte.
    if (despues.suceso.n === antes.suceso.n) return;
    const { tipo } = despues.suceso;
    if (tipo === 'toque' || tipo === 'recarga' || tipo === 'devuelta') sonido.toque();
    else if (tipo === 'eliminado') sonido.bocina();
    else if (tipo === 'victoria') sonido.victoria();
    else if (tipo === 'punto') sonido.zas();
  };

  useEffect(() => {
    const reloj = setInterval(() => aplicar(avanzar), 50);
    const alOcultar = () => document.hidden && aplicar(pausar);
    document.addEventListener('visibilitychange', alOcultar);
    return () => {
      clearInterval(reloj);
      document.removeEventListener('visibilitychange', alOcultar);
    };
  }, []);

  // Cuenta y tictac: suenan una vez por cada paso del reloj.
  useEffect(() => {
    if (pausado) return;
    if (paso !== null) {
      const clave = `c${mesa.carta}-${paso}`;
      if (oido.current !== clave) paso === 0 ? sonido.zas() : sonido.cuenta(paso);
      oido.current = clave;
    } else if (mesa.fase === 'turno' && queda > 0) {
      const tramo = Math.ceil(queda / ritmo(queda));
      const clave = `t${mesa.suceso.n}-${ritmo(queda)}-${tramo}`;
      if (oido.current !== clave && queda < TURNO_MS - 500) sonido.tic(tramo % 2 === 0, queda <= URGENTE_MS);
      oido.current = clave;
    }
  });

  // La ruleta gira por el camino corto hasta quedar de frente a quien juega.
  const destino = giroDe(mesa.turno, jugadores);
  giro.current += ((((destino - giro.current) % 360) + 540) % 360) - 180;

  const tocarLetra = (letra: Letra) => {
    sonido.activar();
    aplicar((m, t) => tocar(m, letra, t));
  };
  const alternarSonido = () => {
    sonido.silenciar(!callado);
    ponerCallado(!callado);
    sonido.activar();
  };
  const preguntarSalida = () => {
    aplicar(pausar);
    ponerSaliendo(true);
  };
  const reanudar = () => {
    sonido.activar();
    ponerSaliendo(false);
    aplicar(seguir);
  };

  const botonNoVale = mesa.previo && (
    <button type="button" className={estilos.noVale} onClick={() => aplicar(noVale)}>
      No vale
    </button>
  );
  const botonSonido = (
    <button type="button" aria-pressed={callado} onClick={alternarSonido}>
      {callado ? '🔇 Sin sonido' : '🔊 Sonido'}
    </button>
  );

  const marcador = (
    <ul className={estilos.marcador} aria-label="Marcador">
      {mesa.puntos.map((puntos, i) => (
        <li
          key={i}
          style={conColor(i)}
          className={mesa.vivos[i] ? undefined : estilos.fuera}
          aria-label={`${nombreDe(i)}: ${puntos} de ${PUNTOS_PARA_GANAR}${mesa.vivos[i] ? '' : ', fuera'}`}
        >
          <b>J{i + 1}</b> {puntos}
        </li>
      ))}
    </ul>
  );

  const anuncio =
    mesa.fase === 'turno'
      ? `Turno de ${nombreDe(mesa.turno)}. ${categoria}`
      : mesa.fase === 'cuenta'
        ? `Categoría: ${categoria}`
        : '';

  return (
    <main
      className={estilos.mesa}
      // Las pantallas completas giran solo en cuartos de vuelta: en diagonal no cabrían.
      style={conColor(mesa.turno, { '--giro': `${giro.current}deg`, '--recto': `${Math.round(giro.current / 90) * 90}deg` })}
      data-fase={mesa.fase}
      onContextMenu={(e) => e.preventDefault()}
    >
      <h1 className="oculto">¡Zas! en la mesa</h1>
      <p className="oculto" role="status">
        {anuncio}
      </p>
      <div className={estilos.luz} style={hacia(destino)} aria-hidden="true" />

      <div className={estilos.ladoLejano}>
        <div className={estilos.controles}>
          {botonSonido}
          <button type="button" onClick={preguntarSalida}>
            Salir
          </button>
        </div>
        <Ajustado className={estilos.categoria!} texto={categoria} oculto />
      </div>

      <div className={estilos.ruleta} role="group" aria-label="Ruleta de letras">
        <div className={estilos.plato}>
          <div className={`${estilos.centro} ${urgente ? estilos.urgente : ''}`} data-centro>
            <svg viewBox="0 0 100 100" aria-hidden="true">
              <circle cx="50" cy="50" r="47" />
              <circle
                className={estilos.consumo}
                cx="50"
                cy="50"
                r="47"
                pathLength="100"
                strokeDasharray={`${mesa.fase === 'turno' ? (100 * queda) / TURNO_MS : 0} 100`}
              />
            </svg>
            <p className={estilos.quien}>
              J{mesa.turno + 1}
              <span className="oculto"> {nombreDe(mesa.turno)}</span>
            </p>
            {/* La llave reinicia el latido en cada segundo. */}
            {urgente && <span key={`a${Math.ceil(queda / 1000)}`} className={estilos.alarma} aria-hidden="true" />}
            <p key={Math.ceil(queda / 1000)} className={`${estilos.contador} ${queda > 9_000 ? estilos.dosCifras : ''}`} role="timer">
              {mesa.fase === 'turno' ? Math.ceil(queda / 1000) : 0}
            </p>
            <Ajustado className={estilos.enCentro!} texto={categoria} />
          </div>
          {LETRAS.map((letra, i) => {
            const usada = mesa.usadas.includes(letra);
            const angulo = (i / LETRAS.length) * 2 * Math.PI;
            return (
              <button
                key={letra}
                type="button"
                className={`${estilos.letra} ${usada ? estilos.usada : ''}`}
                style={{ left: `${50 + 43.35 * Math.sin(angulo)}%`, top: `${50 - 43.35 * Math.cos(angulo)}%` }}
                aria-label={usada ? `${letra}, usada` : letra}
                aria-disabled={usada}
                onPointerDown={(e) => e.button === 0 && tocarLetra(letra)}
                // Con teclado no hay `pointerdown`: llega un clic sin número de pulsaciones.
                onClick={(e) => e.detail === 0 && tocarLetra(letra)}
              >
                {letra}
              </button>
            );
          })}
        </div>
      </div>

      <div className={estilos.ladoCercano}>
        <Ajustado className={estilos.categoria!} texto={categoria} />
        {marcador}
        <div className={estilos.controles}>
          <button type="button" onClick={() => aplicar(pausar)}>
            Pausa
          </button>
          {mesa.fase === 'turno' && botonNoVale}
        </div>
      </div>

      {mesa.fase === 'cuenta' && (
        <Capa clase={estilos.presentacion!} nombre="Cuenta">
          <Cuenta categoria={categoria} paso={paso} aviso={`Ronda ${mesa.ronda} · empieza J${mesa.turno + 1}`}>
            <button type="button" onClick={() => aplicar(pausar)}>
              Pausa
            </button>
            {botonNoVale}
          </Cuenta>
        </Capa>
      )}

      {mesa.fase === 'eliminado' && (
        <Capa clase={estilos.golpe!} nombre="Tiempo agotado">
          <div className={estilos.girado}>
            <p className={estilos.zas}>¡ZAS!</p>
            <p className={estilos.aviso}>{nombreDe(mesa.turno)} queda fuera</p>
            {botonNoVale}
          </div>
        </Capa>
      )}

      {mesa.fase === 'finRonda' && (
        <Capa clase={estilos.final!} nombre="Fin de la ronda">
          <span className={estilos.destellos} aria-hidden="true" />
          <div className={estilos.girado}>
            <p className={estilos.ganador}>Punto para J{mesa.turno + 1}</p>
            <div className={estilos.premio} aria-hidden="true">
              <span className={estilos.ficha}>J{mesa.turno + 1}</span>
              {Array.from({ length: PUNTOS_PARA_GANAR }, (_, i) => (
                <span key={i} className={i < mesa.puntos[mesa.turno]! ? estilos.ganado : estilos.pendiente}>
                  ★
                </span>
              ))}
            </div>
            <p>{nombreDe(mesa.turno)}</p>
            {marcador}
            <button type="button" className="principal" onClick={() => aplicar(siguienteRonda)}>
              Siguiente ronda
            </button>
            <div className={estilos.controles}>
              {botonNoVale}
              <button type="button" onClick={preguntarSalida}>
                Salir
              </button>
            </div>
          </div>
        </Capa>
      )}

      {mesa.fase === 'finPartida' && (
        <Capa clase={estilos.final!} nombre="Fin de la partida">
          <span className={estilos.destellos} aria-hidden="true" />
          <div className={estilos.confeti} aria-hidden="true">
            {PAPELITOS.map((i) => (
              <span key={i} style={{ '--i': i, '--color': colorDe(i % 8) } as CSSProperties} />
            ))}
          </div>
          <div className={estilos.girado}>
            <p className={estilos.trofeo} aria-hidden="true">
              🏆
            </p>
            <p className={estilos.ganador}>¡Gana J{mesa.turno + 1}!</p>
            <p>{nombreDe(mesa.turno)}</p>
            {marcador}
            <button type="button" className="principal" onClick={alRepetir}>
              Otra partida
            </button>
            <div className={estilos.controles}>
              {botonNoVale}
              <button type="button" onClick={alSalir}>
                Salir
              </button>
            </div>
          </div>
        </Capa>
      )}

      {(pausado || saliendo) && (
        <Capa clase={estilos.pausa!} nombre="Pausa">
          <p className={estilos.ganador}>Pausa</p>
          {botonSonido}
          <button type="button" className="principal" autoFocus onClick={reanudar}>
            Seguir
          </button>
          {saliendo ? (
            <span className="fila" role="group" aria-label="¿Salir de la partida?">
              <span>¿Salir de la partida? Se pierde el marcador.</span>
              <button type="button" className="peligro" onClick={alSalir}>
                Sí, salir
              </button>
              <button type="button" onClick={reanudar}>
                No
              </button>
            </span>
          ) : (
            <Confirmar etiqueta="Salir" pregunta="¿Salir de la partida?" alConfirmar={alSalir} />
          )}
        </Capa>
      )}
    </main>
  );
}

/** Pantalla completa sobre la ruleta. Lo de debajo no recibe toques ni foco. */
function Capa({ clase, nombre, children }: { clase: string; nombre: string; children: ReactNode }) {
  const capa = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const hermanos = [...capa.current!.parentElement!.children].filter(
      (e): e is HTMLElement => e instanceof HTMLElement && e !== capa.current && !e.matches('[role="status"], .oculto'),
    );
    const antes = hermanos.map((e) => e.inert);
    hermanos.forEach((e) => (e.inert = true));
    return () => hermanos.forEach((e, i) => (e.inert = antes[i]!));
  }, []);
  return (
    <div ref={capa} className={`${estilos.capa} ${clase}`} role="group" aria-label={nombre}>
      {children}
    </div>
  );
}
