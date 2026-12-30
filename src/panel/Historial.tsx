// Lo que se jugó en los últimos días.
import { useState } from 'react';
import { escala, gustosDe, inicioDe, PERIODOS, picoDe, porHoras, porJuego, porTramos, resumir, type Periodo } from './calculo';
import type { Partida } from './lector';
import { Icono, Medidor, nombreDe } from './piezas';
import estilos from './Panel.module.css';
import { cuantas, deBloque, deTramo, diaCorto, DIAS, entreFechas, fechaCorta, numero } from './textos';

interface Props {
  /** Null mientras llegan. */
  partidas: readonly Partida[] | null;
  dias: Periodo;
  alCambiarDias: (dias: Periodo) => void;
}

const oRaya = (n: number | null, unidad: string) => (n === null ? '—' : `${numero(n)} ${unidad}`);

export function Historial({ partidas, dias, alCambiarDias }: Props) {
  const [elegido, elegir] = useState('');
  const ahora = Date.now();
  const desde = inicioDe(dias, ahora);
  const todas = partidas?.filter((p) => p.i >= desde) ?? [];
  const juegos = porJuego(todas).map((j) => j.id);
  // El elegido sigue en la lista aunque en este periodo no se haya jugado.
  const opciones = elegido && !juegos.includes(elegido) ? [...juegos, elegido] : juegos;
  const suyas = elegido ? todas.filter((p) => p.j === elegido) : todas;
  return (
    <section className={estilos.historial} aria-label="Historial">
      <div className={estilos.cabeza}>
        <h2>Historial</h2>
        <p className="suave">Sin El Impostor ni los modos de un solo celular: no usan salas.</p>
        <div role="group" aria-label="Periodo">
          {PERIODOS.map((p) => (
            <button key={p} type="button" aria-pressed={dias === p} onClick={() => alCambiarDias(p)}>
              {p} días
            </button>
          ))}
        </div>
        <select aria-label="Juego" value={elegido} onChange={(e) => elegir(e.target.value)}>
          <option value="">Todos los juegos</option>
          {opciones.map((id) => (
            <option key={id} value={id}>
              {nombreDe(id)}
            </option>
          ))}
        </select>
      </div>
      {!partidas ? (
        <p className={`${estilos.tarjeta} ${estilos.vacio}`} role="status">
          Trayendo el historial…
        </p>
      ) : !suyas.length ? (
        <p className={`${estilos.tarjeta} ${estilos.vacio}`} role="status">
          <b>Todavía no hay partidas en estos {dias} días.</b> Las nuevas aparecen aquí solas.
        </p>
      ) : (
        <Graficos partidas={suyas} dias={dias} ahora={ahora} unJuego={!!elegido} />
      )}
    </section>
  );
}

function Graficos({ partidas, dias, ahora, unJuego }: { partidas: readonly Partida[]; dias: Periodo; ahora: number; unJuego: boolean }) {
  const { total, porDia, minutos, terminan } = resumir(partidas, ahora);
  const gustos = gustosDe(partidas);
  const cifras: [string, string][] = [
    [numero(total), total === 1 ? 'partida' : 'partidas'],
    [numero(porDia), 'por día'],
    [oRaya(minutos, 'min'), 'duración típica'],
    [oRaya(terminan, '%'), 'se terminan'],
  ];
  return (
    <>
      <ul className={estilos.cifras}>
        {cifras.map(([valor, que]) => (
          <li key={que}>
            <b>{valor}</b> <span className="suave">{que}</span>
          </li>
        ))}
      </ul>
      <Dias partidas={partidas} dias={dias} ahora={ahora} />
      <Horas partidas={partidas} />
      {!unJuego && <Juegos partidas={partidas} ahora={ahora} />}
      {gustos.length > 0 && (
        <div className={estilos.tarjeta}>
          <h3>Qué prefieren</h3>
          <ul className={estilos.gustos}>
            {gustos.map(({ juego, titulo, parte }) => (
              <li key={titulo}>
                <Icono id={juego} />
                <span>{titulo}</span>
                <Medidor parte={parte} />
                <b>{parte} %</b>
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}

/** Cada cuántas columnas va una fecha, contando desde hoy. */
const CADA_FECHA: Record<Periodo, number> = { 7: 1, 30: 7, 90: 4 };

function Dias({ partidas, dias, ahora }: { partidas: readonly Partida[]; dias: Periodo; ahora: number }) {
  const [tocado, tocar] = useState<number | null>(null);
  const tramos = porTramos(partidas, dias, ahora);
  const maximo = Math.max(...tramos.map((t) => t.total));
  const lineas = escala(maximo);
  const techo = lineas.at(-1)!;
  const masAlto = tramos.findIndex((t) => t.total === maximo);
  const ultimo = tramos.length - 1;
  const visto = tocado === null ? undefined : tramos[tocado];
  return (
    <div className={estilos.tarjeta} onPointerLeave={() => tocar(null)}>
      <div className={estilos.titulo}>
        <h3>{dias > 30 ? 'Partidas por semana' : 'Partidas por día'}</h3>
        <span className="suave">{visto ? deTramo(visto) : entreFechas(tramos[0]!.desde, ahora)}</span>
      </div>
      <div className={estilos.dias}>
        {lineas.map((valor) => (
          <div key={valor} className={estilos.raya} style={{ bottom: `${(valor / techo) * 100}%` }} aria-hidden="true">
            <span>{valor}</span>
          </div>
        ))}
        <ol>
          {tramos.map((tramo, k) => (
            <li key={tramo.desde} data-tocado={k === tocado || undefined} onPointerEnter={() => tocar(k)} onClick={() => tocar(k)}>
              <span className="oculto">{deTramo(tramo)}</span>
              <i style={{ height: `${(tramo.total / techo) * 100}%` }} />
              {k === masAlto && (
                <em style={{ bottom: `calc(${(maximo / techo) * 100}% + 3px)` }} aria-hidden="true">
                  {maximo}
                </em>
              )}
            </li>
          ))}
        </ol>
      </div>
      <div className={estilos.fechas} aria-hidden="true">
        {tramos.map((tramo, k) => (
          <span key={tramo.desde}>{k === ultimo ? 'hoy' : (ultimo - k) % CADA_FECHA[dias] ? '' : dias === 7 ? diaCorto(tramo.desde) : fechaCorta(tramo.desde)}</span>
        ))}
      </div>
    </div>
  );
}

const TONOS = [0, 1, 2, 3, 4];

function Horas({ partidas }: { partidas: readonly Partida[] }) {
  const [tocado, tocar] = useState<[number, number] | null>(null);
  const calor = porHoras(partidas);
  const pico = picoDe(calor)!;
  const tono = (n: number) => (n ? Math.min(4, 1 + Math.floor((n / pico.total) * 3.999)) : 0);
  const cuando = (dia: number, bloque: number) => `${DIAS[dia]} ${deBloque(bloque)}`;
  const fuerte = `Lo más fuerte: ${cuando(pico.dia, pico.bloque)}, hora de Perú.`;
  return (
    <div className={estilos.tarjeta} onPointerLeave={() => tocar(null)}>
      <div className={estilos.titulo}>
        <h3>Horas pico</h3>
        <span className={estilos.leyenda} aria-hidden="true">
          menos{' '}
          {TONOS.map((t) => (
            <i key={t} data-tono={t} />
          ))}{' '}
          más
        </span>
      </div>
      <div className={estilos.calor} role="img" aria-label={`Partidas por día de la semana y hora. ${fuerte}`}>
        {calor.map((fila, dia) => [
          <span key={dia}>{DIAS[dia]!.slice(0, 2)}</span>,
          ...fila.map((n, bloque) => (
            <i key={`${dia}-${bloque}`} data-tono={tono(n)} onPointerEnter={() => tocar([dia, bloque])} onClick={() => tocar([dia, bloque])} />
          )),
        ])}
        <span />
        {calor[0]!.map((_, bloque) => (
          <span key={bloque}>{bloque % 3 ? '' : `${(bloque * 2) % 12 || 12} ${bloque < 6 ? 'am' : 'pm'}`}</span>
        ))}
      </div>
      <p className="suave">{tocado ? `${cuando(...tocado)}: ${cuantas(calor[tocado[0]]![tocado[1]]!, 'partida', 'partidas')}` : fuerte}</p>
    </div>
  );
}

function Juegos({ partidas, ahora }: { partidas: readonly Partida[]; ahora: number }) {
  const juegos = porJuego(partidas);
  const mayor = juegos[0]!.suyas.length;
  return (
    <div className={estilos.tarjeta}>
      <h3>Por juego</h3>
      <table>
        <thead>
          <tr>
            <th scope="col">Juego</th>
            <th scope="col">Partidas</th>
            <th scope="col">Dura</th>
            <th scope="col">Se terminan</th>
          </tr>
        </thead>
        <tbody>
          {juegos.map(({ id, suyas }) => {
            const { minutos, terminan } = resumir(suyas, ahora);
            return (
              <tr key={id}>
                <th scope="row">
                  <span>
                    <Icono id={id} />
                    {nombreDe(id)}
                  </span>
                </th>
                <td>
                  <span className={estilos.barras}>
                    <span className={estilos.largo} aria-hidden="true">
                      <i style={{ width: `${(suyas.length / mayor) * 100}%` }} />
                    </span>
                    {numero(suyas.length)}
                  </span>
                </td>
                <td>{oRaya(minutos, 'min')}</td>
                <td>
                  <span className={estilos.barras}>
                    <Medidor parte={terminan ?? 0} />
                    {oRaya(terminan, '%')}
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
