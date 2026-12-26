// Sonidos sintetizados con Web Audio: sin archivos. El contexto se crea en el primer toque.
const CLAVE = 'zas-mesa-silencio';

function leerSilencio(): boolean {
  try {
    return localStorage.getItem(CLAVE) === '1';
  } catch {
    return false;
  }
}

let contexto: AudioContext | null = null;
let salida: AudioNode;
let ruido: AudioBuffer;
let silencio = leerSilencio();

export const estaEnSilencio = () => silencio;

export function silenciar(valor: boolean): void {
  silencio = valor;
  try {
    localStorage.setItem(CLAVE, valor ? '1' : '0');
  } catch {
    // Sin almacenamiento, se recuerda solo mientras dure la página.
  }
}

/** Hay que llamarlo desde un toque: los navegadores no dejan sonar antes. */
export function activar(): void {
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

export const tic = (par: boolean, urgente: boolean) =>
  nota('square', par ? 1500 : 1100, par ? 1400 : 1000, 0.05, urgente ? 0.35 : 0.12);

export function toque(): void {
  nota('triangle', 320, 900, 0.14, 0.6);
  golpe(0.05, 0.25);
  vibrar(30);
}

/** Un golpe grave que crece del 3 al 1, con la nota encima. */
export function cuenta(paso: number): void {
  nota('sine', 130, 40, 0.45, 1 - paso * 0.18);
  golpe(0.08, 0.5 - paso * 0.1);
  nota('square', 880 - paso * 110, 880 - paso * 110, 0.22, 0.25);
  vibrar(90 - paso * 20);
}

export function zas(): void {
  // Remate: el golpe más hondo y largo de la cuenta.
  nota('sine', 160, 30, 0.9, 1);
  golpe(0.45, 0.7);
  nota('sawtooth', 1400, 110, 0.5, 0.45);
  nota('square', 440, 880, 0.3, 0.25, 0.04);
  vibrar(120);
}

export function bocina(): void {
  for (const hz of [146, 185, 220]) nota('sawtooth', hz, hz * 0.94, 0.9, 0.35);
  golpe(0.25, 0.5);
  vibrar([200, 80, 300]);
}

export function victoria(): void {
  [523, 659, 784, 1047].forEach((hz, i) => nota('square', hz, hz, i === 3 ? 0.8 : 0.18, 0.3, i * 0.14));
  vibrar([60, 60, 60, 60, 250]);
}
