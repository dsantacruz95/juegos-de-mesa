import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { Foto } from '../../../ui/Foto';
import { Reverso } from '../arte/Carta';
import { Organo } from '../arte/Organo';
import { sanos, SANOS_PARA_GANAR } from '../motor';
import { DetalleRival } from './DetalleRival';
import { Afectado, Destello } from './efectos';
import { PierdeTurno } from './Expansion';
import estilos from './Partida.module.css';
import type { MesaBichos } from './Sala';
import { apodoDe, nombreDePila } from './textos';
import { tonoDe } from './tonos';

/** Si a alguien no le alcanza este ancho, todos van con el ícono, que en chico se distingue mejor que la cara. */
const CON_CARA = 28;
/** Ancho máximo del órgano según cuántos rivales hay. */
const TOPES = [80, 80, 64, 52, 64, 64];
const SEPARA = 4;

interface Medida {
  ancho: number;
  alto: number;
  zonaAncho: number;
  zonaAlto: number;
}

/** El tamaño de cada panel: depende de la pantalla y de cuántos son, no de lo que lleva dentro. */
function useMedidas(cuantos: number) {
  const lista = useRef<HTMLUListElement>(null);
  const [medidas, poner] = useState<Medida[]>([]);
  // La forma del panel cambia el hueco de los órganos: se vuelve a observar tras cada medida.
  useLayoutEffect(() => {
    const medir = () => {
      const nuevas = [...(lista.current?.children ?? [])].map((li) => {
        const zona = li.querySelector('[data-zona]')!;
        return { ancho: li.clientWidth, alto: li.clientHeight, zonaAncho: zona.clientWidth, zonaAlto: zona.clientHeight };
      });
      poner((antes) => (JSON.stringify(antes) === JSON.stringify(nuevas) ? antes : nuevas));
    };
    medir();
    const observador = new ResizeObserver(medir);
    lista.current!.querySelectorAll('li, [data-zona]').forEach((e) => observador.observe(e));
    return () => observador.disconnect();
  }, [cuantos, medidas]);
  return [lista, medidas] as const;
}

/** En una fila o en dos, lo que deje los órganos más grandes. */
function acomodar(m: Medida, huecos: number, tope: number) {
  let mejor = { columnas: huecos, ancho: 0 };
  for (const columnas of [huecos, Math.ceil(huecos / 2)]) {
    const filas = Math.ceil(huecos / columnas);
    const ancho = Math.min(
      tope,
      (m.zonaAncho - SEPARA * (columnas - 1)) / columnas,
      (((m.zonaAlto - SEPARA * (filas - 1)) / filas) * 6) / 7,
    );
    if (ancho > mejor.ancho * 1.15) mejor = { columnas, ancho };
  }
  return { columnas: mejor.columnas, ancho: Math.floor(Math.max(26, mejor.ancho)) };
}

const entre = (min: number, valor: number, max: number) => Math.round(Math.min(max, Math.max(min, valor)));

/** Los demás, en orden de turno: se reparten el alto libre. */
export function Rivales({ mesa }: { mesa: MesaBichos }) {
  const { estado, yo } = mesa;
  const p = estado.partida!;
  const [abierto, abrir] = useState<string | null>(null);
  const detalle = p.puestos.find((puesto) => puesto.id === abierto);
  const rivales = p.puestos.filter((puesto) => puesto.id !== yo);
  const [lista, medidas] = useMedidas(rivales.length);
  const paneles = rivales.map((puesto, i) => {
    const m = medidas[i] ?? { ancho: 0, alto: 0, zonaAncho: 0, zonaAlto: 0 };
    const huecos = Math.max(SANOS_PARA_GANAR, puesto.cuerpo.length);
    return { m, ...acomodar(m, huecos, TOPES[rivales.length]!) };
  });
  const mini = paneles.some(({ ancho }) => ancho < CON_CARA);

  return (
    <>
      <ul ref={lista} className={estilos.rivales} aria-label="Los demás" data-n={rivales.length}>
        {rivales.map((puesto, i) => {
          const apodo = apodoDe(estado, puesto.id);
          const juega = p.turno?.jugadorId === puesto.id;
          const fuera = !estado.jugadores.find((j) => j.id === puesto.id)?.conectado;
          const cuerpo = puesto.cuerpo.map(nombreDePila).join('; ') || 'sin órganos';
          const { m, columnas, ancho } = paneles[i]!;
          // Alto: todo apilado y con su mano a la vista. Ancho y bajo: el nombre a un lado.
          const forma = m.alto >= 150 ? 'alto' : m.ancho >= 260 ? 'lado' : 'chico';
          const medidasCss = {
            ...tonoDe(p.puestos, puesto.id),
            '--cara': `${entre(36, m.alto * 0.18, 80)}px`,
            '--naipe': `${entre(28, m.alto * 0.2, 80)}px`,
          } as CSSProperties;
          return (
            <li key={puesto.id} data-ancla={`cuerpo:${puesto.id}`} style={medidasCss}>
              <button
                type="button"
                className={[estilos.rival, estilos[forma], juega && estilos.enTurno].filter(Boolean).join(' ')}
                onClick={() => abrir(puesto.id)}
              >
                <span className={estilos.quien}>
                  <Foto foto={estado.fotos?.[puesto.id]} nombre={apodo} className={estilos.foto} />
                  <span className={estilos.apodo}>{apodo}</span>
                  <span className={estilos.dato} data-ancla={forma === 'alto' ? undefined : `mano:${puesto.id}`}>
                    {fuera ? 'sin señal' : `${puesto.cartas} c.`}
                  </span>
                </span>
                {forma === 'alto' && (
                  <span className={estilos.abanico} data-ancla={`mano:${puesto.id}`} aria-hidden="true">
                    {Array.from({ length: puesto.cartas }, (_, k) => (
                      <Reverso key={k} />
                    ))}
                  </span>
                )}
                <span className={estilos.zona} data-zona="">
                  <span
                    className={estilos.minis}
                    style={{ '--ancho': `${ancho}px`, width: columnas * ancho + (columnas - 1) * SEPARA } as CSSProperties}
                  >
                    {puesto.cuerpo.map((pila) => (
                      <span key={pila[0]} data-ancla={`organo:${pila[0]}`}>
                        <Afectado organo={pila[0]!} mini={ancho < 44}>
                          <Organo pila={pila} mini={mini} />
                        </Afectado>
                      </span>
                    ))}
                    {Array.from({ length: Math.max(0, SANOS_PARA_GANAR - puesto.cuerpo.length) }, (_, k) => (
                      <span key={`hueco-${k}`} className={mini ? estilos.huecoMini : estilos.hueco} aria-hidden="true" />
                    ))}
                  </span>
                </span>
                {m.alto >= 240 && (
                  <span className={estilos.lleva} aria-hidden="true">
                    <span className={estilos.avance}>
                      {Array.from({ length: SANOS_PARA_GANAR }, (_, k) => (
                        <i key={k} className={k < sanos(puesto.cuerpo) ? estilos.lleno : undefined} />
                      ))}
                    </span>
                    {sanos(puesto.cuerpo)} de {SANOS_PARA_GANAR} sanos
                  </span>
                )}
                {sanos(puesto.cuerpo) === SANOS_PARA_GANAR - 1 && <span className={estilos.falta}>¡Le falta 1!</span>}
                <span className="oculto">
                  {juega ? 'En turno. ' : ''}
                  {p.saltados.includes(puesto.id) ? 'Pierde su próximo turno. ' : ''}
                  {cuerpo}. Ver detalle
                </span>
              </button>
              <PierdeTurno mesa={mesa} jugador={puesto.id} />
              <Destello jugador={puesto.id} />
            </li>
          );
        })}
      </ul>
      {detalle && <DetalleRival mesa={mesa} puesto={detalle} alCerrar={() => abrir(null)} />}
    </>
  );
}
