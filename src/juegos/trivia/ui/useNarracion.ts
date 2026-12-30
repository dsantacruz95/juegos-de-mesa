// Lo que pasa, en palabras para el lector de pantalla y con sonido. Nunca antes de que se vea.
import { useEffect, useRef, useState } from 'react';
import { esEquipo, GIRO_MS, RULETA } from '../motor';
import { RUEDA_MS } from '../escena/giro';
import { BANDA } from '../materias';
import { concuerda, esDePersonaje, leer } from './lectura';
import type { MesaTrivia } from './Sala';
import * as sonido from './sonido';
import { LETRAS, nombreDe, unir } from './textos';

export function useNarracion(mesa: MesaTrivia): string {
  const { estado, yo } = mesa;
  const { partida, sucesos, competidores, notas } = estado;
  const [voz, decir] = useState('');
  const clave = partida ? `${partida.id}:${partida.ronda}:${partida.fase}` : '';
  // Al entrar o reconectar no se repite lo que ya pasó.
  const visto = useRef({ clave, suceso: sucesos.at(-1)?.id ?? 0 });

  useEffect(() => {
    const antes = visto.current;
    const ultimo = sucesos.at(-1)?.id ?? antes.suceso;
    visto.current = { clave, suceso: ultimo };
    const dicho = sucesos.flatMap((s) => (s.id > antes.suceso && s.tipo === 'salio' ? [`${s.apodo} salió`] : []));
    const decirTodo = () => dicho.length && decir(`${dicho.join('. ')}.`);
    if (!partida || clave === antes.clave) return void decirTodo();

    const l = leer(estado, partida, yo);
    switch (partida.fase) {
      case 'gira':
        if (l.meToca && l.mando) {
          dicho.push('Te toca girar la ruleta');
          sonido.miTurno();
        } else dicho.push(concuerda(l.turno, 'tiene la ruleta', 'tienen la ruleta'));
        break;
      case 'girando':
        if (partida.desempate) dicho.push(`Desempate entre ${unir(competidores.filter((k) => partida.desempate!.entre.includes(k.id)).map(nombreDe))}`);
        break;
      case 'elige':
        if (l.meToca && l.mando) {
          dicho.push('Elige por qué personaje vas');
          sonido.miTurno();
        } else dicho.push(concuerda(l.turno, 'elige un personaje', 'eligen un personaje'));
        break;
      case 'pregunta':
        if (!l.pregunta) break;
        if (l.va && l.va.por !== 'foco' && l.va.por !== 'doble') dicho.push(`Vas por ${BANDA[l.va.materia].personaje}`);
        dicho.push(`Pregunta ${partida.ronda}, ${BANDA[l.materia!].nombre}. ${l.pregunta.texto} ${l.pregunta.opciones.map((o, i) => `${LETRAS[i]}: ${o}`).join('. ')}`);
        sonido.pregunta();
        break;
      case 'resultado': {
        const nota = l.mio && notas?.[l.mio.id];
        if (nota) dicho.push(nota.acerto ? 'Acertaste' : nota.opcion === null && !l.propia ? 'No respondiste a tiempo' : 'Fallaste');
        if (l.pregunta && l.solucion) dicho.push(`La respuesta era ${l.pregunta.opciones[l.solucion.correcta]}`);
        const ganados = competidores.filter((k) => esDePersonaje(partida.va[k.id]?.por) && notas?.[k.id]?.acerto);
        for (const k of ganados) dicho.push(`${k === l.mio ? (esEquipo(k) ? 'Tu equipo se llevó' : 'Te llevaste') : concuerda(k, 'se llevó', 'se llevaron')} a ${BANDA[partida.va[k.id]!.materia].personaje}`);
        if (ganados.length) sonido.personaje();
        else if (nota) (nota.acerto ? sonido.acierto : sonido.fallo)();
        break;
      }
      case 'finPartida':
        dicho.push('La partida terminó');
        if (partida.ganadores.length) sonido.ganar();
        break;
    }
    decirTodo();
  }, [clave, sucesos.at(-1)?.id]);

  useEffect(() => {
    if (partida?.fase !== 'girando' || partida.hasta === null) return;
    const casilla = BANDA[RULETA[partida.casilla!]!].nombre;
    const id = setTimeout(() => decir(`La ruleta cayó en ${casilla}.`), Math.max(0, partida.hasta - GIRO_MS + RUEDA_MS - mesa.tiempo()));
    return () => clearTimeout(id);
  }, [clave]);

  return voz;
}
