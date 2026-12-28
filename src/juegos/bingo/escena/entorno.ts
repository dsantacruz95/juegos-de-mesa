// Reflejos de neón para lo brillante: una habitación oscura con paneles de luz, sin imágenes.
import { BackSide, BoxGeometry, Color, DoubleSide, Mesh, MeshBasicMaterial, PMREMGenerator, Scene, type Side, type WebGLRenderTarget, type WebGLRenderer } from 'three';

export function crearEntorno(renderer: WebGLRenderer): WebGLRenderTarget {
  const sala = new Scene();
  const caja = new BoxGeometry();
  const materiales: MeshBasicMaterial[] = [];
  const poner = (color: number, fuerza: number, sitio: [number, number, number], tamano: [number, number, number], side: Side = DoubleSide) => {
    const material = new MeshBasicMaterial({ color: new Color(color).multiplyScalar(fuerza), side });
    materiales.push(material);
    const malla = new Mesh(caja, material);
    malla.position.set(...sitio);
    malla.scale.set(...tamano);
    sala.add(malla);
  };
  poner(0x2a2260, 1, [0, 0, 0], [20, 20, 20], BackSide);
  poner(0xffffff, 9, [0, 9, 3], [7, 0.2, 5]);
  poner(0xffffff, 2.5, [-3, 3, 9.5], [5, 3, 0.2]);
  poner(0x22e6ff, 5, [-9.5, 1, 1], [0.2, 9, 3]);
  poner(0xff3bd4, 5, [9.5, 0, 1], [0.2, 9, 3]);
  const generador = new PMREMGenerator(renderer);
  const destino = generador.fromScene(sala, 0.03);
  generador.dispose();
  caja.dispose();
  for (const material of materiales) material.dispose();
  return destino;
}
