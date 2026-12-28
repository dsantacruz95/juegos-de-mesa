// Qué se ve volar con cada suceso. Son datos: quien los anima es `Vuelos`.
import type { CSSProperties, ReactNode } from 'react';
import { Carta, dibujoDe, Reverso } from '../arte/Carta';
import { Organo } from '../arte/Organo';
import { NEON } from '../arte/pincel';
import { cartaDe, colorDe, TOTAL_CARTAS, type Carta as DatosCarta, type CartaId, type Pila, type Suceso } from '../motor';
import type { VistaBichos } from '../red/mensajes';
import { ANCHA } from './efectos';
import * as sonido from './sonido';
import estilos from './Vuelos.module.css';

export interface Caja {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Algo que aparece, se mueve y desaparece solo. */
export interface Pieza {
  tipo: string;
  caja: Caja;
  contenido?: ReactNode;
  clase?: string;
  estilo?: CSSProperties;
  cuadros: Keyframe[];
  ms: number;
  espera?: number;
  /** Cómo gira lo de dentro mientras la pieza viaja. */
  giro?: Keyframe[];
  curva?: string;
  /** Se ve desde antes de que le toque moverse. */
  antes?: boolean;
  alLlegar?: () => void;
}

/** Una animación sobre algo que ya está en la mesa. */
export interface Real {
  el: Element;
  cuadros: Keyframe[];
  opciones: KeyframeAnimationOptions;
}

export interface Plan {
  id: number;
  tipo: string;
  piezas: Pieza[];
  reales: Real[];
}

export interface Foto {
  cajas: Map<string, Caja>;
  estado: VistaBichos;
}

export interface Escenario {
  antes: Foto;
  ahora: Foto;
  elementos: Map<string, Element>;
  yo: string | null;
  ancha: boolean;
}

const SUAVE = 'cubic-bezier(0.45, 0, 0.25, 1)';
const SALE = 'cubic-bezier(0.15, 0.8, 0.3, 1)';

const centro = (c: Caja) => ({ x: c.x + c.w / 2, y: c.y + c.h / 2 });
const caja = (cx: number, cy: number, w: number, h = w): Caja => ({ x: cx - w / 2, y: cy - h / 2, w, h });

/** El transform que lleva una pieza puesta en `base` a estar centrada en `sitio`. */
function hacia(base: Caja, sitio: Caja, extra = '', escala = 1): string {
  const a = centro(base);
  const b = centro(sitio);
  return `translate(${b.x - a.x}px, ${b.y - a.y}px) ${extra} scale(${escala})`;
}

/** Vuelo en arco de una caja a otra, con la pieza puesta en la de llegada. Con `comba` -1 baja en vez de subir. */
function arco(de: Caja, a: Caja, giro: number, escalaDe: number, escalaA = 1, comba = 1): Keyframe[] {
  const d = centro(de);
  const h = centro(a);
  const alto = Math.min(140, Math.hypot(h.x - d.x, h.y - d.y) * 0.3 + 24);
  const medio = caja((d.x + h.x) / 2, Math.min(innerHeight - 40, Math.max(40, (d.y + h.y) / 2 - alto * comba)), 0);
  return [
    { offset: 0, opacity: 1, transform: hacia(a, de, 'rotate(0deg)', escalaDe) },
    { offset: 0.5, opacity: 1, transform: hacia(a, medio, `rotate(${giro}deg)`, (escalaDe + escalaA) * 0.6) },
    { offset: 1, opacity: 1, transform: hacia(a, a, 'rotate(0deg)', escalaA) },
  ];
}

/** La pila de un órgano en un cuadro, y de quién es. */
function buscar(estado: VistaBichos, organo: CartaId): { pila: Pila; dueno: string } | null {
  for (const p of estado.partida?.puestos ?? []) {
    const pila = p.cuerpo.find((x) => x[0] === organo);
    if (pila) return { pila, dueno: p.id };
  }
  return null;
}

/** Una carta cualquiera de ese tipo: solo sirve para dibujarla, todas son iguales. */
function muestra(vale: (c: DatosCarta) => boolean): CartaId {
  for (let i = 0; i < TOTAL_CARTAS; i++) if (vale(cartaDe(i))) return i as CartaId;
  return 0 as CartaId;
}

/** La carta que se jugó, que es pública. */
function cartaJugada(s: Suceso, e: Escenario): CartaId | null {
  // Si estaba en el aire o buscando otro objetivo, es exactamente esa.
  const previa = e.antes.estado.partida;
  if (previa?.aire && 'jugadorId' in s && previa.aire.jugadorId === s.jugadorId) return previa.aire.carta;
  if (previa?.paso?.tipo === 'redirige') return previa.paso.carta;
  switch (s.tipo) {
    case 'organo':
      return s.organo;
    case 'viti':
      return muestra((c) => c.tipo === 'tratamiento' && c.cual === 'viti');
    case 'bicho':
    case 'medicina': {
      const tipo = s.tipo;
      const ahora = buscar(e.ahora.estado, s.organo)?.pila;
      const arriba = e.ahora.estado.partida?.descarte.arriba ?? null;
      const puesta = ahora?.slice(1).findLast((c) => cartaDe(c).tipo === tipo);
      if (puesta !== undefined) return puesta;
      // Si ya no está encima del órgano, fue al descarte; y si tampoco se ve, vale el color del órgano.
      const color = arriba !== null && cartaDe(arriba).tipo === tipo ? colorDe(arriba) : colorDe(s.organo);
      return muestra((c) => c.tipo === tipo && c.color === color && !!c.fuerte === !!s.fuerte);
    }
    case 'ladron':
    case 'trasplante':
    case 'error':
    case 'contagio':
    case 'guante':
    case 'frasco':
    case 'cafecito':
    case 'trueque': {
      const cual = s.tipo;
      return muestra((c) => c.tipo === 'tratamiento' && c.cual === cual);
    }
    default:
      return null;
  }
}

/** El sitio de un órgano: el ancla puede traer debajo su estado escrito. */
function cajaOrgano(c: Caja): Caja {
  const w = Math.min(c.w, (c.h * 6) / 7);
  return { x: c.x + (c.w - w) / 2, y: c.y, w, h: (w * 7) / 6 };
}

function dibujoOrgano(pila: readonly CartaId[], w: number) {
  return (
    <span style={{ '--ancho': `${w}px` } as CSSProperties}>
      <Organo pila={pila} mini={w < 34} />
    </span>
  );
}

const carta = (id: CartaId, w: number) => (
  <span style={{ '--ancho': `${w}px` } as CSSProperties}>
    <Carta carta={id} />
  </span>
);
const reverso = (w: number) => (
  <span style={{ '--ancho': `${w}px` } as CSSProperties}>
    <Reverso />
  </span>
);

const color = (c: string) => ({ '--color': c }) as CSSProperties;

// --- Efectos sueltos, todos centrados en un sitio ---

/** Gotas, chispas o cruces que salen en todas direcciones. */
function estallido(c: Caja, clase: string, tono: string, n: number, t: number, lado: number, lejos: number): Pieza[] {
  const { x, y } = centro(c);
  return Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2 + 0.4;
    const r = lejos * (0.75 + ((i * 7) % 5) / 10);
    const l = lado * (0.7 + ((i * 3) % 4) / 6);
    const giro = `rotate(${(a * 180) / Math.PI + 45}deg)`;
    return {
      tipo: clase,
      caja: caja(x, y, l),
      clase: estilos[clase],
      estilo: color(tono),
      cuadros: [
        { opacity: 1, transform: `translate(0,0) ${giro} scale(0.3)` },
        { opacity: 1, offset: 0.55, transform: `translate(${Math.cos(a) * r}px, ${Math.sin(a) * r}px) ${giro} scale(1.2)` },
        { opacity: 0, transform: `translate(${Math.cos(a) * r * 1.15}px, ${Math.sin(a) * r + lado}px) ${giro} scale(0.4)` },
      ],
      ms: 620,
      espera: t,
      curva: SALE,
    };
  });
}

function onda(c: Caja, tono: string, t: number, escala = 2.2): Pieza {
  const { x, y } = centro(c);
  return {
    tipo: 'onda',
    caja: caja(x, y, c.w),
    clase: estilos.onda,
    estilo: color(tono),
    cuadros: [
      { opacity: 1, transform: 'scale(0.3)' },
      { opacity: 0, transform: `scale(${escala})` },
    ],
    ms: 550,
    espera: t,
    curva: SALE,
  };
}

function fogonazo(c: Caja, tono: string, t: number): Pieza {
  const { x, y } = centro(c);
  return {
    tipo: 'fogonazo',
    caja: caja(x, y, c.w * 1.8),
    clase: estilos.fogonazo,
    estilo: color(tono),
    cuadros: [
      { opacity: 0, transform: 'scale(0.4)' },
      { opacity: 0.95, offset: 0.3, transform: 'scale(1)' },
      { opacity: 0, transform: 'scale(1.25)' },
    ],
    ms: 420,
    espera: t,
  };
}

function cruces(c: Caja, t: number): Pieza[] {
  const { x, y } = centro(c);
  return [-0.38, 0.34, -0.05, 0.42, -0.3].map((dx, i) => ({
    tipo: 'cruz',
    caja: caja(x + dx * c.w, y + (i % 2 ? 0.25 : 0.05) * c.h, c.w * 0.35),
    clase: estilos.cruz,
    estilo: { fontSize: c.w * (i % 2 ? 0.3 : 0.4) },
    contenido: '✚',
    cuadros: [
      { opacity: 0, transform: 'translateY(0) scale(0.3)' },
      { opacity: 1, offset: 0.25, transform: `translateY(${-c.h * 0.2}px) scale(1.15)` },
      { opacity: 0, transform: `translateY(${-c.h * 0.95}px) scale(0.8)` },
    ],
    ms: 700,
    espera: t + i * 80,
    curva: SALE,
  }));
}

/** El anillo de la vacuna que se cierra girando, o que se parte en dos. */
function anillo(c: Caja, tono: string, t: number, rompe: boolean): Pieza[] {
  const { x, y } = centro(c);
  const sitio = caja(x, y - c.h * 0.04, c.w * 1.3);
  const dibujo = (d: string) => (
    <svg className={estilos.anillo} viewBox="0 0 100 100">
      <path d={d} />
    </svg>
  );
  if (!rompe) {
    return [
      {
        tipo: 'anillo',
        caja: sitio,
        contenido: dibujo('M50 4a46 46 0 1 1-32 13'),
        estilo: color(tono),
        cuadros: [
          { opacity: 0, transform: 'scale(2.4) rotate(-220deg)' },
          { opacity: 1, offset: 0.55, transform: 'scale(0.92) rotate(0deg)' },
          { opacity: 1, offset: 0.75, transform: 'scale(1.1) rotate(40deg)' },
          { opacity: 0, transform: 'scale(1) rotate(80deg)' },
        ],
        ms: 750,
        espera: t,
        curva: SALE,
      },
    ];
  }
  return [-1, 1].map((lado) => ({
    tipo: 'anillo-roto',
    caja: sitio,
    contenido: dibujo(lado < 0 ? 'M50 4A46 46 0 0 0 50 96' : 'M50 4A46 46 0 0 1 50 96'),
    estilo: color(tono),
    cuadros: [
      { opacity: 1, transform: 'translate(0,0) rotate(0deg)' },
      { opacity: 1, offset: 0.2, transform: `translate(${lado * 4}px, 0) rotate(0deg) scale(1.12)` },
      { opacity: 0, transform: `translate(${lado * c.w * 0.75}px, ${c.h * 0.45}px) rotate(${lado * 70}deg) scale(0.85)` },
    ],
    ms: 700,
    espera: t,
    curva: SALE,
  }));
}

function escudo(c: Caja, tono: string, t: number): Pieza {
  const { x, y } = centro(c);
  return {
    tipo: 'escudo',
    caja: caja(x, y, c.w * 1.15),
    contenido: (
      <svg className={estilos.escudo} viewBox="0 0 100 100">
        <path d="M50 4L90 18v28c0 24-18 40-40 50C28 86 10 70 10 46V18Z" />
        <path d="M30 50l14 14l28-30" />
      </svg>
    ),
    estilo: color(tono),
    cuadros: [
      { opacity: 0, transform: 'scale(2.2)' },
      { opacity: 1, offset: 0.3, transform: 'scale(0.9)' },
      { opacity: 1, offset: 0.45, transform: 'scale(1.08)' },
      { opacity: 1, offset: 0.7, transform: 'scale(1)' },
      { opacity: 0, transform: 'scale(1.5)' },
    ],
    ms: 900,
    espera: t,
  };
}

/** El órgano en seis porciones que salen disparadas. */
function pedazos(c: Caja, pila: Pila, t: number): Pieza[] {
  return Array.from({ length: 6 }, (_, i) => {
    const a = ((i + 0.5) / 6) * Math.PI * 2;
    const punto = (k: number) => {
      const b = (k / 6) * Math.PI * 2;
      return `${50 + Math.cos(b) * 90}% ${50 + Math.sin(b) * 90}%`;
    };
    return {
      tipo: 'pedazo',
      caja: c,
      contenido: dibujoOrgano(pila, c.w),
      estilo: { clipPath: `polygon(50% 50%, ${punto(i)}, ${punto(i + 1)})` },
      cuadros: [
        { opacity: 1, transform: 'translate(0,0) rotate(0deg)' },
        { opacity: 1, offset: 0.5, transform: `translate(${Math.cos(a) * c.w * 0.8}px, ${Math.sin(a) * c.h * 0.6}px) rotate(${(i % 2 ? 1 : -1) * 80}deg)` },
        { opacity: 0, transform: `translate(${Math.cos(a) * c.w * 1.1}px, ${Math.sin(a) * c.h * 0.7 + c.h * 0.8}px) rotate(${(i % 2 ? 1 : -1) * 190}deg) scale(0.6)` },
      ],
      ms: 800,
      espera: t,
      curva: SALE,
    };
  });
}

/** La partida en el celular, que se reconoce por su franja. */
const enCelular = (e: Escenario) => !e.ancha && e.ahora.cajas.has('franja');

/** En el celular los órganos ajenos son chicos: el golpe se dibuja algo más grande para que se vea. */
function golpeEn(e: Escenario, c: Caja): Caja {
  if (!enCelular(e) || c.w >= 54) return c;
  return caja(centro(c).x, centro(c).y, 54, 63);
}

/** El órgano como estaba, quieto y temblando hasta que le llega la carta. */
function fantasma(c: Caja, pila: Pila, t: number): Pieza {
  return {
    tipo: 'fantasma',
    caja: c,
    contenido: dibujoOrgano(pila, c.w),
    antes: false,
    cuadros: [
      { opacity: 1, transform: 'none' },
      { opacity: 1, offset: 0.72, transform: 'none' },
      { opacity: 1, offset: 0.86, transform: 'scale(1.08) rotate(-4deg)' },
      { opacity: 1, transform: 'scale(0.94) rotate(3deg)' },
    ],
    ms: t,
  };
}

/** Lo de la mesa no se ve hasta que llega lo que viaja hacia allí. */
const oculto = (el: Element, ms: number): Real => ({ el, cuadros: [{ opacity: 0 }, { opacity: 0 }], opciones: { duration: ms } });

const temblor = (el: Element, t: number, fuerza = 7): Real => ({
  el,
  cuadros: [0, 1, -1, 0.7, -0.7, 0.4, -0.2, 0].map((k) => ({ transform: `translateX(${k * fuerza}px) rotate(${k * 6}deg)` })),
  opciones: { duration: 520, delay: t, composite: 'add' },
});

const brinco = (el: Element, t: number, escala = 1.25): Real => ({
  el,
  cuadros: [
    { transform: 'scale(1)' },
    { offset: 0.35, transform: `scale(${escala}, ${escala * 0.92})` },
    { offset: 0.65, transform: 'scale(0.94, 1.05)' },
    { transform: 'scale(1)' },
  ],
  opciones: { duration: 480, delay: t, composite: 'add', easing: 'ease-out' },
});

// --- Las jugadas ---

/** Cuándo llega la jugada a su sitio. */
interface Tiempos {
  impacto: number;
}

/**
 * La carta sale de quien juega, se planta en el centro el tiempo de leerla y viaja al objetivo.
 */
function lanzamiento(e: Escenario, de: Caja | null, id: CartaId, destino: Caja | null): [Pieza[], Tiempos] {
  const medio = e.ahora.cajas.get(e.ancha ? 'centro' : 'franja');
  if (!de || (!medio && !destino)) return [[], { impacto: 0 }];
  if (e.ancha) sonido.soplo();
  const golpe = e.ancha ? sonido.caer : undefined;
  const origen = caja(centro(de).x, centro(de).y, 0);

  // Sin sitio donde plantarse (un tablero angosto), va directa y pequeña.
  if (!medio) {
    const sitio = caja(centro(destino!).x, centro(destino!).y, 56, 70);
    return [
      [{ tipo: 'carta', caja: sitio, contenido: carta(id, 56), cuadros: arco(origen, sitio, 12, 0.5, 0.45), ms: 380, curva: SUAVE, alLlegar: golpe }],
      { impacto: 380 },
    ];
  }

  // En el celular se planta en la franja, sin llegar a mi mano.
  const w = e.ancha ? Math.round(Math.min(200, Math.max(110, Math.min(innerWidth, innerHeight) * 0.22))) : 110;
  const h = w * 1.24;
  const m = centro(medio);
  const mano = e.ancha || !e.yo ? undefined : e.ahora.cajas.get(`mano:${e.yo}`);
  const suelo = mano && mano.y > h ? mano.y : innerHeight;
  const grande = caja(
    Math.min(innerWidth - w / 2 - 8, Math.max(w / 2 + 8, m.x)),
    Math.min(suelo - h / 2 - 8, Math.max(h / 2 + 8, m.y)),
    w,
    h,
  );
  const [pasa, ms] = e.ancha ? [1.14, 1150] : [1.06, 1300];
  const fin = destino ?? grande;
  const llega: Keyframe = destino
    ? { opacity: 0.9, transform: hacia(grande, fin, 'rotate(0deg)', Math.min(0.55, (fin.w * 0.8) / w)) }
    : { opacity: 0, transform: hacia(grande, grande, 'rotate(0deg)', e.ancha ? 1.25 : 1.08) };
  return [
    [
      {
        tipo: 'carta',
        caja: grande,
        contenido: carta(id, w),
        cuadros: [
          { offset: 0, opacity: 0.2, transform: hacia(grande, origen, 'rotate(-18deg)', 0.25), easing: 'cubic-bezier(0.3, -0.35, 0.5, 1)' },
          { offset: 0.27, opacity: 1, transform: hacia(grande, grande, 'rotate(4deg)', pasa), easing: 'ease-out' },
          { offset: 0.37, opacity: 1, transform: hacia(grande, grande, 'rotate(-1deg)', 0.97) },
          { offset: 0.45, opacity: 1, transform: hacia(grande, grande, 'rotate(0deg)', 1) },
          { offset: e.ancha ? 0.66 : 0.76, opacity: 1, transform: hacia(grande, grande, 'rotate(0deg)', 1.03), easing: 'cubic-bezier(0.6, -0.25, 0.8, 0.5)' },
          { offset: 1, ...llega },
        ],
        ms,
        curva: 'linear',
        alLlegar: golpe,
      },
    ],
    { impacto: ms - 20 },
  ];
}

/** La carta que flotaba toma impulso y golpea desde donde está. */
function golpeDesdeElAire(e: Escenario, de: Caja, id: CartaId, destino: Caja | null): [Pieza[], Tiempos] {
  const quieta = 'translate(0px, 0px) rotate(0deg) scale(1)';
  const ms = destino ? 520 : 650;
  return [
    [
      {
        tipo: 'carta',
        caja: de,
        contenido: carta(id, de.w),
        cuadros: destino
          ? [
              { opacity: 1, transform: quieta },
              { opacity: 1, offset: 0.4, transform: 'translate(0px, -14px) rotate(-12deg) scale(1.22)', easing: 'cubic-bezier(0.7, 0, 0.9, 0.5)' },
              { opacity: 0.9, transform: hacia(de, destino, 'rotate(10deg)', Math.min(0.55, (destino.w * 0.8) / de.w)) },
            ]
          : [
              { opacity: 1, transform: quieta },
              { opacity: 1, offset: 0.4, transform: 'translate(0px, 0px) rotate(-6deg) scale(1.35)' },
              { opacity: 0, transform: 'translate(0px, 0px) rotate(0deg) scale(1.7)' },
            ],
        ms,
        alLlegar: e.ancha ? sonido.caer : undefined,
      },
    ],
    { impacto: ms - 20 },
  ];
}

/** Cartas boca abajo de un sitio a otro, una detrás de otra. */
function reversos(e: Escenario, de: Caja, a: Caja, n: number, t: number): Pieza[] {
  const w = e.ancha ? 64 : 34;
  return Array.from({ length: Math.min(3, n) }, (_, i) => {
    const sitio = caja(centro(a).x, centro(a).y, w, w * 1.24);
    return {
      tipo: 'reverso',
      caja: sitio,
      contenido: reverso(w),
      cuadros: arco(caja(centro(de).x + (i - 1) * 8, centro(de).y, 0), sitio, (i - 1) * 25 + 10, 0.7, 0.7),
      ms: e.ancha ? 560 : 380,
      espera: t + i * 110,
      curva: SUAVE,
    };
  });
}

/** Lo robado del mazo: a mi mano se da vuelta; a la ajena, siempre boca abajo. */
function robo(e: Escenario, jugador: string, robadas: number, t: number): [Pieza[], Real[]] {
  const mazo = e.ahora.cajas.get('mazo');
  const mano = e.ahora.cajas.get(`mano:${jugador}`);
  if (!mazo || !mano) return [[], []];
  if (jugador !== e.yo) return [reversos(e, mazo, mano, robadas, t), []];

  const antes = new Set(e.antes.estado.mano);
  const piezas: Pieza[] = [];
  const reales: Real[] = [];
  const raiz = e.elementos.get(`mano:${jugador}`);
  for (const [i, id] of (e.ahora.estado.mano ?? []).filter((c) => !antes.has(c)).entries()) {
    const boton = raiz?.querySelector(`[data-carta="${id}"]`);
    if (!boton) continue;
    const r = boton.getBoundingClientRect();
    const w = Math.min(r.width, 200);
    const sitio = caja(r.x + r.width / 2, r.y + r.height / 2, w, w * 1.24);
    const espera = t + i * 140;
    const ms = e.ancha ? 700 : 440;
    piezas.push({
      tipo: 'robo',
      caja: sitio,
      contenido: (
        <span className={estilos.volteo} data-volteo="">
          {reverso(w)}
          {carta(id, w)}
        </span>
      ),
      cuadros: [
        { offset: 0, opacity: 1, transform: hacia(sitio, mazo, '', 0.45) },
        { offset: 0.45, opacity: 1, transform: `translate(0, ${-w * 0.45}px) scale(1.08)` },
        { offset: 0.8, opacity: 1, transform: `translate(0, ${-w * 0.12}px) scale(1.08)` },
        { offset: 1, opacity: 1, transform: 'none' },
      ],
      giro: [0, 20, 180, 180].map((grados, k) => ({ offset: [0, 0.45, 0.8, 1][k], transform: `perspective(700px) rotateY(${grados}deg)` })),
      ms,
      espera,
      curva: SUAVE,
    });
    reales.push(oculto(boton, espera + ms));
  }
  return [piezas, reales];
}

/** Los órganos que cambiaron de cuerpo vuelan de donde estaban a donde están. */
function mudanzas(e: Escenario, organos: CartaId[], t: number): [Pieza[], Real[]] {
  const piezas: Pieza[] = [];
  const reales: Real[] = [];
  const ms = e.ancha ? 700 : 450;
  organos.forEach((id, i) => {
    const de = e.antes.cajas.get(`organo:${id}`);
    const a = e.ahora.cajas.get(`organo:${id}`);
    const pila = buscar(e.ahora.estado, id)?.pila;
    const el = e.elementos.get(`organo:${id}`);
    if (!de || !a || !pila || !el) return;
    const origen = cajaOrgano(de);
    const sitio = cajaOrgano(a);
    const espera = t + i * 60;
    piezas.push({
      tipo: 'mudanza',
      caja: sitio,
      contenido: dibujoOrgano(pila, sitio.w),
      cuadros: arco(origen, sitio, i % 2 ? -16 : 16, origen.w / sitio.w, 1, i % 2 ? -1 : 1),
      ms,
      espera,
      antes: true,
      curva: 'cubic-bezier(0.5, -0.2, 0.4, 1.2)',
    });
    piezas.push(onda(sitio, NEON.multi, espera + ms - 40, 1.6));
    reales.push(oculto(el, espera + ms), brinco(el, espera + ms));
  });
  return [piezas, reales];
}

const dibujo = (id: string) => (
  <svg width="100%" height="100%" viewBox="0 0 100 100" overflow="visible">
    <use href={`#${id}`} width="100" height="100" />
  </svg>
);

/** Viti en grande: sonríe, bosteza, se queda dormido y se va a su sitio. */
function dormirse(e: Escenario, t: number): Pieza[] {
  const menor = Math.min(innerWidth, innerHeight);
  const lado = e.ancha ? Math.min(340, menor * 0.42) : Math.min(190, menor * 0.46);
  // En el celular, sobre la franja: no llega a mi mano.
  const franja = e.ancha ? undefined : e.ahora.cajas.get('franja');
  const sitio = franja
    ? caja(centro(franja).x, Math.max(lado * 0.8, franja.y + franja.h - lado / 2 - 24), lado)
    : caja(innerWidth / 2, innerHeight * 0.44, lado);
  const cama = e.ahora.cajas.get('siesta');
  const quieto = 'translate(0, 0) scale(1)';
  const cara = (id: string, ms: number, espera: number, cuadros: Keyframe[]): Pieza => ({
    tipo: id,
    caja: sitio,
    contenido: dibujo(id),
    cuadros,
    ms,
    espera: t + espera,
  });
  return [
    cara('bx-viti', 900, 0, [
      { opacity: 0, transform: 'scale(0.3) rotate(-12deg)' },
      { opacity: 1, offset: 0.3, transform: 'scale(1.12) rotate(4deg)' },
      { opacity: 1, offset: 0.45, transform: quieto },
      { opacity: 1, offset: 0.85, transform: 'scale(1.03)' },
      { opacity: 0, transform: 'scale(1.03)' },
    ]),
    cara('bx-viti-bosteza', 1000, 760, [
      { opacity: 0, transform: 'scale(1.03)' },
      { opacity: 1, offset: 0.14, transform: quieto },
      { opacity: 1, offset: 0.55, transform: 'translateY(-5%) scale(1.06, 1.18)' },
      { opacity: 1, offset: 0.85, transform: 'scale(1.1, 0.94)' },
      { opacity: 0, transform: quieto },
    ]),
    cara('bx-viti-duerme', 1500, 1620, [
      { opacity: 0, transform: quieto },
      { opacity: 1, offset: 0.12, transform: quieto },
      { opacity: 1, offset: 0.4, transform: 'translateY(3%) rotate(9deg) scale(1.02)' },
      { opacity: 1, offset: 0.65, transform: 'rotate(7deg) scale(0.98)' },
      cama ? { opacity: 0.4, transform: hacia(sitio, cama, '', cama.w / lado) } : { opacity: 0, transform: 'translateY(8%) scale(0.8)' },
    ]),
    {
      tipo: 'shhh',
      caja: { x: sitio.x - lado / 2, y: sitio.y + sitio.h - 4, w: lado * 2, h: 0 },
      contenido: <span className={estilos.shhh} data-texto="Shhh… Viti duerme" />,
      cuadros: [
        { opacity: 0, transform: 'translateY(14px) scale(0.8)' },
        { opacity: 1, offset: 0.2, transform: 'translateY(0) scale(1.04)' },
        { opacity: 1, offset: 0.82, transform: 'translateY(0) scale(1)' },
        { opacity: 0, transform: 'translateY(-8px) scale(1)' },
      ],
      ms: 1500,
      espera: t + 1500,
    },
  ];
}

/** El bicho que estaba encima se va en puntitas, dormido, hasta salir de la pantalla. */
function enPuntitas(c: Caja, bicho: CartaId, t: number): Pieza {
  const lado = c.w * 0.9;
  const rumbo = centro(c).x < innerWidth / 2 ? -1 : 1;
  const lejos = (rumbo < 0 ? centro(c).x : innerWidth - centro(c).x) + lado;
  const pasos = 10;
  return {
    tipo: 'puntitas',
    caja: caja(centro(c).x, centro(c).y, lado),
    contenido: (
      <>
        {dibujo(dibujoDe(cartaDe(bicho) as Exclude<DatosCarta, { tipo: 'tratamiento' }>))}
        <span className={estilos.zeta} style={{ fontSize: lado * 0.4 }}>
          z
        </span>
      </>
    ),
    antes: true,
    cuadros: Array.from({ length: pasos + 1 }, (_, i) => ({
      opacity: i === pasos ? 0 : 1,
      transform: `translate(${(rumbo * lejos * i) / pasos}px, ${i % 2 ? -lado * 0.3 : 0}px) rotate(${i ? (i % 2 ? 12 : -8) * rumbo : 0}deg)`,
    })),
    ms: 2200,
    espera: t,
  };
}

/** Viti abre los ojos y ríe donde dormía; las luces vuelven solas. Dura menos de un segundo. */
export function despertar(id: number, antes: Map<string, Caja>, ancha: boolean): Plan {
  const cama = antes.get('siesta') ?? antes.get('centro') ?? antes.get('franja') ?? caja(innerWidth / 2, innerHeight / 2, 80);
  const lado = ancha ? 200 : 96;
  const medio = centro(cama);
  const sitio = caja(
    Math.min(innerWidth - lado / 2 - 4, Math.max(lado / 2 + 4, medio.x)),
    Math.min(innerHeight - lado / 2 - 4, Math.max(lado / 2 + 4, medio.y)),
    lado,
  );
  return {
    id,
    tipo: 'despertar',
    reales: [],
    piezas: [
      {
        tipo: 'bx-viti-dormido',
        caja: sitio,
        contenido: dibujo('bx-viti-dormido'),
        cuadros: [
          { opacity: 1, transform: hacia(sitio, cama, '', Math.min(cama.w, lado) / lado) },
          { opacity: 1, offset: 0.8, transform: 'translate(0, 0) scale(0.8)' },
          { opacity: 0, transform: 'translate(0, 0) scale(0.85)' },
        ],
        ms: 260,
      },
      {
        tipo: 'bx-emote-viti-rie',
        caja: sitio,
        contenido: dibujo('bx-emote-viti-rie'),
        cuadros: [
          { offset: 0, opacity: 0, transform: 'scale(0.8)' },
          { offset: 0.15, opacity: 1, transform: 'scale(1.15) rotate(-8deg)' },
          { offset: 0.35, opacity: 1, transform: 'scale(1) rotate(8deg)' },
          { offset: 0.55, opacity: 1, transform: 'scale(1.06) rotate(-6deg)' },
          { offset: 0.75, opacity: 1, transform: 'scale(1) rotate(0deg)' },
          { offset: 1, opacity: 0, transform: 'translateY(-30%) scale(0.5)' },
        ],
        ms: 720,
        espera: 200,
      },
    ],
  };
}

/** El rayo que cae con el bicho mutante. */
function rayo(c: Caja, t: number): Pieza {
  const { x, y } = centro(c);
  const alto = c.h * 2.4;
  return {
    tipo: 'rayo',
    caja: { x: x - c.w * 0.6, y: y - alto, w: c.w * 1.2, h: alto },
    contenido: (
      <svg className={estilos.rayo} viewBox="0 0 60 200" preserveAspectRatio="none">
        <path d="M38 0L12 92h17L14 200L52 76H33L54 0Z" />
      </svg>
    ),
    cuadros: [
      { opacity: 0, transform: 'scaleY(0.2)', transformOrigin: 'top' },
      { opacity: 1, offset: 0.2, transform: 'scaleY(1)', transformOrigin: 'top' },
      { opacity: 0.2, offset: 0.4, transform: 'scaleY(1)', transformOrigin: 'top' },
      { opacity: 1, offset: 0.55, transform: 'scaleY(1)', transformOrigin: 'top' },
      { opacity: 0, transform: 'scaleY(1)', transformOrigin: 'top' },
    ],
    ms: 420,
    espera: Math.max(0, t),
  };
}

/** La jeringa llega en diagonal, con la aguja por delante, y aprieta. */
function jeringa(c: Caja, id: CartaId, t: number): Pieza {
  const lado = c.w * 1.5;
  return {
    tipo: 'jeringa',
    caja: caja(centro(c).x + c.w * 0.45, centro(c).y - c.w * 0.45, lado),
    contenido: dibujo(dibujoDe(cartaDe(id) as Exclude<DatosCarta, { tipo: 'tratamiento' }>)),
    cuadros: [
      { opacity: 0, transform: `translate(${c.w * 1.3}px, ${-c.w * 1.3}px) scale(1.4)` },
      { opacity: 1, offset: 0.4, transform: `translate(${c.w * 0.2}px, ${-c.w * 0.2}px) scale(1.15)` },
      { opacity: 1, offset: 0.55, transform: 'translate(0px, 0px) scale(1.1)' },
      { opacity: 1, offset: 0.75, transform: `translate(${-c.w * 0.14}px, ${c.w * 0.14}px) scale(0.92)` },
      { opacity: 0, transform: `translate(${c.w * 0.5}px, ${-c.w * 0.5}px) scale(0.7)` },
    ],
    ms: 700,
    espera: t,
  };
}

/** El frasco baja sobre el bicho, se tapa de golpe y se va rodando fuera de la mesa. */
function alFrasco(e: Escenario, c: Caja, bicho: CartaId, t: number): Pieza[] {
  const lado = Math.max(c.w * 1.5, e.ancha ? 120 : 76);
  const sitio = caja(centro(c).x, centro(c).y, lado);
  const rumbo = centro(c).x < innerWidth / 2 ? -1 : 1;
  const lejos = (rumbo < 0 ? centro(c).x : innerWidth - centro(c).x) + lado;
  const MS = 2000;
  /** Los tres se mueven juntos desde que se cierra: cada uno con su sitio dentro del frasco. */
  const rodando = (dentro: string): Keyframe[] =>
    [0.55, 0.66, 0.78, 0.9, 1].map((offset, i) => ({
      offset,
      opacity: i === 4 ? 0 : 1,
      transform: `translate(${(rumbo * lejos * i * i) / 16}px, ${i * i * lado * 0.05}px) rotate(${rumbo * i * 150}deg) ${dentro}`,
    }));
  const pieza = (tipo: string, id: string, cuadros: Keyframe[]): Pieza => ({ tipo, caja: sitio, contenido: dibujo(id), cuadros, ms: MS, espera: t });
  const enElFondo = `translate(0px, ${lado * 0.12}px) scale(0.56)`;
  return [
    pieza('atrapado', dibujoDe(cartaDe(bicho) as Exclude<DatosCarta, { tipo: 'tratamiento' }>), [
      { offset: 0, opacity: 0, transform: 'translate(0px, 0px) scale(0.8)' },
      { offset: 0.08, opacity: 1, transform: 'translate(0px, 0px) scale(0.9)' },
      { offset: 0.2, opacity: 1, transform: enElFondo },
      { offset: 0.34, opacity: 1, transform: `translate(${lado * 0.07}px, ${lado * 0.06}px) scale(0.56)` },
      { offset: 0.44, opacity: 1, transform: `translate(${-lado * 0.07}px, ${lado * 0.14}px) scale(0.56)` },
      ...rodando(enElFondo),
    ]),
    pieza('tarro', 'bx-tarro', [
      { offset: 0, opacity: 0, transform: `translate(0px, ${-lado * 1.1}px) scale(1)` },
      { offset: 0.06, opacity: 1, transform: `translate(0px, ${-lado * 0.9}px) scale(1)` },
      { offset: 0.2, opacity: 1, transform: 'translate(0px, 0px) scale(1.12, 0.9)' },
      { offset: 0.27, opacity: 1, transform: 'translate(0px, 0px) scale(1)' },
      ...rodando(''),
    ]),
    pieza('tapa', 'bx-tapa', [
      { offset: 0, opacity: 0, transform: `translate(0px, ${-lado * 1.4}px) rotate(0deg)` },
      { offset: 0.22, opacity: 0, transform: `translate(0px, ${-lado * 0.9}px) rotate(-20deg)` },
      { offset: 0.28, opacity: 1, transform: `translate(0px, ${-lado * 0.45}px) rotate(-10deg)` },
      { offset: 0.38, opacity: 1, transform: 'translate(0px, 0px) rotate(0deg)', easing: 'ease-out' },
      { offset: 0.44, opacity: 1, transform: `translate(0px, ${-lado * 0.04}px) rotate(0deg)` },
      ...rodando(''),
    ]),
    // Invisible: solo marca el momento en que cierra la tapa.
    { tipo: 'clac', caja: sitio, cuadros: [{ opacity: 0 }, { opacity: 0 }], ms: MS * 0.38, espera: t, alLlegar: e.ancha ? sonido.clac : undefined },
    { ...onda(sitio, '#8ff7ff', t + MS * 0.38, 1.7) },
  ];
}

/** Un grito corto sobre un sitio. */
function letrero(c: Caja, texto: string, t: number): Pieza {
  const ancho = 320;
  const x = Math.min(innerWidth - ancho / 2, Math.max(ancho / 2, centro(c).x));
  const y = Math.min(innerHeight - 40, Math.max(34, centro(c).y));
  return {
    tipo: 'grito',
    caja: { x: x - ancho / 2, y: y - 26, w: ancho, h: 0 },
    contenido: <span className={estilos.grito} data-texto={texto} />,
    cuadros: [
      { opacity: 0, transform: 'scale(0.4) rotate(-8deg)' },
      { opacity: 1, offset: 0.18, transform: 'scale(1.2) rotate(3deg)' },
      { opacity: 1, offset: 0.3, transform: 'scale(1) rotate(-2deg)' },
      { opacity: 1, offset: 0.8, transform: 'translateY(-6px) scale(1.04) rotate(-2deg)' },
      { opacity: 0, transform: 'translateY(-30px) scale(1.1) rotate(0deg)' },
    ],
    ms: 1200,
    espera: t,
  };
}

/** Lo que pasa con un suceso. `robadas` son las que su autor sacó del mazo. */
export function planear(s: Suceso, e: Escenario, robadas: number): Plan {
  const piezas: Pieza[] = [];
  const reales: Real[] = [];
  const plan: Plan = { id: s.id, tipo: s.tipo, piezas, reales };
  const { antes, ahora } = e;
  const sitioDe = (id: string) => ahora.cajas.get(`mano:${id}`) ?? ahora.cajas.get(`cuerpo:${id}`) ?? antes.cajas.get(`cuerpo:${id}`);
  const suma = ([p, r]: [Pieza[], Real[]]) => {
    piezas.push(...p);
    reales.push(...r);
  };
  const lanza = (destino: Caja | null): number => {
    const jugada = cartaJugada(s, e);
    if (jugada === null || !('jugadorId' in s)) return 0;
    // En el celular lo mío sale de mi cuerpo, para no pasar por encima de mi mano.
    const de = !e.ancha && s.jugadorId === e.yo ? ahora.cajas.get(`cuerpo:${s.jugadorId}`) : sitioDe(s.jugadorId);
    const flotando = antes.estado.partida?.aire?.jugadorId === s.jugadorId ? antes.cajas.get('aire') : undefined;
    // La que la frenaron ya había salido de la mano: vuelve a salir del centro.
    const delCentro = antes.estado.partida?.paso?.tipo === 'redirige' ? ahora.cajas.get(e.ancha ? 'centro' : 'franja') : undefined;
    const [p, t] = flotando
      ? golpeDesdeElAire(e, flotando, jugada, destino)
      : lanzamiento(e, delCentro ?? de ?? ahora.cajas.get('centro') ?? null, jugada, destino);
    piezas.push(...p);
    return t.impacto;
  };
  const organoEn = (foto: Foto, id: CartaId) => {
    const c = foto.cajas.get(`organo:${id}`);
    return c ? cajaOrgano(c) : null;
  };
  let fin = 0;

  switch (s.tipo) {
    case 'viti': {
      // La carta se muestra como las demás y de ella sale Viti.
      const t = (fin = lanza(null));
      // Si con esto se ganó, no hay siesta que mostrar.
      if (ahora.estado.partida?.tregua !== s.jugadorId) break;
      const inicio = Math.max(0, t - 150);
      const dormido = e.elementos.get('siesta');
      piezas.push(...dormirse(e, inicio));
      if (dormido) reales.push(oculto(dormido, inicio + 2900));
      if (s.organo === null) break;
      const bicho = buscar(antes.estado, s.organo)?.pila.slice(1).find((c) => cartaDe(c).tipo === 'bicho');
      const sitio = organoEn(ahora, s.organo) ?? organoEn(antes, s.organo);
      if (bicho !== undefined && sitio) piezas.push(enPuntitas(golpeEn(e, sitio), bicho, inicio + 500));
      break;
    }
    case 'organo': {
      const sitio = organoEn(ahora, s.organo);
      const el = e.elementos.get(`organo:${s.organo}`);
      const pila = buscar(ahora.estado, s.organo)?.pila;
      const t = (fin = lanza(sitio));
      if (!sitio || !el || !pila) break;
      // Cae en su hueco, se aplasta y rebota.
      reales.push(oculto(el, t + 420));
      piezas.push({
        tipo: 'caida',
        caja: sitio,
        contenido: dibujoOrgano(pila, sitio.w),
        cuadros: [
          { offset: 0, opacity: 0, transform: `translateY(${-sitio.h * 0.9}px) scale(1.5)`, easing: 'cubic-bezier(0.5, 0, 1, 0.6)' },
          { offset: 0.4, opacity: 1, transform: `translateY(${sitio.h * 0.06}px) scale(1.18, 0.8)`, easing: 'ease-out' },
          { offset: 0.66, opacity: 1, transform: `translateY(${-sitio.h * 0.2}px) scale(0.94, 1.1)`, easing: 'ease-in' },
          { offset: 0.86, opacity: 1, transform: 'translateY(0) scale(1.07, 0.93)' },
          { offset: 1, opacity: 1, transform: 'none' },
        ],
        ms: 420,
        espera: t,
      });
      const zona = golpeEn(e, sitio);
      piezas.push(onda(zona, NEON[colorDe(s.organo)], t + 170, 1.9), ...estallido(zona, 'chispa', NEON[colorDe(s.organo)], 7, t + 170, zona.w * 0.2, zona.w * 0.8));
      // El Riñón robot entra soltando chispas de soldadura.
      if (colorDe(s.organo) === 'gris') {
        piezas.push(fogonazo(zona, '#22e6ff', t + 170), ...estallido(zona, 'chispa', '#fff36b', 12, t + 200, zona.w * 0.24, zona.w * 1.3), onda(zona, '#fff', t + 300, 2.4));
      }
      break;
    }
    case 'bicho': {
      const viejo = buscar(antes.estado, s.organo)?.pila;
      const el = e.elementos.get(`organo:${s.organo}`);
      let sitio = organoEn(s.efecto === 'destruye' ? antes : ahora, s.organo);
      // Si el órgano no estaba a la vista (tenía abierta la lista), se golpea el cuerpo.
      const panel = ahora.cajas.get(`cuerpo:${s.duenoId}`);
      if (!sitio && enCelular(e) && panel) sitio = caja(centro(panel).x, centro(panel).y, 48, 56);
      const t = (fin = lanza(sitio));
      if (!sitio) break;
      const bicho = cartaJugada(s, e)!;
      const tono = NEON[colorDe(bicho)];
      if (viejo && t) piezas.push(fantasma(sitio, viejo, s.efecto === 'destruye' ? t + 150 : t));
      if (el && s.efecto !== 'destruye') reales.push(oculto(el, t), temblor(el, t), brinco(el, t, 1.2));
      const zona = golpeEn(e, sitio);
      piezas.push(onda(zona, tono, t), ...estallido(zona, 'gota', tono, 11, t, zona.w * 0.24, zona.w * 1.05));
      if (s.efecto === 'quita') {
        // Sin fogonazo, para que se vea partirse el anillo.
        piezas.push(...anillo(zona, '#fff', t, true));
      } else piezas.push(fogonazo(zona, tono, t));
      if (s.efecto === 'destruye' && viejo) {
        piezas.push(...pedazos(zona, viejo, t + 150), onda(zona, '#fff', t + 150, 2.6));
        const cuerpo = e.elementos.get(`cuerpo:${s.duenoId}`);
        if (cuerpo) reales.push(temblor(cuerpo, t + 150, 5));
      }
      if (s.fuerte) {
        // El mutante cae con un rayo y sacude todo el cuerpo.
        piezas.push(rayo(zona, t - 90), fogonazo(zona, '#fff36b', t), onda(zona, '#fff36b', t + 90, 3), ...estallido(zona, 'chispa', '#fff36b', 10, t + 60, zona.w * 0.22, zona.w * 1.5));
        const cuerpo = e.elementos.get(`cuerpo:${s.duenoId}`);
        if (cuerpo) reales.push(temblor(cuerpo, t, 10));
      }
      break;
    }
    case 'medicina': {
      const sitio = organoEn(ahora, s.organo);
      const el = e.elementos.get(`organo:${s.organo}`);
      const viejo = buscar(antes.estado, s.organo)?.pila;
      const t = (fin = lanza(sitio));
      if (!sitio || !el) break;
      const tono = NEON[colorDe(cartaJugada(s, e)!)];
      const zona = golpeEn(e, sitio);
      // La jeringa de la megamedicina inyecta antes de que haga efecto.
      const efecto = s.fuerte ? t + 430 : t;
      if (s.fuerte) piezas.push(jeringa(zona, cartaJugada(s, e)!, t));
      if (viejo && t) piezas.push(fantasma(sitio, viejo, efecto));
      reales.push(oculto(el, efecto), brinco(el, efecto));
      if (s.efecto === 'vacuna') piezas.push(...anillo(zona, tono, efecto, false), fogonazo(zona, tono, efecto + 400), onda(zona, tono, efecto + 420, 1.7));
      else if (s.efecto === 'cura') piezas.push(fogonazo(zona, tono, efecto), ...cruces(zona, efecto), onda(zona, NEON.verde, efecto, 1.8));
      else {
        piezas.push(fogonazo(zona, tono, efecto));
        piezas.push(escudo(zona, tono, efecto), onda(zona, tono, efecto + 270), ...estallido(zona, 'chispa', '#fff', 8, efecto + 270, zona.w * 0.22, zona.w));
      }
      break;
    }
    case 'ladron': {
      const t = (fin = lanza(organoEn(antes, s.organo)));
      suma(mudanzas(e, [s.organo], t));
      const viejo = organoEn(antes, s.organo);
      if (viejo) {
        const pila = buscar(antes.estado, s.organo)?.pila;
        if (pila && t) piezas.push(fantasma(viejo, pila, t));
        piezas.push(onda(viejo, '#ff3bd4', t));
      }
      break;
    }
    case 'trasplante': {
      const t = (fin = lanza(null));
      // Hasta que se cruzan, cada uno se sigue viendo en su sitio.
      for (const id of s.organos) {
        const viejo = organoEn(antes, id);
        const pila = buscar(antes.estado, id)?.pila;
        if (viejo && pila && t) piezas.push(fantasma(viejo, pila, t));
      }
      suma(mudanzas(e, [...s.organos], t));
      break;
    }
    case 'error': {
      const t = (fin = lanza(null));
      const organos = antes.estado.partida?.puestos
        .filter((p) => p.id === s.jugadorId || p.id === s.duenoId)
        .flatMap((p) => p.cuerpo);
      for (const pila of organos ?? []) {
        const viejo = organoEn(antes, pila[0]!);
        if (viejo && t) piezas.push(fantasma(viejo, pila, t));
      }
      suma(mudanzas(e, (organos ?? []).map((pila) => pila[0]!), t));
      for (const id of [s.jugadorId, s.duenoId]) {
        const el = e.elementos.get(`cuerpo:${id}`);
        if (el) reales.push(brinco(el, t, 1.05));
      }
      break;
    }
    case 'contagio': {
      const t = (fin = lanza(null));
      const origen = sitioDe(s.jugadorId);
      const cuerpo = ahora.cajas.get(`cuerpo:${s.jugadorId}`) ?? origen;
      if (cuerpo) {
        // El estornudo: una nube que se infla sobre quien lo suelta.
        const { x, y } = centro(cuerpo);
        const lado = Math.min(enCelular(e) ? 120 : 220, Math.max(70, cuerpo.h));
        [-0.55, 0, 0.5, -0.2, 0.3].forEach((dx, i) =>
          piezas.push({
            tipo: 'nube',
            caja: caja(x + dx * lado, y + (i % 2 ? -0.18 : 0.12) * lado, lado),
            clase: estilos.nube,
            estilo: color(i % 2 ? '#b6ff3b' : '#ff3bd4'),
            cuadros: [
              { opacity: 0, transform: 'scale(0.2)' },
              { opacity: 0.85, offset: 0.35, transform: 'scale(1)' },
              { opacity: 0, transform: `translateY(${-lado * 0.3}px) scale(1.45)` },
            ],
            ms: 850,
            espera: t + i * 45,
            curva: SALE,
          }),
        );
      }
      s.movidos.forEach(({ bicho, organo }, i) => {
        const desdeOrgano = antes.estado.partida?.puestos.flatMap((p) => p.cuerpo).find((pila) => pila[1] === bicho)?.[0];
        const de = desdeOrgano === undefined ? null : organoEn(antes, desdeOrgano);
        const sitio = organoEn(ahora, organo);
        const el = e.elementos.get(`organo:${organo}`);
        if (!de || !sitio || !el) return;
        const espera = t + 200 + i * 90;
        const lado = sitio.w * 1.1;
        const llegada = caja(centro(sitio).x, centro(sitio).y, lado);
        const viejo = buscar(antes.estado, organo)?.pila;
        if (viejo) piezas.push(fantasma(sitio, viejo, espera + 650));
        piezas.push({
          tipo: 'bicho-salta',
          caja: llegada,
          contenido: (
            <svg width={lado} height={lado} viewBox="0 0 100 100" overflow="visible">
              <use href={`#bx-bicho-${colorDe(bicho)}`} width="100" height="100" />
            </svg>
          ),
          cuadros: arco(de, llegada, i % 2 ? -200 : 200, 0.8),
          ms: 650,
          espera,
          antes: false,
          curva: SUAVE,
        });
        const zona = golpeEn(e, sitio);
        piezas.push(...estallido(zona, 'gota', NEON[colorDe(bicho)], 7, espera + 640, zona.w * 0.2, zona.w * 0.85));
        reales.push(oculto(el, espera + 650), temblor(el, espera + 650));
        fin = Math.max(fin, espera + 650);
      });
      break;
    }
    case 'guante': {
      const t = (fin = lanza(null));
      const descarte = ahora.cajas.get('descarte');
      for (const p of antes.estado.partida?.puestos ?? []) {
        if (p.id === s.jugadorId || antes.estado.partida?.aire?.frenaron.includes(p.id)) continue;
        const mano = sitioDe(p.id);
        if (mano && descarte) piezas.push(...reversos(e, mano, descarte, p.cartas, t));
        if (mano) piezas.push(onda(caja(centro(mano).x, centro(mano).y, e.ancha ? 90 : 40), '#ff3bd4', t));
      }
      break;
    }
    case 'burbuja': {
      const cuerpo = ahora.cajas.get(`cuerpo:${s.jugadorId}`) ?? sitioDe(s.jugadorId);
      if (!cuerpo) break;
      const w = e.ancha ? 100 : 56;
      const m = centro(cuerpo);
      const flota = antes.cajas.get('aire') ?? antes.cajas.get('centro') ?? caja(innerWidth / 2, innerHeight / 2, w, w * 1.24);
      // Choca contra la burbuja por el lado de donde venía y sale despedida.
      const desde = centro(flota);
      const largo = Math.hypot(desde.x - m.x, desde.y - m.y) || 1;
      const [ux, uy] = [(desde.x - m.x) / largo, (desde.y - m.y) / largo];
      const radio = Math.max(cuerpo.w, cuerpo.h) * 0.55;
      const choque = caja(m.x + ux * radio, m.y + uy * radio * 0.6, w, w * 1.24);
      const lejos = caja(choque.x + ux * 420 + (ux < 0 ? -160 : 160), choque.y + uy * 420 - 120, w, w * 1.24);
      piezas.push({
        tipo: 'rebote',
        caja: choque,
        contenido: carta(s.carta, w),
        cuadros: [
          { offset: 0, opacity: 1, transform: hacia(choque, flota, 'rotate(0deg)', 1), easing: 'cubic-bezier(0.6, 0, 0.9, 0.6)' },
          { offset: 0.3, opacity: 1, transform: 'translate(0px, 0px) rotate(0deg) scale(0.85, 0.6)' },
          { offset: 0.4, opacity: 1, transform: 'translate(0px, 0px) rotate(-10deg) scale(1.15)', easing: 'ease-out' },
          { offset: 1, opacity: 0, transform: hacia(choque, lejos, 'rotate(620deg)', 0.5) },
        ],
        ms: 1100,
      });
      const golpe = 330;
      piezas.push(onda(caja(centro(choque).x, centro(choque).y, e.ancha ? 90 : 44), '#22e6ff', golpe, 2.4));
      piezas.push(...estallido(caja(centro(choque).x, centro(choque).y, 60), 'chispa', '#8ff7ff', 9, golpe, e.ancha ? 22 : 13, e.ancha ? 100 : 55));
      piezas.push(letrero(cuerpo, '¡Burbuja!', golpe));
      const el = e.elementos.get(`cuerpo:${s.jugadorId}`);
      if (el) reales.push(brinco(el, golpe, 1.05));
      break;
    }
    case 'sin_efecto': {
      const w = e.ancha ? 110 : 66;
      const flota = antes.cajas.get('aire') ?? ahora.cajas.get(e.ancha ? 'centro' : 'franja');
      if (!flota) break;
      const c = caja(centro(flota).x, centro(flota).y, w, w * 1.24);
      piezas.push({
        tipo: 'deshecha',
        caja: c,
        contenido: carta(s.carta, w),
        cuadros: [
          { opacity: 1, transform: 'rotate(0deg) scale(1)' },
          { opacity: 1, offset: 0.35, transform: 'rotate(-6deg) scale(1.08)' },
          { opacity: 0, transform: 'translateY(-18px) rotate(14deg) scale(0.35)' },
        ],
        ms: 800,
      });
      [-0.4, 0.35, 0, -0.15, 0.25].forEach((dx, i) =>
        piezas.push({
          tipo: 'humo',
          caja: caja(centro(c).x + dx * w, centro(c).y + (i % 2 ? -0.2 : 0.2) * w, w * 1.1),
          clase: estilos.nube,
          estilo: color('#9a93c4'),
          cuadros: [
            { opacity: 0, transform: 'scale(0.2)' },
            { opacity: 0.9, offset: 0.35, transform: 'scale(1)' },
            { opacity: 0, transform: `translateY(${-w * 0.9}px) scale(1.5)` },
          ],
          ms: 1000,
          espera: 250 + i * 70,
          curva: SALE,
        }),
      );
      break;
    }
    case 'frasco': {
      const sitio = organoEn(ahora, s.organo) ?? organoEn(antes, s.organo);
      const t = (fin = lanza(sitio));
      if (!sitio) break;
      const viejo = buscar(antes.estado, s.organo)?.pila;
      if (viejo && t) piezas.push(fantasma(sitio, viejo, t + 260));
      piezas.push(...alFrasco(e, golpeEn(e, sitio), s.bicho, t));
      break;
    }
    case 'cafecito': {
      const t = (fin = lanza(null));
      const sitio = ahora.cajas.get(`cuerpo:${s.jugadorId}`) ?? sitioDe(s.jugadorId);
      if (!sitio) break;
      const lado = e.ancha ? 170 : 90;
      const c = caja(centro(sitio).x, centro(sitio).y, lado);
      piezas.push({
        tipo: 'tazota',
        caja: c,
        contenido: dibujo('bx-cafecito'),
        cuadros: [
          { opacity: 0, transform: 'scale(0.2) rotate(0deg)' },
          { opacity: 1, offset: 0.25, transform: 'scale(1.15) rotate(-10deg)' },
          ...[0.35, 0.45, 0.55, 0.65, 0.75].map((offset, i) => ({ opacity: 1, offset, transform: `scale(1) rotate(${i % 2 ? -9 : 9}deg)` })),
          { opacity: 0, transform: 'scale(1.5) rotate(0deg)' },
        ],
        ms: 900,
        espera: t,
      });
      piezas.push(onda(c, '#ffd93b', t, 1.8), ...estallido(c, 'chispa', '#ffd93b', 12, t + 120, lado * 0.16, lado * 0.9));
      const el = e.elementos.get(`cuerpo:${s.jugadorId}`);
      if (el) reales.push(temblor(el, t, 5));
      break;
    }
    case 'trueque': {
      const t = (fin = lanza(null));
      const de = sitioDe(s.jugadorId);
      const a = sitioDe(s.duenoId);
      if (!de || !a) break;
      const w = e.ancha ? 74 : 42;
      const desde = caja(centro(de).x, centro(de).y, w * 1.8, w * 1.4);
      const hasta = caja(centro(a).x, centro(a).y, w * 1.8, w * 1.4);
      // Siempre boca abajo: nadie más puede ver esas cartas.
      const abanico = (
        <span className={estilos.abanico} style={{ '--ancho': `${w}px` } as CSSProperties}>
          <Reverso />
          <Reverso />
          <Reverso />
        </span>
      );
      (
        [
          [desde, hasta, 1],
          [hasta, desde, -1],
        ] as const
      ).forEach(([origen, llegada, comba]) => {
        piezas.push({ tipo: 'abanico', caja: llegada, contenido: abanico, cuadros: arco(origen, llegada, 20 * comba, 1, 1, comba), ms: 1100, espera: t, antes: true, curva: SUAVE });
        piezas.push(onda(caja(centro(llegada).x, centro(llegada).y, w * 1.4), '#ff3bd4', t + 1060, 1.8));
      });
      break;
    }
    case 'descarte': {
      const mano = sitioDe(s.jugadorId);
      const descarte = ahora.cajas.get('descarte');
      if (mano && descarte) {
        if (e.ancha) sonido.soplo();
        piezas.push(...reversos(e, mano, descarte, s.cuantas, 0));
        piezas.push(onda(descarte, '#ff3bd4', 520, 1.5));
      }
      fin = 380;
      break;
    }
    case 'tiempo': {
      const mano = sitioDe(s.jugadorId);
      if (!mano) break;
      const { x, y } = centro(mano);
      piezas.push({
        tipo: 'reloj',
        caja: caja(x, y, 60),
        clase: estilos.reloj,
        contenido: '⏰',
        cuadros: [0, 1.5, 1.2, 1.3, 1.2, 1.3, 1.1].map((k, i) => ({
          opacity: i === 0 || i === 6 ? 0 : 1,
          transform: `scale(${k}) rotate(${i % 2 ? 18 : -18}deg)`,
        })),
        ms: 900,
      });
      piezas.push(onda(caja(x, y, 60), '#ffc93b', 100));
      break;
    }
    case 'volteo': {
      const mazo = ahora.cajas.get('mazo');
      const descarte = ahora.cajas.get('descarte');
      if (mazo && descarte) piezas.push(...reversos(e, descarte, mazo, 3, 0), onda(mazo, '#22e6ff', 600, 1.6));
      break;
    }
    case 'sin_cartas':
    case 'salio': {
      const sitio = sitioDe(s.jugadorId) ?? antes.cajas.get(`mano:${s.jugadorId}`);
      if (!sitio) break;
      const c = caja(centro(sitio).x, centro(sitio).y, e.ancha ? 80 : 36);
      piezas.push(onda(c, '#b9b4da', 0), ...estallido(c, 'nube', '#b9b4da', 6, 0, c.w * 0.6, c.w));
      break;
    }
    case 'gana': {
      for (const id of s.ganadores) {
        const sitio = ahora.cajas.get(`cuerpo:${id}`);
        if (!sitio) continue;
        const c = caja(centro(sitio).x, centro(sitio).y, Math.min(160, sitio.h));
        ['#ffc93b', '#22e6ff', '#ff3bd4'].forEach((tono, i) =>
          piezas.push(...estallido(c, 'chispa', tono, 8, i * 260, c.w * 0.22, c.w * (0.8 + i * 0.3))),
        );
        const el = e.elementos.get(`cuerpo:${id}`);
        if (el) reales.push(brinco(el, 100, 1.04));
      }
      break;
    }
    case 'empieza': {
      // El reparto: cartas del mazo a cada quien.
      const mazo = ahora.cajas.get('mazo');
      if (!mazo) break;
      (ahora.estado.partida?.puestos ?? []).forEach((p, i) => {
        const mano = ahora.cajas.get(`mano:${p.id}`);
        if (mano) piezas.push(...reversos(e, mazo, mano, 3, i * 70));
      });
      break;
    }
    case 'partida_detenida': {
      const c = caja(innerWidth / 2, innerHeight / 2, 160);
      piezas.push(onda(c, '#ffc93b', 0, 4), onda(c, '#ffc93b', 180, 3));
      break;
    }
  }

  if (robadas > 0 && 'jugadorId' in s) suma(robo(e, s.jugadorId, robadas, fin + 120));
  return plan;
}

/** El letrero que cruza la pantalla cuando me toca. */
export function miTurnoCruza(id: number): Plan {
  return {
    id,
    tipo: 'mi-turno',
    reales: [],
    piezas: [
      {
        tipo: 'letrero',
        // Más arriba en el celular, para no cruzarse con la carta de la franja.
        caja: { x: 0, y: innerHeight * (matchMedia(ANCHA).matches ? 0.36 : 0.2), w: innerWidth, h: 0 },
        contenido: <span className={estilos.turno} data-texto="¡Tu turno!" />,
        cuadros: [
          { offset: 0, opacity: 0, transform: 'translateX(-100%) skewX(-18deg)', easing: 'cubic-bezier(0.2, 1.3, 0.5, 1)' },
          { offset: 0.25, opacity: 1, transform: 'translateX(0) skewX(0deg)' },
          { offset: 0.75, opacity: 1, transform: 'translateX(2%) scale(1.04)', easing: 'cubic-bezier(0.6, -0.3, 1, 1)' },
          { offset: 1, opacity: 0, transform: 'translateX(100%) skewX(18deg)' },
        ],
        ms: 1500,
      },
    ],
  };
}
