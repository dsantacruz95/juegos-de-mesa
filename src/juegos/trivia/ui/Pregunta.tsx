// La pregunta y sus cuatro opciones. Solo hay botones si a esta pantalla le toca responder.
import { useEffect, useState } from 'react';
import { BANDA } from '../materias';
import { esEquipo, respondenDe, type Competidor } from '../motor';
import { esDePersonaje } from './lectura';
import type { DePartida } from './Partida';
import estilos from './Pregunta.module.css';
import { Personaje } from './Personaje';
import { Focos, Gente, Reloj } from './Piezas';
import * as sonido from './sonido';
import { LETRAS } from './textos';

export function Pregunta({ mesa, partida, l }: DePartida) {
  const { estado, yo, tiempo } = mesa;
  const { jugadores, competidores, respondieron, opciones: reglas, mia } = estado;
  const { ronda, hasta, va: van } = partida;
  const { mio, va, materia } = l;
  const { texto, opciones } = l.pregunta!;
  const votos = mia?.votos ?? {};
  const quitadas = mia?.quitadas ?? [];
  const enEquipo = !!mio && esEquipo(mio);
  // Se marca al tocar, sin esperar la ida y vuelta; si no valió, se desmarca.
  const [tocada, tocar] = useState<number | null>(null);
  useEffect(() => mesa.alNegado(() => tocar(null)), [mesa.alNegado]);
  const suya = (yo === null ? undefined : votos[yo]) ?? (tocada !== null && !quitadas.includes(tocada) ? tocada : null);
  const respondi = suya !== null;
  const puede = !!va && hasta !== null && (enEquipo || !respondi);

  const responder = (i: number) => {
    if (!puede || quitadas.includes(i) || suya === i) return;
    sonido.elegir();
    tocar(i);
    mesa.responder(ronda, i);
  };

  // Con teclado: la letra de la opción o su número.
  useEffect(() => {
    if (!puede) return;
    const alPulsar = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.altKey || e.metaKey || e.repeat || document.querySelector('dialog[open], [popover]:popover-open')) return;
      const i = 'abcd'.indexOf(e.key.toLowerCase());
      const n = i < 0 ? '1234'.indexOf(e.key) : i;
      if (e.key.length === 1 && n >= 0) responder(n);
    };
    addEventListener('keydown', alPulsar);
    return () => removeEventListener('keydown', alPulsar);
  });

  const responden = respondenDeVista(competidores, van, jugadores);
  const listos = responden.filter((id) => respondieron & (1 << jugadores.findIndex((j) => j.id === id))).length;
  const personaje = esDePersonaje(va?.por);

  return (
    <div className={estilos.pregunta} data-personaje={personaje || undefined}>
      <div className={estilos.tarjeta}>
        <div className={estilos.cabeza}>
          <span className={estilos.materia}>{BANDA[materia!].nombre}</span>
          <Personaje de={materia!} />
          <Reloj hasta={hasta} total={reglas.segundos * 1_000} tiempo={tiempo} alApurar={puede ? sonido.apura : undefined} />
        </div>
        {personaje && <p className={estilos.por}>¡Vas por {BANDA[va!.materia].personaje}!</p>}
        <h2 className={estilos.texto} data-largo={texto.length > 55 || undefined}>
          {texto}
        </h2>
      </div>
      <ul className={estilos.opciones} aria-label="Opciones">
        {opciones.map((opcion, i) => {
          const fuera = quitadas.includes(i);
          const dentro = (
            <>
              <u aria-hidden="true">{LETRAS[i]}</u>
              <span>{opcion}</span>
              {enEquipo && (
                <span className={estilos.votos}>
                  {Object.entries(votos).map(([id, voto]) => voto === i && <Gente key={id} estado={estado} id={id} color={l.color(mio!)} />)}
                </span>
              )}
            </>
          );
          return (
            <li key={i}>
              {va ? (
                <button
                  type="button"
                  data-mia={suya === i || undefined}
                  data-fuera={fuera || undefined}
                  aria-pressed={suya === i}
                  aria-disabled={fuera || (!puede && suya !== i)}
                  onClick={() => responder(i)}
                >
                  {dentro}
                  {fuera && <span className="oculto"> (borrada)</span>}
                </button>
              ) : (
                <div>{dentro}</div>
              )}
            </li>
          );
        })}
      </ul>
      <p className={estilos.nota}>
        {va && !personaje && <Focos n={mio!.focos} />}
        <span>{nota({ l, respondi, enEquipo, desempate: !!partida.desempate, mira: !mio, tablero: yo === null && mesa.esAnfitrion })}</span>
      </p>
      <div className={estilos.abajo}>
        {va && (
          <button
            type="button"
            className={estilos.quita}
            aria-disabled={!mio!.comodin || !puede}
            onClick={() => mio!.comodin && puede && mesa.quitar(ronda)}
          >
            {mio!.comodin ? 'Quita dos' : 'Quita dos: usado'}
          </button>
        )}
        <p className={estilos.van}>
          Respondieron {listos} de {responden.length}
        </p>
        <span className={estilos.gente} data-muchos={responden.length > 10 || undefined}>
          {responden.map((id) => {
            const i = jugadores.findIndex((j) => j.id === id);
            const k = competidores.find((c) => c.miembros.includes(id))!;
            return <Gente key={id} estado={estado} id={id} color={l.color(k)} ancla listo={!!(respondieron & (1 << i))} />;
          })}
        </span>
      </div>
    </div>
  );
}

const respondenDeVista = (competidores: Competidor[], va: DePartida['partida']['va'], jugadores: DePartida['mesa']['estado']['jugadores']) =>
  respondenDe({ competidores, va } as Parameters<typeof respondenDe>[0], jugadores);

interface DeNota {
  l: DePartida['l'];
  respondi: boolean;
  enEquipo: boolean;
  desempate: boolean;
  mira: boolean;
  tablero: boolean;
}

function nota({ l, respondi, enEquipo, desempate, mira, tablero }: DeNota): string {
  if (!l.va) return tablero ? 'Todos responden desde su celular.' : desempate ? 'Desempatan quienes iban primero.' : mira ? 'Estás mirando.' : 'Entras en la siguiente pregunta.';
  if (respondi) return enEquipo ? 'Vale lo más votado: puedes cambiar hasta que cierre.' : 'Ya respondiste. A ver los demás…';
  if (desempate) return 'Desempate: quien acierta, sigue.';
  const solo = l.propia ? (enEquipo ? ' Solo la ve tu equipo.' : ' Solo la ves tú.') : '';
  switch (l.va.por) {
    case 'personaje':
      return `Si fallas, quedan 2 focos.${solo}`;
    case 'viti':
      return 'Si fallas, no pierdes tus focos.';
    case 'doble':
      return 'Con la ruleta ganas 2 focos.';
    case 'foco':
      return 'Si aciertas, ganas 1 foco.';
  }
}
