// Dorso, cara y resplandor del antifaz, dibujados con Canvas 2D: sin imágenes.
import type { CanvasTexture } from 'three';
import { lienzo } from '../../../escena/recursos';
import { CONTORNO, OJOS, type Punto } from './formas';

const W = 640;
const H = 896;

const carta = (pintar: (c: CanvasRenderingContext2D) => void): CanvasTexture => {
  const textura = lienzo(W, pintar, H);
  textura.anisotropy = 8;
  return textura;
};
const redondo = (c: CanvasRenderingContext2D, margen: number, radio: number) => {
  c.beginPath();
  c.roundRect(margen, margen, W - 2 * margen, H - 2 * margen, radio);
};

/** Roseta de billete: curvas giradas que se cruzan. */
function roseta(c: CanvasRenderingContext2D, x: number, y: number, radio: number, petalos: number, vueltas: number, amplitud: number) {
  for (let v = 0; v < vueltas; v++) {
    c.beginPath();
    for (let i = 0; i <= 360; i++) {
      const a = (i / 360) * 2 * Math.PI;
      const r = radio * (1 + amplitud * Math.sin(petalos * a + (v / vueltas) * 2 * Math.PI));
      c[i ? 'lineTo' : 'moveTo'](x + r * Math.cos(a), y + r * Math.sin(a));
    }
    c.stroke();
  }
}

const neon = (c: CanvasRenderingContext2D) => {
  const g = c.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, '#d9a6ff');
  g.addColorStop(0.35, '#a45cff');
  g.addColorStop(0.7, '#7a4dff');
  g.addColorStop(1, '#ff6be0');
  return g;
};

export const dorso = () =>
  carta((c) => {
    const g = c.createRadialGradient(W / 2, H * 0.5, 30, W / 2, H * 0.5, H * 0.66);
    g.addColorStop(0, '#43208f');
    g.addColorStop(0.55, '#26115c');
    g.addColorStop(1, '#130832');
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
    c.save();
    redondo(c, 52, 34);
    c.clip();
    c.lineWidth = 1.6;
    c.strokeStyle = 'rgba(190,140,255,.34)';
    roseta(c, W / 2, H / 2, 300, 12, 14, 0.16);
    c.strokeStyle = 'rgba(150,110,255,.3)';
    roseta(c, W / 2, H / 2, 420, 18, 12, 0.1);
    for (const [x, y] of [[52, 52], [W - 52, 52], [52, H - 52], [W - 52, H - 52]] as const) roseta(c, x, y, 96, 8, 8, 0.2);
    c.restore();
  });

/** Lo que brilla del dorso. */
export const luzDorso = () =>
  carta((c) => {
    c.fillStyle = '#000';
    c.fillRect(0, 0, W, H);
    c.strokeStyle = neon(c);
    c.shadowColor = '#9a4dff';
    c.lineWidth = 7;
    c.shadowBlur = 26;
    redondo(c, 30, 44);
    c.stroke();
    c.stroke();
    c.lineWidth = 2;
    c.shadowBlur = 8;
    redondo(c, 50, 32);
    c.stroke();
    c.lineWidth = 1.5;
    c.globalAlpha = 0.55;
    roseta(c, W / 2, H / 2, 226, 16, 6, 0.09);
    c.globalAlpha = 1;
    // Rombos en las esquinas.
    c.fillStyle = '#ffb3f2';
    c.shadowBlur = 16;
    c.shadowColor = '#ff5be0';
    for (const [x, y] of [[92, 92], [W - 92, 92], [92, H - 92], [W - 92, H - 92]] as const) {
      c.beginPath();
      c.moveTo(x, y - 17);
      c.lineTo(x + 11, y);
      c.lineTo(x, y + 17);
      c.lineTo(x - 11, y);
      c.fill();
    }
  });

/** La cara: la misma para todos. Oscura y tranquila arriba, donde va el texto. */
export const cara = () =>
  carta((c) => {
    const g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#1c1240');
    g.addColorStop(1, '#120a2e');
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
    c.lineWidth = 1.4;
    c.strokeStyle = 'rgba(150,120,255,.16)';
    roseta(c, W / 2, H * 0.73, 190, 12, 8, 0.12);
  });

/** El marco de la cara. */
export const luzCara = () =>
  carta((c) => {
    c.fillStyle = '#000';
    c.fillRect(0, 0, W, H);
    c.strokeStyle = neon(c);
    c.shadowColor = '#9a4dff';
    c.lineWidth = 5;
    c.shadowBlur = 20;
    redondo(c, 30, 44);
    c.stroke();
  });

/** Aros donde va el dedo, y una raya. Van en su propia malla: al revelar se apagan y no cruzan el texto. */
export const arosCara = () =>
  carta((c) => {
    c.strokeStyle = neon(c);
    c.shadowColor = '#9a4dff';
    c.shadowBlur = 10;
    c.lineWidth = 3;
    for (const [r, a] of [[56, 0.8], [88, 0.45], [122, 0.25]] as const) {
      c.globalAlpha = a;
      c.beginPath();
      c.arc(W / 2, H * 0.73, r, 0, 7);
      c.stroke();
    }
    c.globalAlpha = 0.5;
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(130, H * 0.5);
    c.lineTo(W - 130, H * 0.5);
    c.stroke();
  });

/** Resplandor del antifaz: su silueta muy difuminada. */
export const haloAntifaz = () =>
  lienzo(
    512,
    (c) => {
      const p = ([x, y]: Punto): Punto => [256 + x * 150, 200 - y * 150];
      c.beginPath();
      for (const { inicio, tramos } of [CONTORNO, ...OJOS]) {
        c.moveTo(...p(inicio));
        for (const [a, b, f] of tramos) c.bezierCurveTo(...p(a), ...p(b), ...p(f));
        c.closePath();
      }
      c.fillStyle = '#fff';
      c.shadowColor = '#fff';
      for (const b of [70, 40, 18]) {
        c.shadowBlur = b;
        c.globalAlpha = 0.5;
        c.fill('evenodd');
      }
    },
    384,
  );
