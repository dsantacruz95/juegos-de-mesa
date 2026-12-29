// Banco de las animaciones: la mesa con sus carteles y sonidos de verdad, y los sucesos que le mande la prueba.
// Parámetros: jugadores=6 · parejas · espera (todavía sin repartir) · una=j3 · poses (solo el personaje).
// En la página: `hacer({ sucesos, partida, cartas, mano })` es un envío de quien dirige y `quitar()` desmonta la mesa.
import { useState } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import '../../src/estilos/base.css';
import { Definiciones } from '../../src/juegos/ocho-locos/arte/Definiciones';
import { POSES } from '../../src/juegos/ocho-locos/arte/loco';
import { Ocho } from '../../src/juegos/ocho-locos/arte/Ocho';
import type { CartaId, DatosSuceso, Partida as DatosPartida } from '../../src/juegos/ocho-locos/motor';
import type { PartidaPublica, VistaOcho } from '../../src/juegos/ocho-locos/red/mensajes';
import { useAnuncio } from '../../src/juegos/ocho-locos/ui/Anuncio';
import type { MesaOcho } from '../../src/juegos/ocho-locos/ui/mesa';
import { Partida } from '../../src/juegos/ocho-locos/ui/Partida';
import { BotonSonido } from '../../src/juegos/ocho-locos/ui/sonido';

const AHORA = 1_000_000;
const q = new URLSearchParams(location.search);
const APODOS = ['Ana', 'Beto', 'Caro', 'Dani', 'Eli', 'Fito', 'Gina', 'Hugo'].slice(0, Number(q.get('jugadores') ?? 6));
const ids = APODOS.map((_, i) => `j${i}`);
const MANO = [4, 14, 28, 42, 56, 62, 96] as CartaId[];
const conUna = q.get('una')?.split(',') ?? [];

const PARTIDA: PartidaPublica = {
  fase: 'turno',
  puestos: ids.map((id, i) => ({ id, cartas: conUna.includes(id) ? 1 : i ? 3 + i : MANO.length })),
  turno: { id: 40, jugadorId: 'j1', limite: AHORA + 24_000, robo: false },
  sentido: 1,
  color: 'cian',
  castigo: 0,
  ventanas: conUna.map((jugadorId, i) => ({ id: 30 + i, jugadorId, minimo: AHORA, volvio: false, acusaron: [] })),
  ganadores: [],
  mazo: 46,
  descarte: { arriba: [27, 9, 61, 55, 29] as CartaId[], total: 14 },
  manos: null,
};

const INICIAL: VistaOcho = {
  codigo: 'K7MQ2R',
  titulo: 'Sala de Ana',
  ubicacion: 'PE' as VistaOcho['ubicacion'],
  conClave: false,
  enLobby: true,
  entradaAbierta: true,
  anfitrionId: 'j0',
  fotos: {},
  quietoEn: null,
  opciones: { parejas: q.has('parejas'), acumular: true, hastaQueSalga: false, segundos: 30 },
  jugadores: ids.map((id, i) => ({ id, apodo: APODOS[i]!, conectado: true })),
  marcador: {},
  partida: q.has('espera') ? null : PARTIDA,
  mano: q.has('espera') ? null : MANO,
  robada: null,
  grite: false,
  sucesos: q.has('espera') ? [] : [{ id: 1, tipo: 'empieza', jugadorId: 'j1' }],
};

interface Envio {
  sucesos: DatosSuceso[];
  partida?: Partial<PartidaPublica> & Partial<Pick<DatosPartida, 'turno'>>;
  /** Cuántas cartas le quedan a cada quien. */
  cartas?: Record<string, number>;
  mano?: number[];
}

function enviar(e: VistaOcho, { sucesos, partida, cartas, mano }: Envio): VistaOcho {
  const previa = e.partida ?? PARTIDA;
  const ultimo = e.sucesos.at(-1)?.id ?? 0;
  return {
    ...e,
    mano: (mano as CartaId[]) ?? e.mano ?? MANO,
    partida: { ...previa, ...partida, puestos: previa.puestos.map((p) => ({ ...p, cartas: cartas?.[p.id] ?? p.cartas })) },
    sucesos: [...e.sucesos, ...sucesos.map((s, i) => ({ ...s, id: ultimo + i + 1 }))],
  };
}

const nada = () => {};

function Banco() {
  const [estado, poner] = useState(INICIAL);
  const [puesta, ponerMesa] = useState(true);
  const anuncio = useAnuncio(estado, 'j0');
  Object.assign(window, {
    hacer: (envio: Envio) => flushSync(() => poner((e) => enviar(e, envio))),
    quitar: () => flushSync(() => ponerMesa(false)),
  });
  if (!puesta || !estado.partida) return <p>Sin mesa</p>;
  const mesa: MesaOcho = {
    estado,
    yo: 'j0',
    esAnfitrion: true,
    tiempo: () => AHORA,
    alNegado: () => nada,
    jugar: nada,
    robar: nada,
    pasar: nada,
    gritar: nada,
    acusar: nada,
    mezclar: nada,
    sentarse: nada,
    iniciar: nada,
    expulsar: nada,
    cerrarEntrada: nada,
    salir: nada,
  };
  return <Partida mesa={mesa} {...anuncio} botones={<BotonSonido />} />;
}

createRoot(document.getElementById('root')!).render(
  <>
    <Definiciones />
    {q.has('poses') ? (
      <div style={{ display: 'flex', gap: 24, padding: 24 }}>
        {POSES.map((pose) => (
          <div key={pose} style={{ textAlign: 'center' }}>
            <Ocho pose={pose} style={{ width: 190, height: 276 }} />
            <p>{pose}</p>
            <Ocho pose={pose} style={{ width: 44, height: 64 }} />
          </div>
        ))}
      </div>
    ) : (
      <Banco />
    )}
  </>,
);
