// Dibuja solo mientras haya algo que mover, y avisa si el equipo no da abasto.
const LENTO_MS = 22;
const VENTANA_MS = 2_000;
/** Cuadros así de lentos, y seguidos, no esperan a llenar la ventana. */
const MUY_LENTO_MS = 80;
const SEGUIDOS = 3;
/** Un solo tirón enorme no llena la ventana por sí mismo. */
const TOPE_MS = 500;

export interface Bucle {
  pedir(): void;
  parar(): void;
  pausar(pausada: boolean): void;
  readonly cuadros: number;
}

/**
 * `pintar` recibe la hora y los segundos desde el cuadro anterior, y devuelve si falta seguir.
 * `alIrLento` recibe lo que tardó, en promedio, cada uno de los cuadros medidos.
 */
export function crearBucle(pintar: (t: number, dt: number) => boolean, alIrLento: (media: number) => void, ahora: () => number): Bucle {
  let pendiente = 0;
  /** Hay algo que dibujar; sin esto el cuadro solo mide lo que tardó el anterior. */
  let pedido = false;
  let pausada = false;
  let cuadros = 0;
  let anterior = 0;
  /** Marca del último cuadro dibujado, mientras no se haya medido. */
  let desde = 0;
  let ventana = { suma: 0, n: 0 };
  let seguidos = { suma: 0, n: 0 };

  const olvidar = () => {
    ventana = { suma: 0, n: 0 };
    seguidos = { suma: 0, n: 0 };
  };
  const medir = (tardo: number) => {
    // Los dos primeros cargan shaders y texturas.
    if (cuadros <= 2) return;
    seguidos = tardo > MUY_LENTO_MS ? { suma: seguidos.suma + tardo, n: seguidos.n + 1 } : { suma: 0, n: 0 };
    if (cuadros > 30) ventana = { suma: ventana.suma + Math.min(tardo, TOPE_MS), n: ventana.n + 1 };
    const media =
      seguidos.n >= SEGUIDOS ? seguidos.suma / seguidos.n : ventana.suma >= VENTANA_MS && ventana.n > SEGUIDOS ? ventana.suma / ventana.n : 0;
    if (!media) return;
    olvidar();
    if (media > LENTO_MS) alIrLento(media);
  };
  const solicitar = () => {
    if (!pendiente && !pausada) pendiente = requestAnimationFrame(cuadro);
  };
  const cuadro = (marca: number) => {
    pendiente = 0;
    if (desde) {
      const tardo = marca - desde;
      desde = 0;
      medir(tardo);
    }
    if (!pedido) return;
    pedido = false;
    const t = ahora();
    const sigue = pintar(t, anterior ? Math.min(0.05, (t - anterior) / 1000) : 0);
    cuadros++;
    desde = marca;
    anterior = sigue ? t : 0;
    if (sigue) pedido = true;
    // También tras el último: así se sabe cuánto tardó.
    solicitar();
  };
  const pedir = () => {
    if (pausada) return;
    pedido = true;
    solicitar();
  };
  // Una pausa no es lentitud: el hueco no se mide. Lo ya medido se conserva.
  const parar = () => {
    cancelAnimationFrame(pendiente);
    pendiente = 0;
    pedido = false;
    anterior = 0;
    desde = 0;
  };
  return {
    pedir,
    parar,
    pausar(si) {
      pausada = si;
      if (si) parar();
      else pedir();
    },
    get cuadros() {
      return cuadros;
    },
  };
}
