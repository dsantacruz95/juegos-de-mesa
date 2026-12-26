/** Llama a `f` cada `ms`; devuelve cómo detenerlo. */
export type Pulso = (f: () => void, ms: number) => () => void;

const conIntervalo: Pulso = (f, ms) => {
  const id = setInterval(f, ms);
  return () => clearInterval(id);
};

export const pulsoPorDefecto: Pulso = (f, ms) => {
  if (typeof Worker === 'undefined') return conIntervalo(f, ms);
  const worker = new Worker(new URL('./pulso.worker.ts', import.meta.url), { type: 'module' });
  let detener = () => worker.terminate();
  worker.onmessage = () => f();
  // Si el Worker no carga, se sigue con el temporizador de la página.
  worker.onerror = () => {
    worker.terminate();
    detener = conIntervalo(f, ms);
  };
  worker.postMessage(ms);
  return () => detener();
};
