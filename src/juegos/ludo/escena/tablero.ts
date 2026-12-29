// El tablero: base con canto de neón, casas, losas en relieve, pasillos y meta. No se mueve; solo se enciende la casa que juega.
import {
  AdditiveBlending, CatmullRomCurve3, Color, DoubleSide, Float32BufferAttribute, Group, InstancedMesh, Matrix4, Mesh,
  MeshBasicMaterial, MeshStandardMaterial, OctahedronGeometry, PlaneGeometry, Shape, ShapeGeometry, TorusGeometry, TubeGeometry, Vector3,
  type BufferGeometry, type Texture,
} from 'three';
import { lienzo } from '../../../escena/recursos';
import { BASE, esSegura, girar, lugarDe, RECORRIDO, ULTIMA_DEL_RECORRIDO, type Color as Casa, type Punto } from '../motor';
import { ESTRELLA, TONOS } from './colores';
import { bloque, contorno, cuadrado, figura, juntar, mezclar, type Parte } from './formas';

/** Alto de la cara de arriba de cada cosa, en casillas. */
export const ALTO_LOSA = 0.16;
export const ALTO_NIDO = 0.2;
export const ALTO_META = 0.26;
/** De canto a canto. */
export const LADO = 16;

/** Los cuatro lugares de la pantalla: 0 abajo a la izquierda y en sentido horario. */
const LUGARES = [0, 1, 2, 3] as const;
const CENTRO_CASA = [-4.5, 4.5] as const;
const NOCHE = 0x17103f;
const LADO_PATIO = 4.7;
const PX_PATIO = 384 / LADO_PATIO;
const cuarto = (lugar: number) => new Matrix4().makeRotationY(-lugar * (Math.PI / 2));

export interface OpcionesTablero {
  porCasa: 2 | 4;
  /** El color de abajo a la izquierda. */
  frente: Casa;
  /** Cada casa mira a su lado; si no, todo mira a quien está de frente. */
  mesa: boolean;
}

export interface Tablero {
  grupo: Group;
  /** Cuánto brilla el aro de cada casa, de 0 a 1. */
  encender(casa: Casa, fuerza: number): void;
  gema: Mesh;
  texturas: Texture[];
}

/** Losa con el borde más claro: de lejos se lee la cuadrícula y de cerca, el canto. */
const texturaLosa = () =>
  lienzo(96, (c) => {
    const luz = c.createLinearGradient(0, 0, 96, 96);
    luz.addColorStop(0, '#ffffff');
    luz.addColorStop(0.5, '#cfcaf2');
    luz.addColorStop(1, '#9d95d6');
    c.fillStyle = luz;
    c.fillRect(0, 0, 96, 96);
    c.fillStyle = 'rgb(20 12 70 / 34%)';
    c.beginPath();
    c.roundRect(13, 13, 70, 70, 15);
    c.fill();
  });

/** El piso de cada casa: un sol de rayos y un nido hundido por ficha. En grises: el color lo pone cada casa. */
const texturaPatio = (nidos: readonly Punto[]) =>
  lienzo(384, (c) => {
    const luz = c.createRadialGradient(192, 192, 20, 192, 192, 270);
    luz.addColorStop(0, '#ffffff');
    luz.addColorStop(0.5, '#a8a8a8');
    luz.addColorStop(1, '#666666');
    c.fillStyle = luz;
    c.fillRect(0, 0, 384, 384);
    c.fillStyle = 'rgb(255 255 255 / 13%)';
    for (let i = 0; i < 14; i++) {
      const giro = (i * Math.PI) / 7;
      c.beginPath();
      c.moveTo(192, 192);
      c.arc(192, 192, 300, giro, giro + Math.PI / 14);
      c.fill();
    }
    for (const [x, y] of nidos) {
      const [px, py] = [192 + (x - CENTRO_CASA[0]) * PX_PATIO, 192 + (y - CENTRO_CASA[1]) * PX_PATIO];
      const hoyo = c.createRadialGradient(px - 5, py - 9, 4, px, py, 0.66 * PX_PATIO);
      hoyo.addColorStop(0, '#0c0c0c');
      hoyo.addColorStop(0.72, '#303030');
      hoyo.addColorStop(1, '#8a8a8a');
      c.fillStyle = hoyo;
      c.beginPath();
      c.arc(px, py, 0.64 * PX_PATIO, 0, Math.PI * 2);
      c.fill();
    }
  });

/** La cara de la base: noche con brillo de los cuatro colores hacia sus casas y un tejido fino. */
const texturaBase = (tono: (lugar: number) => string) =>
  lienzo(1024, (c) => {
    c.fillStyle = '#120a36';
    c.fillRect(0, 0, 1024, 1024);
    for (const lugar of LUGARES) {
      const [x, y] = girar(CENTRO_CASA, lugar).map((v) => 512 + v * 64) as [number, number];
      const luz = c.createRadialGradient(x, y, 40, x, y, 470);
      luz.addColorStop(0, `${tono(lugar)}4d`);
      luz.addColorStop(1, `${tono(lugar)}00`);
      c.fillStyle = luz;
      c.fillRect(0, 0, 1024, 1024);
    }
    c.strokeStyle = 'rgb(160 140 255 / 7%)';
    c.lineWidth = 2;
    for (let i = -1024; i < 2048; i += 32) {
      c.beginPath();
      c.moveTo(i, 0);
      c.lineTo(i + 1024, 1024);
      c.moveTo(i + 1024, 0);
      c.lineTo(i, 1024);
      c.stroke();
    }
  });

/** El resplandor del neón alrededor de la base, sobre la mesa. */
const texturaResplandor = (tono: (lugar: number) => string) =>
  lienzo(512, (c) => {
    c.filter = 'blur(20px)';
    c.lineWidth = 34;
    for (const lugar of LUGARES) {
      const [x, y] = girar([-1, 1], lugar);
      c.strokeStyle = tono(lugar);
      c.beginPath();
      c.moveTo(256, 256 + y * 158);
      c.lineTo(256 + x * 158, 256 + y * 158);
      c.lineTo(256 + x * 158, 256);
      c.stroke();
    }
  });

const pintado = (g: BufferGeometry, tono: (p: Vector3) => Color): BufferGeometry => {
  const pos = g.attributes.position!;
  const p = new Vector3();
  const datos = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) tono(p.fromBufferAttribute(pos as never, i)).toArray(datos, i * 3);
  g.setAttribute('color', new Float32BufferAttribute(datos, 3));
  return g;
};

/** El color de neón de un punto del borde: cada esquina, el de su casa, y se funden a mitad de lado. */
const deEsquina = (tono: (lugar: number) => string) => ({ x, z }: Vector3): Color => {
  const vuelta = ((Math.atan2(-x, z) * 2) / Math.PI - 0.5 + 4) % 4;
  const lugar = Math.round(vuelta) % 4;
  const lejos = vuelta - Math.round(vuelta);
  return new Color(tono(lugar)).lerp(new Color(tono((lugar + (lejos > 0 ? 1 : 3)) % 4)), Math.max(0, Math.abs(lejos) - 0.32) * 2.8);
};

const tubo = (lado: number, radio: number, grosor: number, y: number, tramos = 220) =>
  new TubeGeometry(
    new CatmullRomCurve3(contorno(lado, radio).getSpacedPoints(120).slice(0, -1).map((p) => new Vector3(p.x, y, p.y)), true),
    tramos, grosor, 8, true,
  );

export function crearTablero({ porCasa, frente, mesa }: OpcionesTablero): Tablero {
  const casaEn = (lugar: number) => ((lugar + frente) % 4) as Casa;
  const neonDe = (lugar: number) => TONOS[casaEn(lugar)].neon;
  /** Los símbolos miran a quien tiene el tablero de frente o, en la mesa, a su propio lado. */
  const giroDe = (lugar: number) => (mesa ? -lugar * (Math.PI / 2) : 0);
  const grupo = new Group();
  const texturas = [texturaLosa(), texturaBase(neonDe), texturaResplandor(neonDe), texturaPatio(Array.from({ length: porCasa }, (_, i) => lugarDe(0, i, BASE)))] as const;
  const [deLosa, deBase, deResplandor, dePatio] = texturas;
  const poner = (malla: Mesh, sombra = true) => {
    malla.receiveShadow = sombra;
    grupo.add(malla);
    return malla;
  };

  // Base y su canto.
  const base = bloque(cuadrado(LADO, 1.5), 0.8, 0.14, 10);
  base.translate(0, -0.8, 0);
  poner(new Mesh(base, new MeshStandardMaterial({ color: 0x2a1f6b, roughness: 0.3, metalness: 0.65 })));
  const cara = new ShapeGeometry(cuadrado(LADO - 0.3, 1.36), 10);
  cara.rotateX(-Math.PI / 2);
  const uv = cara.attributes.uv!;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / LADO + 0.5, uv.getY(i) / LADO + 0.5);
  cara.translate(0, 0.004, 0);
  poner(new Mesh(cara, new MeshStandardMaterial({ map: deBase, color: mesa ? 0xa79ad6 : 0xffffff, roughness: 0.55, metalness: 0, envMapIntensity: mesa ? 0.1 : 0.45 })));
  const neon = new MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  poner(new Mesh(pintado(tubo(LADO - 0.05, 1.5, 0.085, 0.03), deEsquina(neonDe)), neon), false);
  const piso = new Mesh(new PlaneGeometry(26, 26), new MeshBasicMaterial({ map: deResplandor, transparent: true, opacity: 0.75, blending: AdditiveBlending, depthWrite: false, toneMapped: false }));
  piso.rotation.x = -Math.PI / 2;
  piso.position.y = -0.82;
  poner(piso, false);

  // Losas del recorrido y de los pasillos.
  const camino = RECORRIDO.map((p) => girar(p, -frente));
  /** El lugar de un avance del color que está en ese lugar de la pantalla. */
  const enCasa = (lugar: number, ficha: number, avance: number) => girar(lugarDe(0, ficha, avance), lugar);
  const sitios: { x: number; y: number; color: number }[] = camino.map(([x, y], i) => ({
    x, y, color: i % 13 === 0 ? TONOS[(i / 13) as Casa].solido : esSegura(i) ? 0x9486ff : i % 2 ? 0x5a4fc4 : 0x4d42ad,
  }));
  for (const lugar of LUGARES) {
    for (let k = 1; k <= 5; k++) {
      const [x, y] = enCasa(lugar, 0, ULTIMA_DEL_RECORRIDO + k);
      sitios.push({ x, y, color: TONOS[casaEn(lugar)].solido });
    }
  }
  const forma = bloque(cuadrado(0.92, 0.17), ALTO_LOSA, 0.05, 4);
  const uvLosa = forma.attributes.uv!;
  for (let i = 0; i < uvLosa.count; i++) uvLosa.setXY(i, uvLosa.getX(i) + 0.5, uvLosa.getY(i) + 0.5);
  const losas = new InstancedMesh(forma, new MeshStandardMaterial({ map: deLosa, roughness: 0.34, metalness: 0.05, envMapIntensity: mesa ? 0.35 : 1 }), sitios.length);
  const matriz = new Matrix4();
  const tono = new Color();
  sitios.forEach(({ x, y, color }, i) => {
    losas.setMatrixAt(i, matriz.makeTranslation(x, 0, y));
    losas.setColorAt(i, tono.setHex(color));
  });
  poner(losas);

  // Marcas planas: símbolo en cada salida, estrella en las demás seguras y flechas hacia la meta.
  const marcas: Parte[] = [];
  const plana = (trazo: string, lado: number, [x, y]: Punto, giro: number, color: number) =>
    marcas.push({
      g: new ShapeGeometry(figura(trazo, lado), 5),
      color,
      m: new Matrix4().makeTranslation(x, ALTO_LOSA + 0.006, y).multiply(new Matrix4().makeRotationY(giro)).multiply(new Matrix4().makeRotationX(-Math.PI / 2)),
    });
  const flecha = 'M32 12L54 38L44 48L32 33L20 48L10 38Z';
  camino.forEach((p, i) => {
    if (esSegura(i) && i % 13) plana(ESTRELLA, 0.72, p, 0, 0xffffff);
  });
  for (const lugar of LUGARES) {
    const { trazo, solido } = TONOS[casaEn(lugar)];
    const haciaMeta = -lugar * (Math.PI / 2);
    plana(trazo, 0.66, enCasa(lugar, 0, 0), giroDe(lugar), 0xffffff);
    plana(flecha, 0.6, enCasa(lugar, 0, ULTIMA_DEL_RECORRIDO), haciaMeta, solido);
    for (let k = 1; k <= 5; k++) plana(flecha, 0.42, enCasa(lugar, 0, ULTIMA_DEL_RECORRIDO + k), haciaMeta, mezclar(solido, 0xffffff, 0.55));
  }
  poner(new Mesh(juntar(marcas), new MeshBasicMaterial({ vertexColors: true, side: DoubleSide })), false);

  // Casas.
  const solidas: Parte[] = [];
  const brillantes: Parte[] = [];
  const aros = {} as Record<Casa, MeshBasicMaterial>;
  for (const lugar of LUGARES) {
    const casa = casaEn(lugar);
    const { solido, neon: claro, trazo } = TONOS[casa];
    const en = (x: number, alto: number, y: number) => cuarto(lugar).multiply(new Matrix4().makeTranslation(x, alto, y));
    const [cx, cy] = CENTRO_CASA;
    solidas.push({ g: bloque(cuadrado(5.7, 1.05), 0.17, 0.08, 8), color: mezclar(solido, NOCHE, 0.2), m: en(cx, 0, cy) });
    solidas.push({ g: bloque(cuadrado(4.75, 0.8), 0.07, 0.03, 8), color: mezclar(solido, NOCHE, 0.72), m: en(cx, 0.17, cy) });
    for (let i = 0; i < porCasa; i++) {
      const [x, y] = lugarDe(0, i, BASE);
      const aro = new TorusGeometry(0.62, 0.05, 8, 40);
      aro.rotateX(Math.PI / 2);
      brillantes.push({ g: aro, color: new Color(claro).getHex(), m: en(x, 0.29, y) });
    }
    const [sx, sy] = girar(CENTRO_CASA, lugar);
    const patio = new ShapeGeometry(cuadrado(LADO_PATIO, 0.8), 8);
    const uvPatio = patio.attributes.uv!;
    for (let i = 0; i < uvPatio.count; i++) uvPatio.setXY(i, uvPatio.getX(i) / LADO_PATIO + 0.5, uvPatio.getY(i) / LADO_PATIO + 0.5);
    patio.rotateX(-Math.PI / 2);
    const piso = new Mesh(patio, new MeshStandardMaterial({ map: dePatio, color: mezclar(solido, NOCHE, 0.18), roughness: 0.6, metalness: 0, envMapIntensity: 0.4 }));
    piso.position.set(sx, 0.262, sy);
    piso.rotation.y = -lugar * (Math.PI / 2);
    poner(piso);
    const simbolo = bloque(figura(trazo, porCasa === 4 ? 1.35 : 2), 0.16, 0.05, 8);
    solidas.push({ g: simbolo, color: mezclar(solido, 0xffffff, 0.25), m: new Matrix4().makeTranslation(sx, 0.26, sy).multiply(new Matrix4().makeRotationY(giroDe(lugar))) });
    aros[casa] = new MeshBasicMaterial({ color: claro, toneMapped: false });
    const aro = new Mesh(tubo(4.8, 0.8, 0.07, 0, 120), aros[casa]);
    aro.position.set(sx, 0.27, sy);
    poner(aro, false);
  }
  // Meta: cuatro cuñas con la gema al centro.
  for (const lugar of LUGARES) {
    const cuna = new Shape();
    cuna.moveTo(0, -0.12).lineTo(1.32, -1.44).lineTo(-1.32, -1.44).lineTo(0, -0.12);
    solidas.push({ g: bloque(cuna, ALTO_META, 0.07, 1), color: TONOS[casaEn(lugar)].solido, m: cuarto(lugar) });
  }
  poner(new Mesh(juntar(solidas), new MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.05, envMapIntensity: mesa ? 0.3 : 0.9 })));
  poner(new Mesh(juntar(brillantes), new MeshBasicMaterial({ vertexColors: true, toneMapped: false })), false);
  const gema = poner(new Mesh(new OctahedronGeometry(0.46, 0), new MeshStandardMaterial({ color: 0xffffff, emissive: 0x8f7bff, emissiveIntensity: 0.55, roughness: 0.08, metalness: 0.35, flatShading: true })));
  gema.position.y = 0.78;
  gema.castShadow = true;

  return {
    grupo,
    gema,
    texturas: [...texturas],
    encender(casa, fuerza) {
      aros[casa].color.set(TONOS[casa].neon).multiplyScalar(0.45 + fuerza * 1.15);
    },
  };
}
