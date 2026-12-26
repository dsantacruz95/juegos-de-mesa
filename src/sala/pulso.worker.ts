// El temporizador de un Worker no se frena al ocultar la pestaña como el de la página.
let pulso: ReturnType<typeof setInterval> | undefined;

self.onmessage = ({ data }: MessageEvent<number>) => {
  clearInterval(pulso);
  pulso = setInterval(() => self.postMessage(null), data);
};
