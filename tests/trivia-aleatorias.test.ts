// Partidas al azar, con gente que entra, se va, se cae y manda cosas a destiempo: nunca se traban ni se contradicen.
import * as v from 'valibot';
import { expect, it } from 'vitest';
import { conectadosDe } from '../src/juegos/trivia/motor';
import { MATERIAS } from '../src/juegos/trivia/preguntas/tipos';
import { aplicarCambio, diferencia } from '../src/juegos/trivia/red/cambios';
import { Guardado } from '../src/juegos/trivia/red/mensajes';
import { vistaPara } from '../src/juegos/trivia/red/vista';
import { DATOS, ids, revisar, sala, semilla } from './trivia-apoyo';

const HORA = 3_600_000;

it.each(Array.from({ length: 48 }, (_, i) => i + 1))('partida %i', (caso) => {
  const azar = semilla(caso * 101);
  const personas = 2 + Math.floor(azar() * 19);
  const equipos = [0, 0, 2, 3, 4][caso % 5]!;
  const s = sala(Math.max(personas, equipos), { equipos, meta: caso % 3 ? 4 : 7, segundos: ([20, 15, 30] as const)[caso % 3]! }, caso);
  const pericia = 0.4 + azar() * 0.6;
  const gente = ids(20);
  const alguien = () => gente[Math.floor(azar() * gente.length)]!;
  expect(s.iniciar()).toBeNull();
  const empezo = s.ahora;
  let vistas = [null, 'a', 'b'].map((para) => vistaPara(s.e, DATOS, para));

  while (s.p.fase !== 'finPartida' && s.ahora - empezo < 3 * HORA) {
    const { p } = s;
    const suerte = azar();
    if (suerte < 0.02) s.hacer({ tipo: 'conexion', conectado: false }, alguien());
    else if (suerte < 0.08) s.hacer({ tipo: 'conexion', conectado: true }, alguien());
    else if (suerte < 0.09) s.hacer({ tipo: 'salir' }, alguien());
    else if (suerte < 0.095 && s.e.jugadores.length > 3) s.hacer({ tipo: 'expulsar' }, alguien());
    else if (suerte < 0.11) s.unir(alguien());
    else if (suerte < 0.13) s.hacer({ tipo: 'girar', ronda: p.ronda }, alguien());
    else if (suerte < 0.15) s.hacer({ tipo: 'elegir', partida: p.id, materia: MATERIAS[Math.floor(azar() * 7)]! }, alguien());
    else if (suerte < 0.17) s.hacer({ tipo: 'quitar', ronda: p.ronda }, alguien());
    else if (p.fase === 'gira' && suerte < 0.6) s.girar();
    else if (p.fase === 'pregunta') {
      for (const k of p.competidores) {
        for (const id of conectadosDe(k, s.e.jugadores)) {
          if (s.p.fase !== 'pregunta' || s.p.ronda !== p.ronda || !(k.id in s.p.va) || azar() < 0.4) continue;
          if (azar() < pericia) s.bien(id);
          else s.mal(id);
        }
      }
    }
    s.pasar(1_000);
    if (!s.e.partida) return;
    revisar(s.e);
    // Rehecha con los cambios, la vista de cada quien es la misma que se le mandaría entera.
    vistas = [null, 'a', 'b'].map((para, i) => {
      const nueva = vistaPara(s.e, DATOS, para);
      const cambio = diferencia(vistas[i]!, nueva);
      if (cambio) expect(aplicarCambio(vistas[i]!, cambio)).toEqual(nueva);
      return nueva;
    });
  }
  // Con alguien siempre conectado termina antes del tope y un desempate.
  expect(s.p.fase).toBe('finPartida');
  const leido = v.safeParse(Guardado, JSON.parse(JSON.stringify(s.e)));
  expect(leido.success && leido.output).toEqual(s.e);
});
