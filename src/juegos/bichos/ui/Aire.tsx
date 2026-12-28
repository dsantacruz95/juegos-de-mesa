// Lo de la expansión que se queda a la vista mientras dura: la carta en el aire hacia su objetivo, las
// burbujas de quien se protegió y el cafecito. Sale de lo que es público: se ve igual tenga quien tenga la Burbuja.
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { Carta } from '../arte/Carta';
import { NEON } from '../arte/pincel';
import { cartaDe, type CartaId, type Objetivo } from '../motor';
import type { VistaBichos } from '../red/mensajes';
import { ANCHA } from './efectos';
import * as sonido from './sonido';
import estilos from './Vuelos.module.css';

const TICTAC_MS = 500;
/** Lo que dura la ventana, en tics. */
const TICS = 10;
/** De sobra: la ventana tapa los primeros y la estela se ve al salir de ella. */
const PUNTOS = 14;

interface Caja {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface Sitios {
  carta: Caja | null;
  origen: Caja | null;
  blancos: Caja[];
  burbujas: [string, Caja][];
  cafe: Caja | null;
}

const NADA: Sitios = { carta: null, origen: null, blancos: [], burbujas: [], cafe: null };

const ancla = (nombre: string): Caja | null => {
  const r = document.querySelector(`[data-ancla="${nombre}"]`)?.getBoundingClientRect();
  return r && r.width && r.height ? { x: r.x, y: r.y, w: r.width, h: r.height } : null;
};
const centro = (c: Caja) => ({ x: c.x + c.w / 2, y: c.y + c.h / 2 });
const caja = (cx: number, cy: number, w: number, h = w): Caja => ({ x: cx - w / 2, y: cy - h / 2, w, h });
const estilo = (c: Caja): CSSProperties => ({ left: c.x, top: c.y, width: c.w, height: c.h });

/** El guante y el estornudo alcanzan a varios: la carta sigue en el aire aunque alguien se proteja. */
const aVarios = (id: CartaId) => {
  const c = cartaDe(id);
  return c.tipo === 'tratamiento' && (c.cual === 'guante' || c.cual === 'contagio');
};

/** Contra qué va la carta. Sin objetivo (el guante), contra todos los demás. */
function blancosDe(estado: VistaBichos, autor: string, objetivo: Objetivo | undefined): (Caja | null)[] {
  const puestos = estado.partida!.puestos;
  const organo = (id: CartaId) =>
    ancla(`organo:${id}`) ?? ancla(`cuerpo:${puestos.find((p) => p.cuerpo.some((pila) => pila[0] === id))?.id}`);
  if (!objetivo) return puestos.filter((p) => p.id !== autor).map((p) => ancla(`mano:${p.id}`) ?? ancla(`cuerpo:${p.id}`));
  if ('organo' in objetivo) return [organo(objetivo.organo)];
  if ('organos' in objetivo) return objetivo.organos.map(organo);
  if ('jugador' in objetivo) return [ancla(`cuerpo:${objetivo.jugador}`)];
  return objetivo.reparto.map(([, id]) => organo(id));
}

function medir(estado: VistaBichos): Sitios {
  const p = estado.partida;
  if (!p || p.fase !== 'turno') return NADA;
  const ancha = matchMedia(ANCHA).matches;
  const sitios: Sitios = { ...NADA };
  const cuerpo = (id: string) => ancla(`cuerpo:${id}`) ?? ancla(`mano:${id}`);
  if (p.aire) {
    const { jugadorId, objetivo, frenaron, carta } = p.aire;
    // La ventana le guarda un hueco, del ancho de la carta.
    const medio = ancla(ancha ? 'centro' : 'franja') ?? caja(innerWidth / 2, innerHeight * 0.45, ancha ? 130 : 66);
    const m = centro(medio);
    const w = medio.w;
    // Frenada una que va contra uno solo, ya salió despedida.
    if (!frenaron.length || aVarios(carta)) {
      sitios.carta = caja(m.x, m.y, w, w * 1.24);
      sitios.origen = ancla(`mano:${jugadorId}`) ?? cuerpo(jugadorId);
      sitios.blancos = blancosDe(estado, jugadorId, objetivo).filter((c) => c !== null);
    }
    sitios.burbujas = frenaron.flatMap((id) => {
      const c = cuerpo(id);
      if (!c) return [];
      return [[id, caja(centro(c).x, centro(c).y, c.w + 10, c.h + 14)] as [string, Caja]];
    });
  }
  if (p.paso?.tipo === 'extra' && p.turno) sitios.cafe = cuerpo(p.turno.jugadorId);
  return sitios;
}

export function Aire({ estado, yaFlotaba }: { estado: VistaBichos; yaFlotaba?: CartaId }) {
  const p = estado.partida;
  const aire = p?.fase === 'turno' ? p.aire : null;
  const [sitios, poner] = useState(NADA);
  const [vuelta, remedir] = useState(0);
  const haySitios = !!aire || p?.paso?.tipo === 'extra';

  useLayoutEffect(() => poner(medir(estado)), [estado, vuelta]);

  // La pantalla puede moverse mientras tanto: otro tamaño o la lista de rivales desplazada.
  useEffect(() => {
    if (!haySitios) return;
    const otraVez = () => remedir((n) => n + 1);
    addEventListener('resize', otraVez);
    addEventListener('scroll', otraVez, true);
    return () => {
      removeEventListener('resize', otraVez);
      removeEventListener('scroll', otraVez, true);
    };
  }, [haySitios]);

  // El tictac suena igual en todas las pantallas y sube hasta que la carta cae.
  useEffect(() => {
    if (!aire) return;
    let paso = 0;
    const tic = () => {
      if (!document.hidden) sonido.tictac(paso);
      if (++paso >= TICS) clearInterval(id);
    };
    const id = setInterval(tic, TICTAC_MS);
    tic();
    return () => clearInterval(id);
  }, [aire?.carta, !!aire]);

  if (!haySitios || sitios === NADA) return null;
  const datos = aire && cartaDe(aire.carta);
  const tono = !datos || datos.tipo === 'tratamiento' ? '#ff3bd4' : NEON[datos.color];
  const { carta, origen, blancos, burbujas, cafe } = sitios;

  return (
    <>
      <div className={estilos.capa} aria-hidden="true" style={{ '--color': tono } as CSSProperties}>
        {carta &&
          aire &&
          blancos.map((blanco, i) => {
            const de = centro(carta);
            const a = centro(blanco);
            // Un arco de puntos que corren hacia el objetivo.
            const alto = Math.min(de.y, a.y) - 40;
            const lado = Math.min(110, Math.max(36, Math.min(blanco.w, blanco.h) * 0.9));
            return (
              <span key={i} data-estela="">
                {Array.from({ length: PUNTOS }, (_, k) => {
                  const t = (k + 1) / (PUNTOS + 1);
                  const punto = (x0: number, x1: number, x2: number) => (1 - t) ** 2 * x0 + 2 * (1 - t) * t * x1 + t * t * x2;
                  const r = 4 + k * 0.6;
                  const x = punto(de.x, (de.x + a.x) / 2, a.x);
                  const y = punto(de.y, alto, a.y);
                  return (
                    <span
                      key={k}
                      className={`${estilos.fijo} ${estilos.punto}`}
                      style={{ ...estilo(caja(x, y, r)), animationDelay: `${k * 0.065}s` }}
                    />
                  );
                })}
                <span className={`${estilos.fijo} ${estilos.mira}`} style={estilo(caja(a.x, a.y, lado))} />
              </span>
            );
          })}
        {burbujas.map(([id, c]) => (
          <span key={id} className={`${estilos.fijo} ${estilos.burbuja}`} style={estilo(c)} data-burbuja={id} />
        ))}
        {cafe && <Cafe en={cafe} />}
      </div>
      {carta && aire && (
        <div className={`${estilos.capa} ${estilos.encima}`} aria-hidden="true" style={{ '--color': tono } as CSSProperties}>
          <Flotante key={`${aire.jugadorId}-${aire.carta}`} id={aire.carta} en={carta} desde={aire.carta === yaFlotaba ? null : origen} />
        </div>
      )}
    </>
  );
}

/** La carta amenazando en el aire. Con `desde`, primero despega de allí. */
function Flotante({ id, en, desde }: { id: CartaId; en: Caja; desde: Caja | null }) {
  const nodo = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    if (!desde || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const de = centro(desde);
    const a = centro(en);
    const vuelo = nodo.current!.animate(
      [
        { opacity: 0, transform: `translate(${de.x - a.x}px, ${de.y - a.y}px) rotate(-25deg) scale(0.3)` },
        { opacity: 1, offset: 0.7, transform: 'translate(0px, -12px) rotate(6deg) scale(1.2)' },
        { opacity: 1, transform: 'translate(0px, 0px) rotate(0deg) scale(1)' },
      ],
      { duration: 500, easing: 'ease-out' },
    );
    return () => vuelo.cancel();
  }, []);
  return (
    <span ref={nodo} className={estilos.fijo} style={estilo(en)} data-ancla="aire">
      <span className={estilos.tiembla} style={{ display: 'block', '--ancho': `${en.w}px` } as CSSProperties}>
        <Carta carta={id} />
      </span>
    </span>
  );
}

/** Todo va acelerado: el cuerpo late, la taza vibra y saltan destellos. */
function Cafe({ en }: { en: Caja }) {
  const lado = Math.min(84, Math.max(38, en.h * 0.6));
  const taza = caja(Math.min(innerWidth - lado / 2 - 2, en.x + en.w - lado * 0.3), en.y + en.h / 2, lado);
  const brillos = [
    [0.08, 0],
    [0.35, 1],
    [0.62, 0],
    [0.9, 1],
    [0, 0.6],
    [1, 0.2],
  ] as const;
  return (
    <span data-cafe="">
      <span className={`${estilos.fijo} ${estilos.acelerado}`} style={estilo(en)} />
      {brillos.map(([x, y], i) => (
        <span key={i} className={`${estilos.fijo} ${estilos.destello}`} style={{ ...estilo(caja(en.x + en.w * x, en.y + en.h * y, lado * 0.3)), animationDelay: `${(i * 0.23) % 0.7}s` }} />
      ))}
      <span className={estilos.fijo} style={estilo(taza)}>
        {[0.2, 0.42, 0.62].map((x, i) => (
          <span key={x} className={`${estilos.fijo} ${estilos.vapor}`} style={{ left: `${x * 100}%`, top: '-30%', animationDelay: `${i * 0.27}s` }} />
        ))}
        <span className={`${estilos.fijo} ${estilos.taza}`} style={{ inset: 0 }}>
          <svg viewBox="0 0 100 100">
            <use href="#bx-cafecito" width="100" height="100" />
          </svg>
        </span>
      </span>
    </span>
  );
}
