// Qué se ve volar con cada suceso. Son datos: quien los anima es `Vuelos`.
import type { CSSProperties, ReactNode } from 'react';
import { Carta, Reverso } from '../arte/Carta';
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
  switch (s.tipo) {
    case 'organo':
      return s.organo;
    case 'bicho':
    case 'medicina': {
      const tipo = s.tipo;
      const ahora = buscar(e.ahora.estado, s.organo)?.pila;
      const arriba = e.ahora.estado.partida?.descarte.arriba ?? null;
      const puesta = ahora?.slice(1).findLast((c) => cartaDe(c).tipo === tipo);
      if (puesta !== undefined) return puesta;
      // Si ya no está encima del órgano, fue al descarte; y si tampoco se ve, vale el color del órgano.
      const color = arriba !== null && cartaDe(arriba).tipo === tipo ? colorDe(arriba) : colorDe(s.organo);
      return muestra((c) => c.tipo === tipo && c.color === color);
    }
    case 'ladron':
    case 'trasplante':
    case 'error':
    case 'contagio':
    case 'guante': {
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
    const [p, t] = lanzamiento(e, de ?? ahora.cajas.get('centro') ?? null, jugada, destino);
    piezas.push(...p);
    return t.impacto;
  };
  const organoEn = (foto: Foto, id: CartaId) => {
    const c = foto.cajas.get(`organo:${id}`);
    return c ? cajaOrgano(c) : null;
  };
  let fin = 0;

  switch (s.tipo) {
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
      break;
    }
    case 'medicina': {
      const sitio = organoEn(ahora, s.organo);
      const el = e.elementos.get(`organo:${s.organo}`);
      const viejo = buscar(antes.estado, s.organo)?.pila;
      const t = (fin = lanza(sitio));
      if (!sitio || !el) break;
      const tono = NEON[colorDe(cartaJugada(s, e)!)];
      if (viejo && t) piezas.push(fantasma(sitio, viejo, t));
      reales.push(oculto(el, t), brinco(el, t));
      const zona = golpeEn(e, sitio);
      if (s.efecto === 'vacuna') piezas.push(...anillo(zona, tono, t, false), fogonazo(zona, tono, t + 400), onda(zona, tono, t + 420, 1.7));
      else if (s.efecto === 'cura') piezas.push(fogonazo(zona, tono, t), ...cruces(zona, t), onda(zona, NEON.verde, t, 1.8));
      else {
        piezas.push(fogonazo(zona, tono, t));
        piezas.push(escudo(zona, tono, t), onda(zona, tono, t + 270), ...estallido(zona, 'chispa', '#fff', 8, t + 270, zona.w * 0.22, zona.w));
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
        if (p.id === s.jugadorId) continue;
        const mano = sitioDe(p.id);
        if (mano && descarte) piezas.push(...reversos(e, mano, descarte, p.cartas, t));
        if (mano) piezas.push(onda(caja(centro(mano).x, centro(mano).y, e.ancha ? 90 : 40), '#ff3bd4', t));
      }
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
