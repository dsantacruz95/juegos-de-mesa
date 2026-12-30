// Cuenta la sala que esta página dirige y sus partidas. Nada de aquí frena ni rompe una partida: no se espera ninguna
// escritura, todo fallo se calla y, si la base no lo admite (por ejemplo, con unas reglas anteriores), se deja de contar.
import { aleatorioHex } from '../sala/codigo';
import type { VistaDeSala } from '../sala/nucleo/anfitrion';
import type { Ficha, SalaEnVivo } from './forma';

export const ENTRE_ENVIOS_MS = 15_000;
export const RENOVAR_MS = 60_000;
export const MAX_FALLOS = 3;
const REVISAR_MS = 5_000;

/** Adónde se escribe. Todo rechaza si no se admite. */
export interface Metricas {
  enVivo(codigo: string, sala: SalaEnVivo): Promise<void>;
  retirar(codigo: string): Promise<void>;
  /** La ficha que dejó abierta quien dirigía antes. */
  fichaDe(codigo: string): Promise<string | null>;
  abrir(id: string, ficha: Ficha): Promise<void>;
  cerrar(id: string): Promise<void>;
}

interface EstadoContable {
  jugadores: readonly { conectado: boolean }[];
  partida: { fase: string; modo?: string; largo?: string } | null;
  mazoCon?: { expansion: boolean; viti: boolean };
  opciones?: { parejas?: boolean };
}

export interface SalaContable {
  readonly codigo: string;
  observar(f: (vista: VistaDeSala<EstadoContable>) => void): () => unknown;
  vista(): VistaDeSala<EstadoContable>;
  navegadores(): number;
}

/** Los juegos que no están aquí se cuentan sin opciones. */
const OPCIONES: Record<string, (e: EstadoContable) => Record<string, boolean | undefined>> = {
  bichos: ({ mazoCon }) => ({ x: mazoCon?.expansion, v: mazoCon?.viti }),
  ludo: ({ partida }) => ({ r: partida?.largo === 'rapido', p: partida?.modo === 'parejas' }),
  ocholocos: ({ opciones }) => ({ p: opciones?.parejas }),
};

const sentados = (e: EstadoContable) => e.jugadores.filter((j) => j.conectado).length;
/** `finPartida` es una partida que llegó a su final; si se corta porque se fue la gente, `partida` queda en null. */
const jugando = ({ partida }: EstadoContable) => !!partida && partida.fase !== 'finPartida';

function fichaPara(j: string, estado: EstadoContable): Ficha {
  const elegidas = Object.entries(OPCIONES[j]?.(estado) ?? {}).filter(([, si]) => si);
  return { j, n: sentados(estado), ...(elegidas.length && { o: elegidas.map(([letra]) => letra).join('') }) };
}

/** Devuelve cómo dejar de contar. */
export function contar(juego: string, sala: SalaContable, red: Metricas): () => void {
  const { codigo } = sala;
  let fallos = 0;
  /** Lo que hay en camino. Una escritura a la vez: sin conexión, Firebase las guardaría para mandarlas juntas al volver. */
  let enCamino = 0;
  let enviada = '';
  let enviadaEn = -Infinity;
  /** La ficha de la partida en curso; null si no hay o no se pudo abrir. */
  let ficha: string | null = null;
  /** Lo último pedido sobre la ficha: cada paso espera al anterior. */
  let paso: Promise<void> = Promise.resolve();
  let enPartida: boolean | null = null;
  let detenido = false;

  const anotar = (escritura: Promise<void>) =>
    escritura.then(
      () => {
        fallos = 0;
        return true;
      },
      () => {
        fallos++;
        return false;
      },
    );

  const revisar = () => {
    if (detenido || enCamino || fallos >= MAX_FALLOS) return;
    const espera = performance.now() - enviadaEn;
    if (espera < ENTRE_ENVIOS_MS) return;
    const { estado } = sala.vista();
    const enJuego = jugando(estado);
    const viva: SalaEnVivo = {
      j: juego,
      n: sentados(estado),
      c: sala.navegadores(),
      e: enJuego ? 'jugando' : 'esperando',
      ...(enJuego && ficha && { p: ficha }),
    };
    const texto = JSON.stringify(viva);
    if (texto === enviada && espera < RENOVAR_MS) return;
    enCamino++;
    enviadaEn = performance.now();
    void anotar(red.enVivo(codigo, viva)).then((admitida) => {
      enCamino--;
      enviada = admitida ? texto : '';
    });
  };

  /** La sala en vivo se escribe después, ya con su ficha. */
  const buscarFicha = (buscar: () => Promise<string | null>) => {
    enCamino++;
    paso = paso.then(async () => {
      ficha = await buscar().catch(() => null);
      enCamino--;
      revisar();
    });
  };
  const abrir = (nueva: Ficha) =>
    buscarFicha(async () => {
      if (fallos >= MAX_FALLOS) return null;
      const id = aleatorioHex(8);
      return (await anotar(red.abrir(id, nueva))) ? id : null;
    });
  const soltar = (terminada: boolean) => {
    paso = paso.then(() => {
      if (terminada && ficha) void anotar(red.cerrar(ficha));
      ficha = null;
    });
  };

  const parar = () => {
    detenido = true;
    clearInterval(pulso);
  };
  const pulso = setInterval(revisar, REVISAR_MS);
  const dejar = sala.observar(({ estado, terminada }) => {
    if (detenido) return;
    try {
      if (terminada) {
        parar();
        // Relevada, la sala sigue: la cuenta quien la dirige ahora.
        if (terminada !== 'relevada') void anotar(red.retirar(codigo));
        return;
      }
      const ahora = jugando(estado);
      // Quien toma el mando a media partida sigue la ficha que ya había.
      if (ahora && enPartida === null) buscarFicha(() => red.fichaDe(codigo));
      else if (ahora && !enPartida) abrir(fichaPara(juego, estado));
      else if (!ahora && enPartida) soltar(estado.partida !== null);
      enPartida = ahora;
      revisar();
    } catch {
      parar();
    }
  });
  // Sin borrar: si la sala no terminó, otra pantalla de esta misma página puede seguir contándola.
  return () => {
    parar();
    dejar();
  };
}
