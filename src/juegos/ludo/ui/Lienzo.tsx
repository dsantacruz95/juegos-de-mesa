// El 3D sobre la pantalla. Los huecos se marcan con `data-zona="tablero|dado"`, `data-placa` y `data-mascota` (con su color). El
// canvas va en z-index 1: los textos y botones van en 2 y los fondos, sin z-index. Encima, un botón por jugada.
// `data-guion` y `data-turno` son para que las pruebas esperen sin contar milisegundos.
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from 'react';
import { useEscena } from '../../../escena/useEscena';
import type { EscenaLudo, EstadoEscena, Lanzado, Zona, Zonas } from '../escena/tipos';
import { TONOS } from '../escena/colores';
import { BASE, compartida, esSegura, girar, lugarDe, META, RECORRIDO, ULTIMA_DEL_RECORRIDO, type Color, type Jugada, type Numero, type Punto } from '../motor';
import estilos from './Lienzo.module.css';
import { Dado2D, MEDIO, Tablero2D } from './Tablero2D';
import { repartirToques, zonaTactil, type Estorbo, type Lugar } from './toques';
import { reloj } from './useGuion';

/** Hasta qué distancia de una ficha cuenta un toque directo, en px. */
const CERCA = 34;

export function medirZonas(pagina: HTMLElement, marco: HTMLElement): Zonas {
  const origen = marco.getBoundingClientRect();
  const zona = (e: Element): Zona => {
    const r = e.getBoundingClientRect();
    return { x: Math.round(r.left - origen.left), y: Math.round(r.top - origen.top), ancho: Math.round(r.width), alto: Math.round(r.height) };
  };
  const zonas: Zonas = { tablero: { x: 0, y: 0, ancho: 1, alto: 1 }, placas: {}, mascotas: {} };
  for (const e of pagina.querySelectorAll<HTMLElement>('[data-zona]')) {
    const medida = zona(e);
    if (medida.ancho) zonas[e.dataset.zona as 'tablero' | 'dado'] = medida;
  }
  for (const e of pagina.querySelectorAll<HTMLElement>('[data-placa]')) zonas.placas[Number(e.dataset.placa) as Color] = zona(e);
  for (const e of pagina.querySelectorAll<HTMLElement>('[data-mascota]')) zonas.mascotas[Number(e.dataset.mascota) as Color] = zona(e);
  return zonas;
}

/** Lo que consigue esa jugada, en una palabra: el número ya se ve en el dado. */
export function consecuencia({ de, a, come }: Jugada, n: Numero, color: Color): string {
  if (come.length) return '¡Come!';
  if (a === META) return '¡Meta!';
  if (de === BASE) return 'Sale';
  if (de <= ULTIMA_DEL_RECORRIDO && a > ULTIMA_DEL_RECORRIDO) return 'Pasillo';
  const casilla = compartida(color, a);
  return casilla !== null && esSegura(casilla) ? 'A salvo' : `+${n}`;
}

const cuadradoEn = ({ x, y, ancho, alto }: Zona) => {
  const lado = Math.min(ancho, alto);
  return { left: x + (ancho - lado) / 2, top: y + (alto - lado) / 2, width: lado, height: lado };
};

const proyectarEn2D = (tablero: Zona) => {
  const { left, top, width } = cuadradoEn(tablero);
  const px = width / (MEDIO * 2);
  return ([x, y]: Punto) => ({ x: left + (x + MEDIO) * px, y: top + (y + MEDIO) * px });
};

/** Un celular o una pantalla grande: píldora, letra y lo que ocupa una ficha. */
const medidasDe = (ancho: number) => (ancho >= 900 ? { pildora: 32, letra: 9.2, borde: 26, radio: 30 } : { pildora: 22, letra: 6.6, borde: 14, radio: 19 });

const CASILLAS_A_LA_VISTA: readonly Punto[] = [
  ...RECORRIDO,
  ...([0, 1, 2, 3] as const).flatMap((c) => [1, 2, 3, 4, 5].map((k) => lugarDe(c, 0, ULTIMA_DEL_RECORRIDO + k))),
];

/** Cada cuánto se marca el interior de una placa, en px: menos que el alto de una píldora. */
const MALLA = 16;
const llenar = ({ x, y, ancho, alto }: Zona): Estorbo[] =>
  Array.from({ length: Math.ceil(ancho / MALLA) * Math.ceil(alto / MALLA) }, (_, i) => {
    const columnas = Math.ceil(ancho / MALLA);
    return { x: x + ((i % columnas) + 0.5) * (ancho / columnas), y: y + (Math.floor(i / columnas) + 0.5) * MALLA, peso: 2 };
  });

/** Lo que las píldoras no deberían tapar: el camino, más las fichas y más aún los destinos; tampoco las placas. */
function estorbosDe({ elegibles, frente, cuadro }: EstadoEscena, ahora: number, placas: Zonas['placas'], proyectar: (en: Punto) => { x: number; y: number }): Estorbo[] {
  const deFicha = (color: Color, ficha: number, a: number, peso: number) => ({ ...proyectar(girar(lugarDe(color, ficha, a), -frente)), peso });
  return [
    ...CASILLAS_A_LA_VISTA.map((p) => ({ ...proyectar(p), peso: 1 })),
    ...cuadro(ahora).poses.map((p) => deFicha(p.color, p.ficha, p.a, 3)),
    ...elegibles.map((e) => deFicha(e.color, e.ficha, e.a, 5)),
    ...Object.values(placas).flatMap(llenar),
  ];
}

function En2D({ zonas, estado, ahora }: { zonas: Zonas; estado: EstadoEscena; ahora: () => number }) {
  const { dado } = estado.cuadro(ahora());
  return (
    <>
      <div className={estilos.hueco} style={cuadradoEn(zonas.tablero)}>
        <Tablero2D estado={estado} ahora={ahora} />
      </div>
      {zonas.dado && (dado || estado.invita) && (
        <div className={estilos.hueco} style={cuadradoEn(zonas.dado)}>
          <Dado2D n={estado.invita ? null : dado!.n} rueda={!estado.invita && dado!.p < 1} />
        </div>
      )}
    </>
  );
}

/** Del botón al borde de su ficha, sin taparle la cara. */
function tallo({ x, y, bx, by }: Lugar): string {
  const d = Math.hypot(bx - x, by - y) || 1;
  return `M${bx} ${by}L${x + ((bx - x) / d) * 15} ${y + ((by - y) / d) * 15}`;
}

interface Props {
  estado: EstadoEscena;
  /** `partida.turno.id`; nulo si la partida ya acabó. */
  turnoId: number | null;
  /** `actual.libre` de `useGuion`: ya no queda nada por contar. */
  libre: boolean;
  /** Una por cada `estado.elegibles`. */
  jugadas: readonly Jugada[];
  dado: Numero | null;
  /** El giro de los textos, para quien está a un lado de la mesa. */
  giro?: number;
  /** El último objeto lanzado: cada `id` nuevo sale volando. */
  lanzado?: Lanzado | null;
  ahora?: () => number;
  quieta?: boolean;
  alElegir: (ficha: number) => void;
  alSenalar: (ficha: number | null) => void;
  className?: string;
  children: ReactNode;
}

export function Lienzo({ estado, turnoId, libre, jugadas, dado, giro = 0, lanzado, ahora = reloj, quieta, alElegir, alSenalar, className = '', children }: Props) {
  const pagina = useRef<HTMLDivElement>(null);
  const marco = useRef<HTMLDivElement>(null);
  const actual = useRef(estado);
  actual.current = estado;
  const deLado = useRef(0);
  deLado.current = giro / 90;
  const textoDe = (ficha: number) => {
    const jugada = jugadas.find((j) => j.ficha === ficha);
    return jugada && dado ? consecuencia(jugada, dado, estado.elegibles[0]!.color) : '';
  };
  const textos = useRef(textoDe);
  textos.current = textoDe;
  const [toques, ponerToques] = useState<Lugar[]>([]);
  /** Los huecos, para la versión 2D. */
  const [zonas, ponerZonas] = useState<Zonas | null>(null);

  const situar = useCallback((escena: EscenaLudo | null) => {
    if (!pagina.current || !marco.current) return;
    const medidas = medirZonas(pagina.current, marco.current);
    if (escena) escena.colocar(medidas);
    else ponerZonas((antes) => (JSON.stringify(antes) === JSON.stringify(medidas) ? antes : medidas));
    const { clientWidth: ancho, clientHeight: alto } = marco.current;
    const { letra, borde, ...tamano } = medidasDe(ancho);
    const proyectar = escena ? (en: Punto) => escena.proyectar(en) : proyectarEn2D(medidas.tablero);
    const { elegibles, frente } = actual.current;
    const puntos = escena?.puntos() ?? elegibles.map((e) => ({ ficha: e.ficha, ...proyectar(girar(lugarDe(e.color, e.ficha, e.de), -frente)) }));
    const nuevos = repartirToques(
      puntos.map((p) => ({ ...p, ancho: Math.max(30, Math.round(textos.current(p.ficha).length * letra + borde)) })),
      puntos.length ? estorbosDe(actual.current, ahora(), medidas.placas, proyectar) : [],
      { ancho, alto, ...tamano, cuartos: deLado.current },
    );
    ponerToques((antes) => (JSON.stringify(antes) === JSON.stringify(nuevos) ? antes : nuevos));
  }, []);

  const { escena, lista } = useEscena<EscenaLudo>(
    marco,
    () => import('../escena/escena').then(({ crearEscena }) => (canvas, opciones) => crearEscena(canvas, { ...opciones, ahora, quieta })),
    {
      alMedir: situar,
      alMontar: (creada) => {
        creada.actualizar(actual.current);
        situar(creada);
      },
    },
  );
  useLayoutEffect(() => {
    escena.current?.actualizar(estado);
    situar(escena.current);
  });
  useEffect(() => {
    if (lista) return;
    const alCambiar = () => situar(null);
    addEventListener('resize', alCambiar);
    return () => removeEventListener('resize', alCambiar);
  }, [lista]);
  useEffect(() => {
    if (lanzado) escena.current?.lanzar(lanzado);
  }, [lanzado?.id, lista]);

  /** Tocar la ficha misma también vale, salvo que haya otra igual de cerca. */
  const alTocar = (e: PointerEvent) => {
    if (!jugadas.length || (e.target as Element).closest('button')) return;
    const origen = marco.current!.getBoundingClientRect();
    const [primera, segunda] = toques
      .map((t) => ({ ficha: t.ficha, d: Math.hypot(t.x - e.clientX + origen.left, t.y - e.clientY + origen.top) }))
      .sort((a, b) => a.d - b.d);
    if (primera && primera.d < CERCA && !(segunda && segunda.d - primera.d < 9)) alElegir(primera.ficha);
  };

  return (
    <div ref={pagina} className={`${estilos.pagina} ${className}`} data-escena={lista ? '3d' : '2d'} data-guion={libre ? 'libre' : 'ocupado'} data-turno={turnoId ?? undefined} onPointerUp={alTocar}>
      {children}
      <div ref={marco} className={estilos.lienzo} aria-hidden="true">
        {!lista && zonas && <En2D zonas={zonas} estado={estado} ahora={ahora} />}
      </div>
      {jugadas.length > 0 && dado && (
        <div className={estilos.toques} role="group" aria-label={`Sacaste ${dado}. Elige qué ficha mover`}>
          <svg className={estilos.tallos} aria-hidden="true">
            {toques.map((t) => (
              <path key={t.ficha} d={tallo(t)} stroke={TONOS[estado.elegibles[0]!.color].neon} />
            ))}
          </svg>
          {toques.map((t) => {
            const jugada = jugadas.find((j) => j.ficha === t.ficha);
            const elegible = estado.elegibles.find((x) => x.ficha === t.ficha);
            if (!jugada || !elegible) return null;
            const texto = textoDe(t.ficha);
            return (
              <button
                key={t.ficha}
                type="button"
                className={estilos.toque}
                data-ficha={t.ficha}
                data-gana={jugada.come.length > 0 || undefined}
                style={{ left: t.bx, top: t.by, width: zonaTactil(t.ancho), '--jugador': TONOS[elegible.color].neon, '--giro': `${giro}deg` } as CSSProperties}
                aria-label={`Ficha ${t.ficha + 1}: ${texto}`}
                onClick={() => alElegir(t.ficha)}
                onPointerEnter={(e) => e.pointerType === 'mouse' && alSenalar(t.ficha)}
                onPointerLeave={() => alSenalar(null)}
                onFocus={(e) => e.currentTarget.matches(':focus-visible') && alSenalar(t.ficha)}
                onBlur={() => alSenalar(null)}
              >
                <span>{texto}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
