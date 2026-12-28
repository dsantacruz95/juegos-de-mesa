// Las 75 bolillas, dibujadas en canvas: sin imágenes.
import { CanvasTexture, SRGBColorSpace } from 'three';
import { columnaDe, letraDe } from '../motor/cartillas';
import { BOLILLAS } from '../motor/constantes';
import { COLORES, css } from './colores';

/** Una bolilla desplegada (2:1), con la cara por delante y por detrás. */
function pintar(c: CanvasRenderingContext2D, x: number, y: number, alto: number, color: string, arriba: string, abajo: string): void {
  const radian = alto / Math.PI;
  c.fillStyle = color;
  c.fillRect(x, y, alto * 2, alto);
  for (const centro of [0.5, 1.5]) {
    const cx = x + centro * alto;
    const cy = y + alto / 2;
    // Un círculo sobre la esfera, no sobre el dibujo desplegado.
    const circulo = (radio: number) => {
      c.beginPath();
      for (let i = 0; i <= 72; i++) {
        const angulo = (i / 72) * 2 * Math.PI;
        const latitud = Math.asin(Math.sin(radio) * Math.sin(angulo));
        const longitud = Math.atan2(Math.sin(radio) * Math.cos(angulo), Math.cos(radio));
        c.lineTo(cx + longitud * radian, cy - latitud * radian);
      }
    };
    circulo(1.0);
    c.fillStyle = '#ffffff';
    c.fill();
    circulo(0.9);
    c.strokeStyle = color;
    c.lineWidth = alto * 0.018;
    c.stroke();
    c.fillStyle = '#14102e';
    c.textAlign = 'center';
    c.textBaseline = 'alphabetic';
    c.font = `900 ${alto * 0.19}px system-ui, sans-serif`;
    c.fillText(arriba, cx, cy - alto * 0.085);
    c.font = `900 ${alto * 0.27}px system-ui, sans-serif`;
    c.fillText(abajo, cx, cy + alto * 0.15);
    // El 6 y el 9 no se confunden aunque la bolilla llegue girada.
    if (arriba) c.fillRect(cx - alto * 0.09, cy + alto * 0.185, alto * 0.18, alto * 0.014);
  }
}

const numerada = (c: CanvasRenderingContext2D, x: number, y: number, alto: number, numero: number) =>
  pintar(c, x, y, alto, css(COLORES[columnaDe(numero)]!), letraDe(numero), String(numero));

function lienzoDeBolilla(ancho: number, alto: number) {
  const canvas = document.createElement('canvas');
  canvas.width = ancho;
  canvas.height = alto;
  const mapa = new CanvasTexture(canvas);
  mapa.colorSpace = SRGBColorSpace;
  mapa.anisotropy = 4;
  return { mapa, c: canvas.getContext('2d')! };
}

/** La del momento, grande y nítida. `poner(null)` borra el número. */
export function texturaBolilla(alto: number) {
  const { mapa, c } = lienzoDeBolilla(alto * 2, alto);
  return {
    mapa,
    poner(numero: number | null) {
      if (numero === null) c.clearRect(0, 0, alto * 2, alto);
      else numerada(c, 0, 0, alto, numero);
      mapa.needsUpdate = true;
    },
  };
}

/** La que se va al salir otra: sin número, para no conservar la anterior. */
export function texturaSinNumero(alto: number): CanvasTexture {
  const { mapa, c } = lienzoDeBolilla(alto * 2, alto);
  pintar(c, 0, 0, alto, css(COLORES[1]), '', '★');
  return mapa;
}

export const COLUMNAS_ATLAS = 8;
export const FILAS_ATLAS = 10;

/** Las 75 en una sola textura: el bombo se dibuja de una vez. */
export function texturaTodas(alto: number): CanvasTexture {
  const { mapa, c } = lienzoDeBolilla(COLUMNAS_ATLAS * alto * 2, FILAS_ATLAS * alto);
  for (let n = 1; n <= BOLILLAS; n++) {
    const i = n - 1;
    numerada(c, (i % COLUMNAS_ATLAS) * alto * 2, Math.floor(i / COLUMNAS_ATLAS) * alto, alto, n);
  }
  return mapa;
}
