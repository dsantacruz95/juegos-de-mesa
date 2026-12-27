// Texturas dibujadas con Canvas 2D: sin imágenes ni fuentes externas.
import { AdditiveBlending, CanvasTexture, SpriteMaterial, SRGBColorSpace } from 'three';

export function lienzo(ancho: number, pintar: (c: CanvasRenderingContext2D) => void, alto = ancho): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = ancho;
  canvas.height = alto;
  pintar(canvas.getContext('2d')!);
  const textura = new CanvasTexture(canvas);
  textura.colorSpace = SRGBColorSpace;
  textura.anisotropy = 4;
  return textura;
}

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

export const materialHalo = (mapa: CanvasTexture, color: number, opacidad: number) =>
  new SpriteMaterial({
    map: mapa,
    color,
    opacity: opacidad,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
  });
