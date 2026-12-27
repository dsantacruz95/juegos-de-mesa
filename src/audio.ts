// Sonidos sintetizados con Web Audio: sin archivos. El contexto se crea en el primer toque.

/** Cada juego guarda su silencio en su propia clave. */
export function crearAudio(clave: string) {
  let contexto: AudioContext | null = null;
  let salida: AudioNode;
  let ruido: AudioBuffer;
  let silencio = leerSilencio(clave);

  const estaEnSilencio = () => silencio;

  function silenciar(valor: boolean): void {
    silencio = valor;
    try {
      localStorage.setItem(clave, valor ? '1' : '0');
    } catch {
      // Sin almacenamiento, se recuerda solo mientras dure la página.
    }
  }

  /** Hay que llamarlo desde un toque: los navegadores no dejan sonar antes. */
  function activar(): void {
    try {
      if (!contexto) {
        contexto = new AudioContext();
        // El compresor deja sonar fuerte sin recortar cuando se suman voces.
        salida = contexto.createDynamicsCompressor();
        salida.connect(contexto.destination);
        ruido = contexto.createBuffer(1, contexto.sampleRate / 2, contexto.sampleRate);
        const datos = ruido.getChannelData(0);
        for (let i = 0; i < datos.length; i++) datos[i] = Math.random() * 2 - 1;
      }
      if (contexto.state !== 'running') void contexto.resume();
    } catch {
      contexto = null;
    }
  }

  function envolvente(cuando: number, dura: number, volumen: number): GainNode {
    const ganancia = contexto!.createGain();
    ganancia.gain.setValueAtTime(volumen, cuando);
    ganancia.gain.exponentialRampToValueAtTime(0.001, cuando + dura);
    ganancia.connect(salida);
    return ganancia;
  }

  function nota(tipo: OscillatorType, de: number, a: number, dura: number, volumen: number, despues = 0): void {
    if (!contexto || silencio) return;
    const cuando = contexto.currentTime + despues;
    const oscilador = contexto.createOscillator();
    oscilador.type = tipo;
    oscilador.frequency.setValueAtTime(de, cuando);
    oscilador.frequency.exponentialRampToValueAtTime(a, cuando + dura);
    oscilador.connect(envolvente(cuando, dura, volumen));
    oscilador.start(cuando);
    oscilador.stop(cuando + dura);
  }

  function golpe(dura: number, volumen: number): void {
    if (!contexto || silencio) return;
    const fuente = contexto.createBufferSource();
    fuente.buffer = ruido;
    fuente.connect(envolvente(contexto.currentTime, dura, volumen));
    fuente.start();
    fuente.stop(contexto.currentTime + dura);
  }

  const vibrar = (patron: number | number[]) => {
    if ('vibrate' in navigator) navigator.vibrate(patron);
  };

  return { estaEnSilencio, silenciar, activar, nota, golpe, vibrar };
}

function leerSilencio(clave: string): boolean {
  try {
    return localStorage.getItem(clave) === '1';
  } catch {
    return false;
  }
}
