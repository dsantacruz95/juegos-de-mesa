import { useState } from 'react';
import { nombreDeCarta } from '../arte/nombres';
import { Organo } from '../arte/Organo';
import { Simbolo } from '../arte/Simbolo';
import { cartaDe, colorDe } from '../motor';
import { DetalleRival } from './DetalleRival';
import { Afectado, Destello } from './efectos';
import estilos from './Partida.module.css';
import type { MesaBichos } from './Sala';
import { apodoDe, nombreDePila } from './textos';

/** Los demás, en orden de turno, con su cuerpo en pequeño; y el mazo. */
export function Rivales({ mesa }: { mesa: MesaBichos }) {
  const { estado, yo } = mesa;
  const p = estado.partida!;
  const [abierto, abrir] = useState<string | null>(null);
  const detalle = p.puestos.find((puesto) => puesto.id === abierto);
  const { arriba, total } = p.descarte;

  return (
    <>
      <ul className={estilos.rivales} aria-label="Los demás">
        {p.puestos
          .filter((puesto) => puesto.id !== yo)
          .map((puesto) => {
            const apodo = apodoDe(estado, puesto.id);
            const juega = p.turno?.jugadorId === puesto.id;
            const fuera = !estado.jugadores.find((j) => j.id === puesto.id)?.conectado;
            const cuerpo = puesto.cuerpo.map(nombreDePila).join('; ') || 'sin órganos';
            return (
              <li key={puesto.id} data-ancla={`cuerpo:${puesto.id}`}>
                <button
                  type="button"
                  className={[estilos.rival, juega && estilos.enTurno].filter(Boolean).join(' ')}
                  onClick={() => abrir(puesto.id)}
                >
                  <span className={estilos.quien}>
                    {juega && <span aria-hidden="true">▶</span>}
                    <span className={estilos.apodo}>{apodo}</span>
                    <span className={estilos.dato} data-ancla={`mano:${puesto.id}`}>
                      {fuera ? 'sin señal' : `${puesto.cartas} c.`}
                    </span>
                  </span>
                  <span className={estilos.minis}>
                    {puesto.cuerpo.map((pila) => (
                      <span key={pila[0]} data-ancla={`organo:${pila[0]}`}>
                        <Afectado organo={pila[0]!} mini>
                          <Organo pila={pila} mini />
                        </Afectado>
                      </span>
                    ))}
                    {puesto.cuerpo.length === 0 && <span className={estilos.dato}>sin órganos</span>}
                  </span>
                  <span className="oculto">
                    {juega ? 'En turno. ' : ''}
                    {cuerpo}. Ver detalle
                  </span>
                </button>
                <Destello jugador={puesto.id} />
              </li>
            );
          })}
        <li className={estilos.mazo}>
          <span data-ancla="mazo">
            Mazo <b>{p.mazo}</b>
          </span>
          <span data-ancla="descarte">
            Descarte <b>{total}</b>{' '}
            {arriba !== null && cartaDe(arriba).tipo !== 'tratamiento' && (
              <Simbolo color={colorDe(arriba)} nombre={`arriba: ${nombreDeCarta(cartaDe(arriba))}`} />
            )}
          </span>
        </li>
      </ul>
      {detalle && <DetalleRival mesa={mesa} puesto={detalle} alCerrar={() => abrir(null)} />}
    </>
  );
}
