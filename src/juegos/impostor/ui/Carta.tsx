// La carta de una persona: la caja que se presiona y el texto secreto. Recibe solo el secreto, que no
// dice quién es el impostor; sonido, animación y tiempos dependen únicamente de "presionada o tapada".
import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent, type ReactNode, type RefObject } from 'react';
import { Ajustado } from '../../../ui/Ajustado';
import { Naipe2D } from '../escena/Naipe2D';
import type { Escena } from '../escena/tipos';
import type { Secreto } from '../motor/motor';
import { alzaPara } from './alza';
import estilos from './Ronda.module.css';
import * as sonido from './sonido';
import { useDestape } from './useDestape';

/** Tras pasar el celular, un doble toque no abre la carta de la siguiente persona. */
const ESPERA_MS = 400;

interface Props {
  nombre: string;
  secreto: Secreto;
  faltan: number;
  sinMantener: boolean;
  /** Recién soltada: el naipe de CSS tapa mientras la escena se pone al día. */
  cubre: boolean;
  /** Ignora los toques un momento. */
  recienPasada?: boolean;
  /** La tapa: se abrió algo encima. */
  cerrar: boolean;
  /** La vio al menos medio segundo y ya la tapó. */
  alVer?: () => void;
  alCambiar: (presionada: boolean, alza: number) => void;
  refCaja: (caja: HTMLElement | null) => void;
  refCapa: (capa: HTMLElement | null) => void;
  escena: RefObject<Escena | null>;
  /** Lo que va debajo, junto al botón "Mostrar". */
  children?: ReactNode;
}

export function Carta({ nombre, secreto, faltan, sinMantener, cubre, recienPasada, cerrar, alVer, alCambiar, refCaja, refCapa, escena, children }: Props) {
  const { presionada, visible, gesto, destapar, tapar } = useDestape(() => alVer?.());
  const [bloqueada, ponerBloqueada] = useState(!!recienPasada);
  const [alza, ponerAlza] = useState(0);
  const [sinPuntero, ponerSinPuntero] = useState(false);
  const antes = useRef(false);

  useEffect(() => {
    if (!bloqueada) return;
    const id = setTimeout(() => ponerBloqueada(false), ESPERA_MS);
    return () => clearTimeout(id);
  }, []);

  useLayoutEffect(() => {
    alCambiar(presionada, presionada ? alza : 0);
    if (presionada) sonido.voltear();
    else if (antes.current) sonido.tapar();
    antes.current = presionada;
  }, [presionada]);
  useEffect(() => () => alCambiar(false, 0), []);
  useLayoutEffect(() => {
    if (cerrar) tapar();
  }, [cerrar]);

  const inclinar = (e: PointerEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    escena.current?.inclinar((2 * (e.clientX - r.left)) / r.width - 1, 1 - (2 * (e.clientY - r.top)) / r.height);
  };
  const soltar = () => escena.current?.inclinar(0, 0);

  return (
    <>
      <div className={estilos.hueco}>
        <div className={estilos.carta} ref={refCaja} data-carta>
          <div className={estilos.naipe} data-cubre={cubre || undefined} style={{ translate: `0 ${presionada ? -alza : 0}px` }}>
            <Naipe2D vuelta={presionada} revelada={false} faltan={faltan} carga={0} />
          </div>
          <div className={estilos.alzada} style={{ '--alza': `${presionada ? -alza : 0}px` } as React.CSSProperties}>
            <div className={estilos.capa} ref={refCapa} aria-hidden={sinMantener ? undefined : true} role={sinMantener ? 'status' : undefined}>
              {visible && (
                <div className={estilos.secreto} data-secreto translate="no">
                  <p className={estilos.rotulo}>{secreto.rotulo}</p>
                  <Ajustado className={estilos.palabra!} texto={secreto.palabra} />
                  <p className={estilos.detalle}>{secreto.detalle}</p>
                </div>
              )}
            </div>
          </div>
          {!sinMantener && !presionada && (
            <span className={estilos.ayuda} aria-hidden="true">
              Mantén presionada
            </span>
          )}
          <button
            type="button"
            className={estilos.zona}
            aria-label={`Carta de ${nombre}. Mantén presionada para verla`}
            disabled={sinMantener}
            data-bloqueada={bloqueada || undefined}
            {...gesto}
            // Sin puntero ni tecla (lector de pantalla) no se puede sostener.
            onClick={(e) => e.detail === 0 && ponerSinPuntero(true)}
            onPointerDown={(e) => {
              if (bloqueada) return;
              sonido.activar();
              const caja = e.currentTarget.getBoundingClientRect();
              ponerAlza(alzaPara(e.clientY, caja));
              inclinar(e);
              gesto.onPointerDown(e);
            }}
            onPointerMove={(e) => {
              inclinar(e);
              gesto.onPointerMove(e);
            }}
            onPointerUp={(e) => {
              soltar();
              gesto.onPointerUp(e);
            }}
            onPointerLeave={soltar}
            onKeyDown={(e) => {
              if (bloqueada) return;
              sonido.activar();
              ponerAlza(0);
              gesto.onKeyDown(e);
            }}
          />
        </div>
      </div>
      <div className={estilos.pie}>
        {sinMantener && (
          <button
            type="button"
            onClick={() => {
              if (presionada) return tapar();
              if (bloqueada) return;
              sonido.activar();
              ponerAlza(0);
              destapar('boton');
            }}
          >
            {presionada ? 'Tapar' : 'Mostrar'}
          </button>
        )}
        <p role="status" className={sinPuntero && !sinMantener ? estilos.aviso : 'oculto'}>
          {sinPuntero && !sinMantener ? 'Para verla así, activa «Ver sin mantener presionado» en Opciones.' : ''}
        </p>
        <div className={estilos.accion} inert={presionada}>
          {children}
        </div>
      </div>
    </>
  );
}
