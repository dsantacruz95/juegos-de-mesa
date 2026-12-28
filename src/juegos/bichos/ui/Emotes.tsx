// Emotes en lugar de chat: el botón con su panel y las burbujas junto a quien envía.
import {
  createContext,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { RitmoDeEmotes } from '../../../sala/nucleo/mensajes';
import { CARAS, emotesSilenciados, FRASES, silenciarEmotes } from './listaDeEmotes';
import estilos from './Emotes.module.css';
import type { MesaBichos } from './Sala';
import * as sonido from './sonido';
import { apodoDe } from './textos';

/** Lo que una burbuja queda a la vista. */
const DURA_MS = 2_500;
const MARGEN = 6;

interface Emotes {
  enviar(n: number): void;
  /** Con el ritmo agotado, lo que dura la recarga. */
  recarga: number;
  silencio: boolean;
  silenciar(valor: boolean): void;
}

/** Null sin asiento: no hay botón. */
const Contexto = createContext<Emotes | null>(null);

export function ConEmotes({ mesa, children }: { mesa: MesaBichos; children: ReactNode }) {
  const puede = !!mesa.emotear && mesa.estado.jugadores.some((j) => j.id === mesa.yo);
  const [silencio, ponerSilencio] = useState(emotesSilenciados);
  const [recarga, ponerRecarga] = useState(0);
  // La misma cuenta que lleva la sala, para saber cuánto falta sin preguntarle.
  const ritmo = useRef(new RitmoDeEmotes());
  const plazo = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(plazo.current), []);

  const emotes: Emotes = {
    recarga,
    silencio,
    silenciar(valor) {
      silenciarEmotes(valor);
      ponerSilencio(valor);
    },
    enviar(n) {
      if (!mesa.emotear?.(n)) return;
      const ahora = performance.now();
      ritmo.current.tomar(ahora);
      const falta = ritmo.current.falta(ahora);
      if (!falta) return;
      ponerRecarga(falta);
      plazo.current = setTimeout(() => ponerRecarga(0), falta);
    },
  };

  return (
    <Contexto value={puede ? emotes : null}>
      {children}
      <Burbujas mesa={mesa} silencio={silencio} />
    </Contexto>
  );
}

function Cara({ n }: { n: number }) {
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true">
      <use href={`#bx-emote-${CARAS[n]!.dibujo}`} width="100" height="100" />
    </svg>
  );
}

/** Debajo del botón, o encima si abajo no cabe, y siempre sin tapar la mano. */
function colocarPanel(panel: HTMLElement, boton: HTMLElement) {
  const b = boton.getBoundingClientRect();
  const ancho = Math.min(360, innerWidth - 16);
  const izquierda = Math.max(8, Math.min(b.right - ancho, innerWidth - ancho - 8));
  const cabecera = boton.closest('header')?.getBoundingClientRect().bottom ?? 0;
  const arriba = Math.max(b.bottom, cabecera) + MARGEN;
  const mano = document.querySelector('ul[aria-label="Tu mano"]')?.getBoundingClientRect();
  const tope = mano && mano.top > arriba && mano.left < izquierda + ancho && mano.right > izquierda ? mano.top : innerHeight;
  const abajo = tope - arriba - MARGEN;
  const encima = abajo < 320 && b.top - 2 * MARGEN > abajo;
  Object.assign(panel.style, {
    width: `${ancho}px`,
    left: `${izquierda}px`,
    top: encima ? 'auto' : `${arriba}px`,
    bottom: encima ? `${innerHeight - b.top + MARGEN}px` : 'auto',
    maxHeight: `${encima ? b.top - 2 * MARGEN : abajo}px`,
  });
}

/** Falta en iOS 16 y en otros navegadores que el sitio aún admite: ahí el panel no se podría cerrar. */
export const hayPopover = () => 'popover' in HTMLElement.prototype;

export function BotonEmotes({ conTexto }: { conTexto?: boolean }) {
  const emotes = useContext(Contexto);
  const id = useId();
  const boton = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  if (!emotes || !hayPopover()) return null;
  const { recarga, silencio } = emotes;

  const elegir = (n: number) => {
    if (recarga) return;
    // Cerrar primero: el foco vuelve al botón.
    panel.current!.hidePopover();
    emotes.enviar(n);
  };

  return (
    <>
      <button
        ref={boton}
        type="button"
        className={[estilos.boton, conTexto && estilos.conTexto, recarga && estilos.recargando].filter(Boolean).join(' ')}
        style={recarga ? ({ '--recarga': `${recarga}ms` } as CSSProperties) : undefined}
        popoverTarget={id}
        aria-label={recarga ? 'Emotes, recargando' : 'Emotes'}
      >
        <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 3c5 0 9 3.500 9 8s-4 8-9 8c-1 0-2-.1-3-.4L4 21l1.300-4C3.900 15.500 3 13.400 3 11c0-4.500 4-8 9-8Z" />
          <path d="M8.500 12.500q3.500 3 7 0M9 8.500v.5M15 8.500v.5" />
        </svg>
        {conTexto && <span aria-hidden="true">Emotes</span>}
      </button>
      <div
        ref={panel}
        id={id}
        popover="auto"
        role="dialog"
        aria-label="Emotes"
        className={estilos.panel}
        onBeforeToggle={(e) => e.newState === 'open' && colocarPanel(e.currentTarget, boton.current!)}
        onToggle={(e) => e.newState === 'open' && e.currentTarget.querySelector<HTMLElement>('li button')!.focus()}
        // Escape cierra el panel, no cancela la carta elegida.
        onKeyDown={(e) => e.key === 'Escape' && e.stopPropagation()}
      >
        <ul className={estilos.caras} aria-label="Caras">
          {CARAS.map(({ nombre }, n) => (
            <li key={nombre}>
              <button type="button" aria-label={nombre} title={nombre} aria-disabled={!!recarga} onClick={() => elegir(n)}>
                <Cara n={n} />
              </button>
            </li>
          ))}
        </ul>
        <ul className={estilos.frases} aria-label="Frases">
          {FRASES.map((frase, i) => (
            <li key={frase}>
              <button type="button" aria-disabled={!!recarga} onClick={() => elegir(CARAS.length + i)}>
                {frase}
              </button>
            </li>
          ))}
        </ul>
        <button type="button" className={estilos.silenciar} aria-pressed={silencio} onClick={() => emotes.silenciar(!silencio)}>
          {silencio ? 'Emotes silenciados' : 'Silenciar emotes'}
        </button>
      </div>
    </>
  );
}

interface Burbuja {
  id: number;
  de: string;
  n: number;
}

/** Una por persona: la nueva reemplaza a la anterior. */
function Burbujas({ mesa, silencio }: { mesa: MesaBichos; silencio: boolean }) {
  const [burbujas, poner] = useState<Burbuja[]>([]);
  const [dicho, decir] = useState<{ id: number; texto: string } | null>(null);
  const siguiente = useRef(0);
  const actual = useRef({ mesa, silencio });
  actual.current = { mesa, silencio };

  useEffect(
    () =>
      mesa.alEmote?.((de, n) => {
        const { mesa, silencio } = actual.current;
        const propio = de === mesa.yo;
        const texto = CARAS[n]?.nombre ?? FRASES[n - CARAS.length];
        if (!texto || document.hidden || (silencio && !propio) || !mesa.estado.jugadores.some((j) => j.id === de)) return;
        const id = ++siguiente.current;
        poner((antes) => [...antes.filter((b) => b.de !== de), { id, de, n }]);
        if (!propio) decir({ id, texto: `${apodoDe(mesa.estado, de)}: ${texto}` });
        sonido.emote(n < CARAS.length);
      }),
    [mesa.alEmote],
  );

  return (
    <>
      <div className={estilos.capa} aria-hidden="true">
        {burbujas
          .filter((b) => !silencio || b.de === mesa.yo)
          .map((b) => (
            <Globo
              key={b.id}
              burbuja={b}
              apodo={apodoDe(mesa.estado, b.de)}
              alTerminar={() => poner((antes) => antes.filter((x) => x.id !== b.id))}
            />
          ))}
      </div>
      {/* Sin `role="status"`: es el de la narración de la partida. */}
      <div className={estilos.lector}>
        <p className="oculto" aria-live="polite" data-emote-dicho>
          {dicho && <span key={dicho.id}>{dicho.texto}</span>}
        </p>
      </div>
    </>
  );
}

/** El lugar a la vista de esa persona, según la pantalla: su asiento, su panel, su cuerpo o su fila. */
function lugarDe(de: string) {
  for (const selector of [`[data-emote="${CSS.escape(de)}"]`, `[data-ancla="${CSS.escape(`cuerpo:${de}`)}"]`]) {
    for (const el of document.querySelectorAll<HTMLElement>(selector)) {
      const caja = el.getBoundingClientRect();
      if (caja.width && caja.height && caja.bottom > 0 && caja.top < innerHeight) return { el, caja };
    }
  }
  return null;
}

const entre = (min: number, valor: number, max: number) => Math.max(min, Math.min(valor, max));

/**
 * `dentro`: arriba del lugar. `derecha`: al lado de su nombre. `fila`: igual y en chico, para no pisar la de al lado.
 * `arriba`: encima, sin taparlo. `propio`: a un lado de mi cuerpo, que no se toca.
 */
function colocar(globo: HTMLElement, de: string) {
  const lugar = lugarDe(de);
  const lado = lugar?.el.dataset.emoteLado ?? 'dentro';
  // Antes de medir: el nombre y el ancho libre cambian el tamaño.
  globo.dataset.lugar = lugar ? '' : 'sin';
  globo.toggleAttribute('data-compacto', lado === 'fila');
  globo.style.maxWidth = '';
  const alLado = lado === 'derecha' || lado === 'fila';
  if (lugar && alLado) {
    const { el, caja } = lugar;
    // Hasta el botón que tenga a su derecha, como el de expulsar.
    const boton = [...el.parentElement!.querySelectorAll(':scope > button')]
      .map((b) => b.getBoundingClientRect())
      .find((b) => b.left >= caja.right);
    const libre = (boton?.left ?? el.parentElement!.getBoundingClientRect().right) - caja.right - 14;
    globo.style.maxWidth = `${entre(96, libre, 272)}px`;
  }
  const { offsetWidth: ancho, offsetHeight: alto } = globo;
  // La cabecera tiene el turno y el tiempo: ahí no se pone nada.
  const cabecera = document.querySelector('main > header')?.getBoundingClientRect().bottom ?? 0;
  const minimo = Math.max(MARGEN, cabecera + 2);
  // Sin lugar a la vista, con su nombre: arriba en la partida, y abajo donde la página se desplaza.
  let izquierda = 8;
  let arriba = cabecera ? minimo : innerHeight;
  let cola = '';
  if (lugar) {
    const { caja } = lugar;
    const centro = caja.left + caja.width / 2;
    if (alLado) {
      izquierda = caja.right + 12;
      arriba = caja.top + (caja.height - alto) / 2;
      cola = 'izquierda';
    } else if (lado === 'dentro') {
      izquierda = centro - ancho / 2;
      arriba = caja.top + (caja.height > alto ? Math.min(24, caja.height - alto) : (caja.height - alto) / 2);
      cola = 'arriba';
    } else {
      izquierda = lado === 'propio' ? caja.right - ancho - 4 : centro - ancho / 2;
      arriba = lado === 'propio' ? caja.top - 8 : caja.top - alto - 8;
      cola = 'abajo';
    }
  }
  izquierda = entre(MARGEN, izquierda, innerWidth - ancho - MARGEN);
  arriba = entre(minimo, arriba, innerHeight - alto - MARGEN);
  globo.dataset.cola = cola;
  globo.style.left = `${izquierda}px`;
  globo.style.top = `${arriba}px`;
  if (lugar) globo.style.setProperty('--cola', `${entre(14, lugar.caja.left + lugar.caja.width / 2 - izquierda, ancho - 14)}px`);
}

function Globo({ burbuja, apodo, alTerminar }: { burbuja: Burbuja; apodo: string; alTerminar: () => void }) {
  const globo = useRef<HTMLDivElement>(null);
  const { de, n } = burbuja;
  // La pantalla puede haberse reacomodado desde el último dibujo.
  useLayoutEffect(() => colocar(globo.current!, de));
  useEffect(() => {
    const alCambiar = () => colocar(globo.current!, de);
    addEventListener('resize', alCambiar);
    addEventListener('scroll', alCambiar, true);
    const id = setTimeout(alTerminar, DURA_MS);
    return () => {
      removeEventListener('resize', alCambiar);
      removeEventListener('scroll', alCambiar, true);
      clearTimeout(id);
    };
  }, []);
  const cara = CARAS[n];

  return (
    <div ref={globo} className={estilos.lugar} data-burbuja={de} data-emote-n={n}>
      <div className={[estilos.globo, !cara && estilos.frase].filter(Boolean).join(' ')}>
        <span className={estilos.apodo}>{apodo}</span>
        {cara ? (
          <span className={[estilos.cara, estilos[cara.gesto]].join(' ')}>
            <Cara n={n} />
          </span>
        ) : (
          <span>{FRASES[n - CARAS.length]}</span>
        )}
      </div>
    </div>
  );
}
