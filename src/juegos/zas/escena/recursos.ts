// Texturas dibujadas con Canvas 2D: sin imágenes ni fuentes externas.
import { AdditiveBlending, CanvasTexture, SpriteMaterial, SRGBColorSpace } from 'three';

function lienzo(lado: number, pintar: (c: CanvasRenderingContext2D) => void): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = lado;
  pintar(canvas.getContext('2d')!);
  const textura = new CanvasTexture(canvas);
  textura.colorSpace = SRGBColorSpace;
  textura.anisotropy = 4;
  return textura;
}

/** La cara de una ficha: la letra en blanco sobre su color. */
export const texturaLetra = (letra: string, fondo: string, tinta: string) =>
  lienzo(128, (c) => {
    c.fillStyle = fondo;
    c.fillRect(0, 0, 128, 128);
    c.fillStyle = tinta;
    c.font = '900 86px system-ui, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(letra, 64, 69);
  });

/** Mancha redonda que se desvanece, para halos y chispas. */
export const texturaHalo = () =>
  lienzo(64, (c) => {
    const degradado = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    degradado.addColorStop(0, 'rgba(255,255,255,1)');
    degradado.addColorStop(0.35, 'rgba(255,255,255,0.45)');
    degradado.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = degradado;
    c.fillRect(0, 0, 64, 64);
  });

/** Aro difuminado con el centro vacío: rodea una ficha sin tapar su letra. */
export const texturaCorona = () =>
  lienzo(128, (c) => {
    const degradado = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    degradado.addColorStop(0.45, 'rgba(255,255,255,0)');
    degradado.addColorStop(0.62, 'rgba(255,255,255,1)');
    degradado.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = degradado;
    c.fillRect(0, 0, 128, 128);
  });

export const materialHalo = (mapa: CanvasTexture, color: number, opacidad: number) =>
  new SpriteMaterial({
    map: mapa,
    color,
    opacity: opacidad,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
  });
