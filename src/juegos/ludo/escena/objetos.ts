// Lo que se le lanza a otro jugador. Cada objeto es una sola malla con el color en los vértices.
import { CatmullRomCurve3, ConeGeometry, CylinderGeometry, Matrix4, SphereGeometry, TorusGeometry, TubeGeometry, Vector3, type BufferGeometry } from 'three';
import { TONOS } from './colores';
import { bloque, figura, juntar, type Parte } from './formas';
import { OBJETOS, type Objeto } from './listaDeObjetos';

const en = (x = 0, y = 0, z = 0) => new Matrix4().makeTranslation(x, y, z);
const PLANTILLA = 'M20 6C32 0 46 6 47 20C48 32 42 38 43 48C44 58 38 62 31 62C22 62 18 56 18 46C18 34 10 14 20 6Z';
const BOCA = 'M4 30C12 18 22 10 28 13C30 14 31 15 32 16C33 15 34 14 36 13C42 10 52 18 60 30C54 46 44 53 32 53C20 53 10 46 4 30Z';
const ENTRE = 'M10 30C20 27 26 29 32 31C38 29 44 27 54 30C44 35 38 36 32 36C26 36 20 35 10 30Z';

/** De unos 2 de lado, centradas en el origen. */
const PARTES: Record<(typeof OBJETOS)[number]['id'], () => Parte[]> = {
  // La sayonara de siempre: plantilla blanca, suela y tiras azules.
  chancla: () => {
    const tira = (lado: number): Parte => {
      const curva = new CatmullRomCurve3([[0, 0.08, -0.62], [lado * 0.16, 0.36, -0.44], [lado * 0.42, 0.44, -0.1], [lado * 0.6, 0.02, 0.32]].map(([x, y, z]) => new Vector3(x, y, z)));
      return { g: new TubeGeometry(curva, 14, 0.1, 8), color: 0x1479ff };
    };
    return [
      { g: bloque(figura(PLANTILLA, 2.6), 0.26, 0.08, 8), color: 0x1479ff, m: en(0, -0.2, 0) },
      { g: bloque(figura(PLANTILLA, 2.3), 0.07, 0.02, 8), color: 0xffffff, m: en(0, 0.05, 0) },
      { g: new SphereGeometry(0.15, 12, 9), color: 0x1479ff, m: en(0, 0.16, -0.6) },
      tira(-1),
      tira(1),
    ];
  },
  tomate: () => {
    const g = new SphereGeometry(0.95, 28, 18);
    g.scale(1, 0.82, 1);
    const hojas = Array.from({ length: 5 }, (_, i): Parte => {
      const hoja = new ConeGeometry(0.17, 0.75, 6);
      hoja.rotateZ(Math.PI / 2);
      hoja.translate(-0.42, 0, 0);
      return { g: hoja, color: 0x3fae1b, m: new Matrix4().makeRotationY((i * Math.PI * 2) / 5).setPosition(0, 0.77, 0) };
    });
    return [{ g, color: 0xff2618 }, ...hojas, { g: new CylinderGeometry(0.07, 0.09, 0.36, 8), color: 0x2f7d12, m: en(0, 0.92, 0) }];
  },
  beso: () => [
    { g: bloque(figura(BOCA, 2.3), 0.42, 0.18, 12), color: 0xff1f63, m: en(0, -0.2, 0) },
    { g: bloque(figura(ENTRE, 2.3), 0.05, 0.01, 8), color: 0x8f0030, m: en(0, 0.2, 0) },
    { g: bloque(figura(TONOS[1].trazo, 0.75), 0.2, 0.06, 8), color: 0xff9ac4, m: en(0.95, 0.1, -0.75) },
  ],
  globo: () => {
    const g = new SphereGeometry(0.9, 28, 20);
    g.scale(1, 1.12, 1);
    const nudo = new ConeGeometry(0.2, 0.28, 12);
    const boca = new TorusGeometry(0.13, 0.05, 6, 14);
    boca.rotateX(Math.PI / 2);
    return [{ g, color: 0x2f9dff }, { g: nudo, color: 0x1f7fe0, m: en(0, 1.06, 0) }, { g: boca, color: 0x1f7fe0, m: en(0, 1.22, 0) }];
  },
  pastel: () => {
    const crema = Array.from({ length: 9 }, (_, i): Parte => {
      const giro = (i * Math.PI * 2) / 9;
      return { g: new SphereGeometry(0.27, 12, 9), color: 0xffffff, m: en(Math.cos(giro) * 0.78, 0.28, Math.sin(giro) * 0.78) };
    });
    return [
      { g: new CylinderGeometry(1.05, 0.78, 0.42, 28), color: 0xc98a4b, m: en(0, -0.06, 0) },
      { g: new CylinderGeometry(0.98, 0.98, 0.14, 28), color: 0xffb3d4, m: en(0, 0.2, 0) },
      ...crema,
      { g: new SphereGeometry(0.23, 14, 10), color: 0xe5122e, m: en(0, 0.5, 0) },
    ];
  },
};

export const geometriaDe = (objeto: Objeto): BufferGeometry => juntar(PARTES[OBJETOS[objeto].id]());
