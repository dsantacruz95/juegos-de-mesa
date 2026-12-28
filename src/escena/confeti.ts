// Confeti del ganador: papeles y cintas que salen de las dos esquinas de abajo y caen girando.
import {
  AmbientLight, Color, DirectionalLight, DoubleSide, DynamicDrawUsage, InstancedMesh, MeshStandardMaterial, Object3D,
  PerspectiveCamera, PlaneGeometry, Scene, WebGLRenderer,
} from 'three';
import { crearBucle } from './bucle';
import type { EscenaBase, OpcionesEscena } from './tipos';

const COLORES = [0x22e6ff, 0xff3bd4, 0xb6ff3b, 0xffc93b, 0x9a7bff, 0xffffff].map((c) => new Color(c));
const CAMPO = (30 * Math.PI) / 180;
export const CONFETI_MS = 4_000;
const GRAVEDAD = 620;

export function crearConfeti(canvas: HTMLCanvasElement, { calidad, movimientoReducido, ahora = () => performance.now() }: OpcionesEscena): EscenaBase {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  renderer.setClearColor(0x000000, 0);
  const escena = new Scene();
  const camara = new PerspectiveCamera((CAMPO * 180) / Math.PI, 1, 10, 6000);
  const luz = new DirectionalLight(0xffffff, 2.2);
  luz.position.set(0.3, 1, 1);
  escena.add(new AmbientLight(0xffffff, 1.3), luz);
  const total = calidad === 'alta' ? 220 : 110;
  const papel = new PlaneGeometry(1, 1, 1, 3);
  // Un poco combado, para que la luz lo recorra al girar.
  const { position } = papel.attributes;
  for (let i = 0; i < position!.count; i++) position!.setZ(i, 0.22 * (1 - (2 * position!.getY(i)) ** 2));
  papel.computeVertexNormals();
  const papeles = new InstancedMesh(papel, new MeshStandardMaterial({ side: DoubleSide, roughness: 0.45, metalness: 0.1 }), total);
  papeles.instanceMatrix.setUsage(DynamicDrawUsage);
  papeles.frustumCulled = false;
  escena.add(papeles);

  let ancho = 1;
  let alto = 1;
  let inicio: number | null = null;
  let reducido = movimientoReducido;
  const datos = Array.from({ length: total }, (_, i) => {
    const lado = i % 2 ? 1 : -1;
    papeles.setColorAt(i, COLORES[i % COLORES.length]!);
    return {
      lado, sale: Math.random() * 450,
      vx: 0.25 + Math.random() * 0.95, vy: 0.75 + Math.random() * 0.55, z: (Math.random() - 0.35) * 420,
      giro: [Math.random() * 6, Math.random() * 6, Math.random() * 6], w: [2 + Math.random() * 7, 1 + Math.random() * 4, Math.random() * 5],
      tamano: [7 + Math.random() * 6, i % 7 === 0 ? 30 : 11 + Math.random() * 8], vaiven: Math.random() * 6,
    };
  });
  const pieza = new Object3D();

  const pintar = (t: number): boolean => {
    inicio ??= t;
    const paso = t - inicio;
    datos.forEach((d, i) => {
      const s = Math.max(0, paso - d.sale) / 1000;
      // Sube con fuerza, el aire la frena y cae meciéndose.
      const freno = (1 - Math.exp(-2.1 * s)) / 2.1;
      const x = d.lado * (ancho / 2 + 10) - d.lado * d.vx * ancho * 1.15 * freno + Math.sin(d.vaiven + s * 3) * 14;
      const y = -alto / 2 - 20 + d.vy * alto * 2.5 * freno - Math.min(GRAVEDAD * 0.5 * s * s, 60 * s * s + 150 * s);
      pieza.position.set(x, y, d.z);
      pieza.rotation.set(d.giro[0]! + d.w[0]! * s, d.giro[1]! + d.w[1]! * s, d.giro[2]! + d.w[2]! * s);
      const apaga = Math.min(1, Math.max(0, (CONFETI_MS - paso) / 500));
      pieza.scale.set(d.tamano[0]! * apaga, d.tamano[1]! * apaga, 10 * apaga);
      if (s === 0) pieza.scale.setScalar(0);
      pieza.updateMatrix();
      papeles.setMatrixAt(i, pieza.matrix);
    });
    papeles.instanceMatrix.needsUpdate = true;
    papeles.visible = !reducido;
    renderer.render(escena, camara);
    return !reducido && paso < CONFETI_MS;
  };
  const bucle = crearBucle(pintar, () => {}, ahora);

  return {
    redimensionar() {
      ancho = canvas.clientWidth;
      alto = canvas.clientHeight;
      if (!ancho || !alto) return;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, calidad === 'alta' ? 1.5 : 1));
      renderer.setSize(ancho, alto, false);
      camara.aspect = ancho / alto;
      camara.position.z = alto / 2 / Math.tan(CAMPO / 2);
      camara.far = camara.position.z * 3;
      camara.updateProjectionMatrix();
      bucle.pedir();
    },
    reducirMovimiento(si) {
      reducido = si;
      bucle.pedir();
    },
    pausar: bucle.pausar,
    liberar() {
      bucle.pausar(true);
      papeles.dispose();
      papel.dispose();
      papeles.material.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
