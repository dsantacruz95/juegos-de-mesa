// El cartel de historieta de lo que acaba de pasar. Uno a la vez: el nuevo quita al anterior.
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Ocho, type Pose } from '../arte/Ocho';
import { Rotulo } from '../arte/Rotulo';
import type { Suceso } from '../motor';
import type { VistaOcho } from '../red/mensajes';
import estilos from './Anuncio.module.css';
import { Estrellon } from './Centro';
import { apodoDe } from './textos';
import { alCargar } from './Vuelos';

export interface DatosAnuncio {
  id: number;
  tipo: 'grito' | 'pillado' | 'salta' | 'vuelta' | 'mal';
  /** Quién y qué, en letra normal debajo. */
  detalle: string;
}

const CARTEL: Record<DatosAnuncio['tipo'], { texto: string; gas: string[]; fondo: string; pose: Pose }> = {
  grito: { texto: '¡ÚLTIMA!', gas: ['#ff3bd4', '#0b93d6', '#4fa50e', '#f07d08'], fondo: '#ffcf2e', pose: 'contenta' },
  pillado: { texto: '¡PILLADO!', gas: ['#ff2f55'], fondo: '#ff5470', pose: 'sorprendida' },
  salta: { texto: '¡SALTA!', gas: ['#0b93d6'], fondo: '#4beeff', pose: 'dormida' },
  vuelta: { texto: '¡VUELTA!', gas: ['#8d3bff'], fondo: '#c3a4ff', pose: 'sorprendida' },
  mal: { texto: '¡SÍ GRITÓ!', gas: ['#f07d08'], fondo: '#ffb52e', pose: 'furiosa' },
};

/** Lo mismo que dura su animación. */
const DURA_MS = 1_700;

/** El cartel que merece un suceso, si merece alguno. */
function cartelDe(s: Suceso, estado: VistaOcho, yo: string | null): DatosAnuncio | null {
  const mio = 'jugadorId' in s && s.jugadorId === yo;
  const quien = 'jugadorId' in s ? (mio ? 'Tú' : apodoDe(estado, s.jugadorId)) : '';
  const con = (tipo: DatosAnuncio['tipo'], detalle: string) => ({ id: s.id, tipo, detalle });
  switch (s.tipo) {
    case 'grito':
      return con('grito', mio ? 'Te quedas con una' : `${quien} se queda con una`);
    case 'pillado':
      return con('pillado', s.acusadoId === yo ? `${quien} te pilló: robas ${s.cuantas}` : `${quien} ${mio ? 'pillaste' : 'pilló'} a ${apodoDe(estado, s.acusadoId)}: roba ${s.cuantas}`);
    case 'acusa_mal':
      return con('mal', `${quien} ${mio ? 'robas' : 'roba'} ${s.cuantas}`);
    case 'salta':
      return con('salta', `${quien} ${mio ? 'pierdes' : 'pierde'} el turno`);
    case 'vuelta':
      return con('vuelta', 'Ahora al revés');
    default:
      return null;
  }
}

/**
 * El cartel de las novedades. Se usa en la raíz de la sala, que sigue montada entre partidas,
 * y lo que devuelve va tal cual a `<Partida />`.
 */
export function useAnuncio(estado: VistaOcho | null, yo: string | null) {
  const ultimo = estado?.sucesos.at(-1)?.id ?? 0;
  /** Al entrar o recargar no se repite lo que ya pasó. */
  const visto = useRef<number | null>(null);
  if (visto.current === null && estado) {
    visto.current = ultimo;
    // Se llama al pintar, antes de que monte la mesa: así se sabe si el reparto es nuevo.
    alCargar(ultimo);
  }
  const [anuncio, poner] = useState<DatosAnuncio | null>(null);
  useEffect(() => {
    if (!estado || visto.current === null) return;
    const nuevos = estado.sucesos.filter((s) => s.id > visto.current!);
    visto.current = Math.max(visto.current, ultimo);
    if (!nuevos.length) return;
    // La partida que terminó o se reparte de nuevo no arrastra carteles.
    if (nuevos.some((s) => s.tipo === 'gana' || s.tipo === 'empieza' || s.tipo === 'partida_detenida')) return poner(null);
    if (document.hidden) return poner(null);
    const cartel = nuevos.map((s) => cartelDe(s, estado, yo)).findLast((c) => c !== null);
    if (cartel) poner(cartel);
  }, [ultimo]);
  useEffect(() => {
    const ocultar = () => document.hidden && poner(null);
    document.addEventListener('visibilitychange', ocultar);
    return () => document.removeEventListener('visibilitychange', ocultar);
  }, []);
  return { anuncio, alTerminarAnuncio: () => poner(null) };
}

export function Anuncio({ dato, alTerminar }: { dato: DatosAnuncio; alTerminar?: () => void }) {
  // Con un plazo y no con `animationend`: con movimiento reducido no hay animación que termine.
  useEffect(() => {
    if (!alTerminar) return;
    const id = setTimeout(alTerminar, DURA_MS);
    return () => clearTimeout(id);
  }, [dato.id]);
  const { texto, gas, fondo, pose } = CARTEL[dato.tipo];
  return (
    <div key={dato.id} className={estilos.anuncio} style={{ '--cartel': fondo } as CSSProperties} data-anuncio={dato.tipo} aria-hidden="true">
      <Estrellon className={estilos.estrellon} puntas={20} hondo={0.8} />
      <Rotulo texto={texto} gas={gas} suelto sinNombre className={estilos.texto} />
      <span className={estilos.detalle}>{dato.detalle}</span>
      <Ocho pose={pose} className={estilos.ocho} />
    </div>
  );
}
