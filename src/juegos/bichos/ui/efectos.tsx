// Animaciones y sonidos que disparan los sucesos nuevos. Al entrar o reconectar no se repite nada.
import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { TRATAMIENTOS } from '../arte/nombres';
import type { CartaId, Suceso } from '../motor';
import type { VistaBichos } from '../red/mensajes';
import estilos from './efectos.module.css';
import * as sonido from './sonido';
import { apodoDe } from './textos';

/** La misma pantalla ancha de la mesa de PC: en ella todo se ve y se oye. */
export const ANCHA = '(min-width: 900px) and (min-height: 560px)';

export function useMedia(consulta: string): boolean {
  return useSyncExternalStore(
    (avisar) => {
      const lista = matchMedia(consulta);
      lista.addEventListener('change', avisar);
      return () => lista.removeEventListener('change', avisar);
    },
    () => matchMedia(consulta).matches,
  );
}

/** Lo que dura a la vista el nombre de quien lo hizo. */
const DURA_MS = 2_500;

interface Efecto {
  id: number;
  tipo: 'entra' | 'sacude' | 'destello';
  quien: string;
}

interface Efectos {
  organos: Map<CartaId, Efecto>;
  /** Cuerpos tocados enteros, por jugador. */
  puestos: Map<string, Efecto>;
  tratamiento: { id: number; nombre: string } | null;
  victoria: boolean;
}

const NINGUNO: Efectos = { organos: new Map(), puestos: new Map(), tratamiento: null, victoria: false };

export const ContextoEfectos = createContext(NINGUNO);
/** Quién jugó a Viti, mientras dure la tregua: la mano adormece las cartas de ataque. */
export const ContextoTregua = createContext<string | null>(null);
/** Quién mira esta pantalla, para que la mano diga de quién es. */
export const ContextoYo = createContext<string | null>(null);
export const useEfectosActivos = () => useContext(ContextoEfectos);

function efectosDe(nuevos: Suceso[], estado: VistaBichos, protegidos: readonly string[]): Efectos {
  const efectos: Efectos = { organos: new Map(), puestos: new Map(), tratamiento: null, victoria: false };
  for (const s of nuevos) {
    if (s.tipo === 'gana') efectos.victoria = true;
    if (!('jugadorId' in s)) continue;
    const marca = (tipo: Efecto['tipo']): Efecto => ({ id: s.id, tipo, quien: apodoDe(estado, s.jugadorId) });
    if (['ladron', 'trasplante', 'error', 'contagio', 'guante', 'frasco', 'cafecito', 'trueque'].includes(s.tipo)) {
      efectos.tratamiento = { id: s.id, nombre: TRATAMIENTOS[s.tipo as keyof typeof TRATAMIENTOS] };
    }
    switch (s.tipo) {
      case 'organo':
      case 'ladron':
        efectos.organos.set(s.organo, marca('entra'));
        break;
      case 'bicho':
        if (s.efecto === 'destruye') efectos.puestos.set(s.duenoId, marca('destello'));
        else efectos.organos.set(s.organo, marca('sacude'));
        break;
      case 'viti':
        if (s.organo !== null) efectos.organos.set(s.organo, marca('destello'));
        break;
      case 'medicina':
      case 'frasco':
        efectos.organos.set(s.organo, marca('destello'));
        break;
      case 'trueque':
        for (const id of [s.jugadorId, s.duenoId]) efectos.puestos.set(id, marca('destello'));
        break;
      case 'trasplante':
        for (const organo of s.organos) efectos.organos.set(organo, marca('entra'));
        break;
      case 'contagio':
        for (const { organo } of s.movidos) efectos.organos.set(organo, marca('sacude'));
        break;
      case 'error':
        for (const id of [s.jugadorId, s.duenoId]) efectos.puestos.set(id, marca('destello'));
        break;
      case 'guante':
        for (const { id } of estado.partida?.puestos ?? []) {
          if (id !== s.jugadorId && !protegidos.includes(id)) efectos.puestos.set(id, marca('destello'));
        }
    }
  }
  return efectos;
}

/** Si otra persona me hizo algo. */
function meAfecta(s: Suceso, yo: string): boolean {
  if (!('jugadorId' in s) || s.jugadorId === yo) return false;
  switch (s.tipo) {
    case 'bicho':
    case 'ladron':
    case 'error':
      return s.duenoId === yo;
    case 'trasplante':
      return s.duenos.includes(yo);
    case 'contagio':
      return s.movidos.some((m) => m.duenoId === yo);
    case 'trueque':
      return s.duenoId === yo;
    default:
      return s.tipo === 'guante';
  }
}

export function useEfectos(estado: VistaBichos, yo: string | null): Efectos {
  const [efectos, poner] = useState(NINGUNO);
  const ultimo = estado.sucesos.at(-1)?.id ?? 0;
  const visto = useRef(ultimo);
  const turno = estado.partida?.turno ?? null;
  const turnoVisto = useRef(turno?.id);
  /** El celular de quien juega suena solo con lo suyo; las pantallas anchas, con cada jugada. */
  const juego = estado.mano !== null && !!estado.partida?.puestos.some((p) => p.id === yo);

  /** Quiénes se libraron de la carta que estaba en el aire. */
  const protegidos = useRef<readonly string[]>([]);

  useLayoutEffect(() => {
    const libres = protegidos.current;
    protegidos.current = estado.partida?.aire?.frenaron ?? [];
    const nuevos = estado.sucesos.filter((s) => s.id > visto.current);
    if (!nuevos.length) return;
    visto.current = ultimo;
    poner(efectosDe(nuevos, estado, libres));

    const gana = nuevos.find((s) => s.tipo === 'gana');
    if (gana) sonido.victoria();
    else {
      if (juego && nuevos.some((s) => meAfecta(s, yo!))) sonido.teAfecta();
      // La Burbuja también es cosa mía si la usé o si frenó mi carta.
      else if (juego && !matchMedia(ANCHA).matches && !nuevos.some((s) => s.tipo === 'burbuja' && (s.jugadorId === yo || turno?.jugadorId === yo))) return;
      const jugada = nuevos.findLast((s) => s.tipo !== 'volteo' && s.tipo !== 'empieza');
      if (jugada) sonido.jugada(jugada);
    }
  }, [ultimo]);

  useEffect(() => {
    if (turno?.id === turnoVisto.current) return;
    turnoVisto.current = turno?.id;
    // La carta en el aire y los pasos de la expansión estrenan turno sin que sea uno nuevo.
    if (juego && turno?.jugadorId === yo && !estado.partida?.aire && !estado.partida?.paso) sonido.miTurno();
  }, [turno?.id]);

  useEffect(() => {
    if (efectos === NINGUNO) return;
    const id = setTimeout(() => poner(NINGUNO), DURA_MS);
    return () => clearTimeout(id);
  }, [efectos]);

  return efectos;
}

/** El órgano que cambió: se mueve y dice quién fue. */
export function Afectado({ organo, mini, children }: { organo: CartaId; mini?: boolean; children: ReactNode }) {
  const efecto = useEfectosActivos().organos.get(organo);
  return (
    <span key={efecto?.id ?? 0} className={[estilos.afectado, efecto && estilos[efecto.tipo]].filter(Boolean).join(' ')}>
      {children}
      {efecto && !mini && (
        <span className={estilos.quien} data-efecto={efecto.tipo} aria-hidden="true">
          {efecto.quien}
        </span>
      )}
    </span>
  );
}

/** Marco sobre el cuerpo entero; va dentro de una celda con `position: relative`. */
export function Destello({ jugador }: { jugador: string }) {
  const efecto = useEfectosActivos().puestos.get(jugador);
  return efecto ? <span key={efecto.id} className={estilos.marco} data-efecto="cuerpo" aria-hidden="true" /> : null;
}

export function NombreDeTratamiento() {
  const { tratamiento } = useEfectosActivos();
  return tratamiento ? (
    <span key={tratamiento.id} className={estilos.tratamiento} aria-hidden="true">
      {tratamiento.nombre}
    </span>
  ) : null;
}

export function BotonSonido() {
  const [silencio, poner] = useState(sonido.estaEnSilencio);
  return (
    <button
      type="button"
      className={estilos.sonido}
      aria-label={silencio ? 'Activar el sonido' : 'Silenciar'}
      onClick={() => {
        sonido.silenciar(!silencio);
        sonido.activar();
        poner(!silencio);
      }}
    >
      <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M4 9h4l5-4v14l-5-4H4Z" />
        <path d={silencio ? 'M16 9l6 6M22 9l-6 6' : 'M16 9q2.500 3 0 6M19 6q5 6 0 12'} />
      </svg>
    </button>
  );
}
