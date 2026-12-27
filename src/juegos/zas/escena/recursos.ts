// Texturas dibujadas con Canvas 2D: sin imágenes ni fuentes externas.
import { lienzo, materialHalo, texturaHalo } from '../../../escena/recursos';

export { materialHalo, texturaHalo };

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
