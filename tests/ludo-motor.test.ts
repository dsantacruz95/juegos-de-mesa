import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { claveDeSitio, compartida, duraDe, lugarDe, RECORRIDO, type Color } from '../src/juegos/ludo/motor';
import { sala } from './ludo-apoyo';

/** El avance de `color` que cae en esa casilla común. */
const en = (color: Color, casilla: number) => (casilla - color * 13 + 52) % 52;

/** Sala lista, con las fichas donde se pidan. */
function jugando(personas = 2, opciones = {}, turno: Color = 0) {
  const s = sala(personas, opciones);
  s.iniciar(turno);
  return s;
}

describe('motor de Ludo: no depende de salas, red ni pantalla', () => {
  it('de fuera solo importa tipos y constantes del núcleo, nada de Firebase', () => {
    const carpeta = join(__dirname, '../src/juegos/ludo');
    const archivos = [...readdirSync(join(carpeta, 'motor')).map((f) => join(carpeta, 'motor', f)), join(carpeta, 'guion.ts')];
    const fuera = archivos.flatMap((archivo) =>
      [...readFileSync(archivo, 'utf8').matchAll(/(?:from|import\()\s*'([^']+)'/g)]
        .map((m) => m[1]!)
        .filter((ruta) => !ruta.startsWith('./')),
    );
    expect(new Set(fuera)).toEqual(new Set(['../../../sala/nucleo/juego']));
    expect(readFileSync(join(__dirname, '../src/sala/nucleo/juego.ts'), 'utf8')).not.toMatch(/^import (?!type )/m);
  });
});

describe('tablero', () => {
  it('52 casillas distintas, cada salida separada 13 y pasos de una casilla para los cuatro colores', () => {
    expect(new Set(RECORRIDO.map(String)).size).toBe(52);
    for (const color of [0, 1, 2, 3] as const) {
      expect(compartida(color, 0)).toBe(color * 13);
      expect(compartida(color, 51)).toBeNull();
      for (let a = 0; a < 55; a++) {
        const [x1, y1] = lugarDe(color, 0, a);
        const [x2, y2] = lugarDe(color, 0, a + 1);
        // En las cuatro esquinas de los brazos el paso es en diagonal.
        expect(Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1))).toBe(1);
      }
    }
    expect(claveDeSitio(0, 13)).toBe(claveDeSitio(1, 0));
    expect(claveDeSitio(0, 52)).not.toBe(claveDeSitio(1, 52));
  });
});

describe('empezar', () => {
  it('reparte casas enfrentadas; con todos faltan dos y en parejas, cuatro (CL2, CL3)', () => {
    expect(sala(1).hacer({ tipo: 'iniciar' })).toBe('faltan_jugadores');
    expect(sala(3, { modo: 'parejas' }).hacer({ tipo: 'iniciar' })).toBe('faltan_jugadores');
    const s = jugando(4);
    expect(s.e.jugadores.map((j) => j.color)).toEqual([0, 2, 1, 3]);
    expect(s.p.puestos.map((x) => x.color)).toEqual([0, 1, 2, 3]);
    expect(s.p.puestos[0]!.fichas).toEqual([-1, -1, -1, -1]);
    expect(s.hacer({ tipo: 'iniciar' })).toBe('en_curso');
    expect(s.hacer({ tipo: 'unir', apodo: 'Eli' }, 'j4')).toBe('sala_llena');
  });

  // La pantalla que entra sitúa los sucesos con esa hora: en cero, lo que se cuenta quedaría congelado.
  it('al empezar, la vista ya lleva la hora de la sala', () => {
    const s = jugando(2);
    expect(s.e.privado.revisado).toBe(s.ahora);
  });

  it('en rápido son dos fichas y una empieza en la salida; se sale con 1 o 6 y solo el 6 repite', () => {
    const s = jugando(2, { largo: 'rapido' });
    expect(s.puesto(0).fichas).toEqual([0, -1]);
    s.tirar(1);
    expect(s.p.turno!.paso).toBe('elegir');
    s.mover(1);
    expect(s.puesto(0).fichas).toEqual([0, 0]);
    expect(s.p.turno!.color).toBe(2);
  });

  it('las opciones y las casas no se tocan con la partida en curso; antes, sí (CL4)', () => {
    const s = sala(2);
    expect(s.hacer({ tipo: 'color', color: 2 })).toBe('color_ocupado');
    expect(s.hacer({ tipo: 'color', color: 3 })).toBeNull();
    expect(s.hacer({ tipo: 'acomodar', quien: 'j1', color: 3 })).toBeNull();
    expect(s.e.jugadores.map((j) => j.color)).toEqual([2, 3]);
    expect(s.hacer({ tipo: 'opciones', opciones: { modo: 'todos', largo: 'rapido', segundos: null } })).toBeNull();
    s.iniciar(2);
    expect(s.p.turno!.limite).toBeNull();
    expect(s.hacer({ tipo: 'color', color: 0 })).toBe('en_curso');
    expect(s.hacer({ tipo: 'acomodar', quien: 'j1', color: 0 })).toBe('en_curso');
    expect(s.hacer({ tipo: 'opciones', opciones: s.e.opciones })).toBe('en_curso');
  });
});

describe('tirar y mover', () => {
  it('todas en la base: 1 a 5 pasa; con 6 sale sin avanzar y vuelve a tirar (CL10, CL11, CL13)', () => {
    const s = jugando();
    s.tirar(5);
    expect(s.ultimo('dado')).toMatchObject({ n: 5, nada: 'sin_jugada' });
    expect(s.p.turno!.color).toBe(2);
    s.tirar(6);
    expect(s.ultimo('mueve')).toMatchObject({ color: 2, de: -1, a: 0, solo: 'unica' });
    expect(s.p.turno).toMatchObject({ color: 2, paso: 'tirar', seises: 1 });
  });

  it('con dos jugadas distintas espera la elección; con fichas juntas es una sola (CL12, CL21)', () => {
    const s = jugando();
    s.poner(0, 3, 10, -1, -1);
    s.tirar(2);
    expect(s.p.turno).toMatchObject({ paso: 'elegir', dado: 2 });
    expect(s.mover(2)).toBe('jugada_invalida');
    expect(s.mover(1)).toBeNull();
    expect(s.puesto(0).fichas).toEqual([3, 12, -1, -1]);
    s.poner(2, 7, 7, -1, -1);
    s.tirar(3);
    expect(s.puesto(2).fichas).toEqual([10, 7, -1, -1]);
  });

  it('el doble toque, lo atrasado, lo de otro y lo inventado se rechazan (CL8, CL9)', () => {
    const s = jugando();
    s.poner(0, 3, 10, -1, -1);
    s.dado(2);
    const turnoId = s.p.turno!.id;
    expect(s.hacer({ tipo: 'tirar', turnoId }, 'j1')).toBe('no_es_tu_turno');
    expect(s.hacer({ tipo: 'mover', turnoId, ficha: 0 })).toBe('jugada_invalida');
    expect(s.hacer({ tipo: 'tirar', turnoId })).toBeNull();
    const version = s.e.version;
    const antes = JSON.stringify(s.e.partida);
    expect(s.hacer({ tipo: 'tirar', turnoId })).toBe('no_es_tu_turno');
    expect(s.hacer({ tipo: 'tirar', turnoId: s.p.turno!.id })).toBe('jugada_invalida');
    expect(s.hacer({ tipo: 'mover', turnoId: 999, ficha: 0 })).toBe('no_es_tu_turno');
    expect(s.hacer({ tipo: 'mover', turnoId: s.p.turno!.id, ficha: 7 })).toBe('jugada_invalida');
    expect([s.e.version, JSON.stringify(s.e.partida)]).toEqual([version, antes]);
    expect(s.e.sucesos.filter((x) => x.tipo === 'dado')).toHaveLength(1);
  });

  it('el tercer 6 seguido no se juega y pasa; lo ya movido se queda (CL14)', () => {
    const s = jugando();
    s.poner(0, 3, -1, -1, -1);
    s.tirar(6);
    s.mover(0);
    s.tirar(6);
    s.mover(0);
    expect(s.p.turno!.seises).toBe(2);
    s.tirar(6);
    expect(s.ultimo('dado')).toMatchObject({ nada: 'tres_seis' });
    expect(s.puesto(0).fichas).toEqual([15, -1, -1, -1]);
    expect(s.p.turno).toMatchObject({ color: 2, seises: 0 });
  });

  it('6 sin ninguna jugada repite (CL15); un tiro extra que no es 6 reinicia la cuenta', () => {
    const s = jugando();
    s.poner(0, 54, 56, 56, 56);
    s.tirar(6);
    expect(s.ultimo('dado')).toMatchObject({ nada: 'exacto' });
    expect(s.p.turno).toMatchObject({ color: 0, seises: 1 });
    s.poner(0, 11, 56, 56, 56);
    s.poner(2, en(2, 14), -1, -1, -1);
    s.tirar(3);
    expect(s.p.turno).toMatchObject({ color: 0, seises: 0 });
  });

  it('la meta pide número exacto y da otro tiro (CL13, CL16)', () => {
    const s = jugando();
    s.poner(0, 54, 56, 56, 56);
    s.tirar(3);
    expect(s.ultimo('dado')).toMatchObject({ nada: 'exacto' });
    expect(s.puesto(0).fichas[0]).toBe(54);
    expect(s.p.turno!.color).toBe(2);
    s.poner(2, 54, 3, -1, -1);
    s.tirar(2);
    s.mover(0);
    expect(s.puesto(2).fichas[0]).toBe(56);
    expect(s.p.turno!.color).toBe(2);
  });
});

describe('comer y fichas juntas', () => {
  it('come a una rival sola y vuelve a tirar; pasar por encima no come (CL17)', () => {
    const s = jugando();
    s.poner(0, 3, -1, -1, -1);
    s.poner(2, en(2, 5), en(2, 4), -1, -1);
    s.tirar(2);
    expect(s.ultimo('mueve')!.come).toEqual([{ color: 2, ficha: 0, de: en(2, 5) }]);
    expect(s.puesto(2).fichas).toEqual([-1, en(2, 4), -1, -1]);
    expect(s.p.turno!.color).toBe(0);
  });

  it('en salida y estrella conviven, sin tiro extra (CL18)', () => {
    for (const casilla of [8, 13]) {
      const s = jugando();
      s.poner(0, casilla - 2, -1, -1, -1);
      s.poner(2, en(2, casilla), -1, -1, -1);
      s.tirar(2);
      expect(s.ultimo('mueve')!.come).toEqual([]);
      expect(s.p.turno!.color).toBe(2);
    }
  });

  it('dos rivales del mismo color juntas se protegen y no cierran el paso (CL19)', () => {
    for (const n of [2, 5] as const) {
      const s = jugando();
      s.poner(0, 3, -1, -1, -1);
      s.poner(2, en(2, 5), en(2, 5), -1, -1);
      s.tirar(n);
      expect(s.puesto(0).fichas[0]).toBe(3 + n);
      expect(s.ultimo('mueve')!.come).toEqual([]);
      expect(s.puesto(2).fichas).toEqual([en(2, 5), en(2, 5), -1, -1]);
    }
  });

  it('dos colores con una ficha cada uno: se comen las dos con un solo tiro extra, aun con 6 (CL13, CL20)', () => {
    const s = jugando(3);
    s.poner(0, 4, -1, -1, -1);
    s.poner(1, en(1, 10), -1, -1, -1);
    s.poner(2, en(2, 10), -1, -1, -1);
    s.tirar(6);
    s.mover(0);
    expect(s.ultimo('mueve')!.come.map((c) => c.color)).toEqual([1, 2]);
    expect(s.p.turno).toMatchObject({ color: 0, seises: 1 });
    s.tirar(3);
    expect(s.p.turno!.color).toBe(1);
  });
});

describe('parejas', () => {
  it('no come al compañero, y una con la del compañero se protege (CL22)', () => {
    const s = jugando(4, { modo: 'parejas' });
    s.poner(0, 3, -1, -1, -1);
    s.poner(2, en(2, 5), -1, -1, -1);
    s.tirar(2);
    expect(s.ultimo('mueve')!.come).toEqual([]);
    expect(s.p.turno!.color).toBe(1);
    s.poner(1, en(1, 2), -1, -1, -1);
    s.tirar(3);
    expect(s.ultimo('mueve')!.come).toEqual([]);
  });

  it('con las 4 en la meta mueve las del compañero, también en el tiro extra (CL23)', () => {
    const s = jugando(4, { modo: 'parejas' });
    s.poner(0, 55, 56, 56, 56);
    s.poner(2, 20, -1, -1, -1);
    s.tirar(1);
    expect(s.p.turno).toMatchObject({ color: 0, mueve: 2, paso: 'tirar' });
    s.tirar(3);
    expect(s.ultimo('mueve')).toMatchObject({ color: 2, por: 0, de: 20, a: 23 });
    expect(s.p.turno!.color).toBe(1);
    // Antes de terminar las suyas, no puede mover las del compañero.
    expect(s.p.turno!.mueve).toBe(1);
  });

  it('termina al entrar la octava ficha, aunque quedara tiro extra (CL24)', () => {
    const s = jugando(4, { modo: 'parejas' });
    s.poner(0, 56, 56, 56, 56);
    s.poner(2, 50, 56, 56, 56);
    s.poner(1, 30, -1, -1, -1);
    s.p.turno!.mueve = 2;
    s.tirar(6);
    expect(s.p).toMatchObject({ fase: 'finPartida', turno: null, orden: [2, 0, 1, 3] });
    expect(s.ultimo('gana')!.orden).toEqual([2, 0, 1, 3]);
  });
});

describe('final', () => {
  it('gana el primero en meter todo y los demás salen por avance, sin más tiros (CL25)', () => {
    const s = jugando(3);
    s.poner(0, 50, 56, 56, 56);
    s.poner(1, 3, -1, -1, -1);
    s.poner(2, 40, 2, -1, -1);
    s.tirar(6);
    expect(s.p).toMatchObject({ fase: 'finPartida', turno: null, orden: [0, 2, 1] });
    const t = s.ultimo('mueve')!;
    expect(s.ultimo('gana')!.t).toBe(t.t + duraDe(t));
    expect(s.hacer({ tipo: 'tirar', turnoId: 1 })).toBe('no_es_tu_turno');
    s.iniciar(2);
    expect(s.puesto(0).fichas).toEqual([-1, -1, -1, -1]);
    expect(s.p.orden).toEqual([]);
  });
});

describe('reloj', () => {
  it('el límite empieza cuando termina la animación y el suceso siguiente no la pisa', () => {
    const s = jugando();
    s.poner(0, 3, -1, -1, -1);
    const antes = s.ahora;
    s.dado(2);
    s.hacer({ tipo: 'tirar', turnoId: s.p.turno!.id });
    const [dado, mueve] = s.e.sucesos.slice(-2);
    expect(dado!.t).toBe(antes);
    expect(mueve!.t).toBe(dado!.t + duraDe(dado!));
    expect(s.p.turno!.desde).toBe(mueve!.t + duraDe(mueve!));
    expect(s.p.turno!.limite).toBe(s.p.turno!.desde + 15_000);
  });

  it('al vencer tira y mueve por la persona; al tercero queda en automático hasta que vuelve (CL26, CL27)', () => {
    const s = jugando();
    s.poner(0, 3, 10, -1, -1);
    s.poner(2, 3, 10, -1, -1);
    s.dado(2);
    const seguir = () => {
      const id = s.p.turno!.id;
      for (let i = 0; i < 200 && s.p.turno!.id === id; i++) s.pasar(250);
    };
    seguir();
    expect(s.ultimo('dado')).toMatchObject({ solo: 'tiempo' });
    seguir();
    expect(s.ultimo('mueve')).toMatchObject({ solo: 'tiempo', ficha: 1 });
    expect(s.puesto(0).vencidos).toBe(2);
    expect(s.p.turno!.color).toBe(2);
    // El otro también se duerme una vez y luego juega: sus vencidos se borran.
    seguir();
    expect(s.puesto(2).vencidos).toBe(1);
    expect(s.mover(0)).toBeNull();
    expect(s.puesto(2).vencidos).toBe(0);
    seguir();
    expect(s.ultimo('automatico')).toMatchObject({ color: 0 });
    // Ya en automático, juega a los 2 s de terminar la animación.
    seguir();
    expect(s.ultimo('mueve')).toMatchObject({ solo: 'ausente', color: 0 });
    s.tirar(2);
    s.mover(0);
    const desde = s.p.turno!.desde;
    const id = s.p.turno!.id;
    s.pasar(desde + 1_750 - s.ahora);
    expect(s.p.turno!.id).toBe(id);
    s.pasar(500);
    expect(s.ultimo('dado')).toMatchObject({ color: 0, solo: 'ausente' });
    expect(s.hacer({ tipo: 'volvi' })).toBeNull();
    expect(s.puesto(0).vencidos).toBe(0);
    expect(s.p.turno!.limite).toBeGreaterThan(s.ahora + 10_000);
  });

  it('desconectarse no es salir: juega a los 2 s y al volver recupera el control, sin límite incluido (CL27, CL28)', () => {
    const s = jugando(2, { segundos: null });
    s.pasar(60_000);
    expect(s.e.sucesos.filter((x) => x.tipo === 'dado')).toHaveLength(0);
    s.hacer({ tipo: 'conexion', conectado: false });
    s.dado(3);
    s.pasar(1_750);
    expect(s.p.turno!.color).toBe(0);
    s.pasar(500);
    expect(s.ultimo('dado')).toMatchObject({ color: 0, solo: 'ausente' });
    expect(s.puesto(0)).toMatchObject({ vencidos: 0, fichas: [-1, -1, -1, -1] });
    s.hacer({ tipo: 'conexion', conectado: true });
    expect(s.p.puestos).toHaveLength(2);
  });

  it('detenido no corre el reloj ni juega el automático, y tras una suspensión tampoco (CL34)', () => {
    const s = jugando();
    const { limite } = s.p.turno!;
    s.pasar(60_000, true);
    expect(s.p.turno!.limite).toBe(limite! + 60_000);
    s.hacer({ tipo: 'conexion', conectado: false });
    s.pasar(60_000, true);
    s.ahora += 3_600_000;
    s.pasar(250);
    expect(s.e.sucesos.filter((x) => x.tipo === 'dado')).toHaveLength(0);
  });
});

describe('salir y volver en el propio turno', () => {
  const caerse = (s: ReturnType<typeof jugando>, fuera: number, dentro: number) => {
    s.hacer({ tipo: 'conexion', conectado: false }, 'j0');
    s.pasar(fuera);
    s.hacer({ tipo: 'conexion', conectado: true }, 'j0');
    s.pasar(dentro);
  };

  it('el tiempo entero se devuelve una sola vez: repitiendo no se frena la partida', () => {
    const s = jugando();
    const turno = s.p.turno!.id;
    s.dado(2);
    for (let i = 0; i < 12 && s.p.turno!.id === turno; i++) caerse(s, 500, 8_000);
    expect(s.p.turno!.id).not.toBe(turno);
  });

  it('un corte breve no hace perder el turno, ni el segundo al filo del límite', () => {
    const s = jugando();
    const turno = s.p.turno!.id;
    s.pasar(12_000);
    caerse(s, 1_500, 0);
    expect(s.p.turno!.limite).toBe(s.ahora + 15_000);
    s.pasar(14_000);
    caerse(s, 1_500, 4_000);
    expect(s.p.turno!.id).toBe(turno);
    s.pasar(2_000);
    expect(s.p.turno!.id).not.toBe(turno);
  });

  it('el turno siguiente vuelve a tener su devolución', () => {
    const s = jugando();
    caerse(s, 500, 0);
    s.tirar(2);
    s.pasar(10_000);
    s.hacer({ tipo: 'conexion', conectado: false }, s.deQuien());
    const quien = s.deQuien();
    s.pasar(500);
    s.hacer({ tipo: 'conexion', conectado: true }, quien);
    expect(s.p.turno!.limite).toBe(s.ahora + 15_000);
  });
});

describe('salir y expulsar', () => {
  for (const tipo of ['salir', 'expulsar'] as const) {
    it(`${tipo} en todos contra todos retira las fichas en cada fase (CL29, CL30)`, () => {
      // En la espera.
      const espera = sala(3);
      espera.hacer({ tipo }, 'j1');
      expect(espera.e).toMatchObject({ partida: null, sucesos: [] });
      // En su turno, eligiendo.
      const s = jugando(3);
      s.poner(0, 3, 10, -1, -1);
      s.tirar(2);
      s.hacer({ tipo }, 'j0');
      expect(s.p.puestos.map((x) => x.color)).toEqual([1, 2]);
      expect(s.p.turno).toMatchObject({ color: 1, paso: 'tirar', dado: null });
      // Fuera de su turno.
      s.hacer({ tipo }, 'j1');
      expect(s.e.partida).toBeNull();
      expect(s.ultimo('partida_detenida')).toBeDefined();
      // Terminada la partida, los puestos se quedan.
      const fin = jugando();
      fin.poner(0, 55, 56, 56, 56);
      fin.tirar(1);
      fin.hacer({ tipo }, 'j1');
      expect(fin.p.puestos).toHaveLength(2);
      expect(fin.e.jugadores).toHaveLength(1);
    });

    it(`${tipo} en parejas deja el color en automático; si salen los dos, se detiene (CL31)`, () => {
      const s = jugando(4, { modo: 'parejas' });
      s.hacer({ tipo }, 'j0');
      expect(s.puesto(0)).toMatchObject({ salio: true, apodo: 'Ana' });
      expect(s.ultimo('salio')).toMatchObject({ color: 0, sigue: true });
      s.dado(3);
      s.pasar(2_250);
      expect(s.ultimo('dado')).toMatchObject({ color: 0, solo: 'ausente' });
      // Quien llega toma una casa, pero espera a la siguiente partida.
      s.hacer({ tipo: 'unir', apodo: 'Eli' }, 'j9');
      expect(s.hacer({ tipo: 'volvi' }, 'j9')).toBe('no_es_tu_turno');
      s.hacer({ tipo }, 'j2');
      expect(s.p.puestos).toHaveLength(4);
      s.hacer({ tipo }, 'j1');
      expect(s.e.partida).toBeNull();
    });
  }
});
