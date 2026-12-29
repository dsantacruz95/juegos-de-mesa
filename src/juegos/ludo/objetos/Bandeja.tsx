// Elegir a quién y qué lanzar. Va dentro de un panel emergente: el de los emotes o el del botón de lanzar.
import { useState, type CSSProperties } from 'react';
import { useEmotes } from '../../../ui/emotes/Emotes';
import { TONOS } from '../escena/colores';
import { OBJETOS, type Objeto } from '../escena/listaDeObjetos';
import type { Color } from '../motor';
import { Simbolo } from '../ui/Simbolo';
import { codigoDe } from './codigo';
import { DibujoDeObjeto } from './Dibujo';
import estilos from './Bandeja.module.css';

export interface Destino {
  color: Color;
  apodo: string;
}

/** `destino`: a quién se tocó; `alElegir` lo cambia. */
export function Bandeja({ destinos, destino, alElegir }: { destinos: readonly Destino[]; destino: Color | null; alElegir(a: Color): void }) {
  const emotes = useEmotes();
  if (!emotes || !destinos.length) return null;
  const a = destinos.find((d) => d.color === destino) ?? destinos[0]!;
  const { silencio, recarga } = emotes;

  if (silencio) {
    return (
      <div className={estilos.bandeja}>
        <p className={estilos.aviso}>Con los emotes silenciados no se puede lanzar nada.</p>
        <button type="button" onClick={() => emotes.silenciar(false)}>
          Activar emotes
        </button>
      </div>
    );
  }
  const lanzar = (objeto: Objeto, boton: HTMLElement) => {
    if (recarga) return;
    boton.closest<HTMLElement>('[popover]')?.hidePopover();
    emotes.enviar(codigoDe(objeto, a.color));
  };

  return (
    <div className={estilos.bandeja}>
      <p className={estilos.aviso} aria-hidden="true">
        Lánzale algo a…
      </p>
      <div className={estilos.destinos} role="group" aria-label="¿A quién?">
        {destinos.map((d) => (
          <button key={d.color} type="button" aria-pressed={d === a} style={{ '--jugador': TONOS[d.color].neon } as CSSProperties} onClick={() => alElegir(d.color)}>
            <Simbolo color={d.color} />
            <span>{d.apodo}</span>
          </button>
        ))}
      </div>
      <div className={estilos.objetos} role="group" aria-label={`Lanzarle a ${a.apodo}`}>
        {OBJETOS.map((o, i) => (
          <button key={o.id} type="button" aria-label={`${o.nombre} para ${a.apodo}`} title={o.nombre} aria-disabled={!!recarga} onClick={(e) => lanzar(i as Objeto, e.currentTarget)}>
            <DibujoDeObjeto objeto={i as Objeto} />
          </button>
        ))}
      </div>
      {!!recarga && <p className={estilos.aviso}>Un momento, estás recargando…</p>}
    </div>
  );
}

/** El botón de lanzar y su panel, donde la pantalla lo pida. */
export function BotonLanzar({ id, className, destinos, destino, alElegir }: { id: string; className?: string; destinos: readonly Destino[]; destino: Color | null; alElegir(a: Color): void }) {
  const emotes = useEmotes();
  const [abierto, abrir] = useState(false);
  if (!emotes || !destinos.length || !('popover' in HTMLElement.prototype)) return null;
  return (
    <>
      <button
        type="button"
        className={`${className ?? ''} ${emotes.silencio ? estilos.apagado : ''}`}
        popoverTarget={id}
        aria-label={emotes.silencio ? 'Lanzar algo (apagado: emotes silenciados)' : 'Lanzar algo'}
      >
        <svg viewBox="0 0 48 48" width="30" height="30" aria-hidden="true">
          <path d="M27 7c6-2 13 2 14 9s-4 8-5 12c-2 5-1 11-7 12-6 2-10-3-9-8s3-7 3-12c0-6-1-11 4-13Z" fill="none" stroke="currentColor" strokeWidth="3.5" />
          <path d="M25 21q7-6 15-4M14 12H5M13 23H3M15 34H7" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" />
        </svg>
      </button>
      <div id={id} popover="auto" role="dialog" aria-label="Lanzar algo" className={estilos.panel} onToggle={(e) => abrir(e.newState === 'open')}>
        {abierto && <Bandeja destinos={destinos} destino={destino} alElegir={alElegir} />}
      </div>
    </>
  );
}
