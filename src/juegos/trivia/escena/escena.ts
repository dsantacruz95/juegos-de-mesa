// La ruleta en 3D: echada hacia atrás, con sus ocho casillas, el aro de focos y la flecha que golpea al pasar.
import {
  AdditiveBlending,
  AmbientLight,
  BufferGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  DirectionalLight,
  ExtrudeGeometry,
  Group,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  Shape,
  ShapeGeometry,
  SphereGeometry,
  SRGBColorSpace,
  Sprite,
  SpriteMaterial,
  TorusGeometry,
  Vector3,
  WebGLRenderer,
  type Material,
  type Texture,
} from 'three';
import { crearBucle } from '../../../escena/bucle';
import { avance, suave } from '../../../escena/curvas';
import { crearEntorno } from '../../../escena/entorno';
import { lienzo, texturaHalo } from '../../../escena/recursos';
import type { EscenaBase, OpcionesEscena } from '../../../escena/tipos';
import { BANDA } from '../materias';
import { RULETA } from '../motor/constantes';
import { anguloEn, casillaEn, finDe, PASO, REPOSO, RUEDA_MS, type Giro } from './giro';

export interface EstadoRuleta {
  giro: Giro | null;
  /** Cuándo empezó, en la hora de esta pantalla. */
  desde: number;
  /** Se mece para que la giren. */
  invita: boolean;
  /** Fuera de la vista no se dibuja. */
  visible: boolean;
}

export interface EscenaRuleta extends EscenaBase {
  mostrar(estado: EstadoRuleta): void;
  /** Para las pruebas. `caja`: lo que ocupa en el lienzo, de 0 a 1. */
  medidas(): { angulo: number; casilla: number; cuadros: number; calidad: string; caja: { x0: number; y0: number; x1: number; y1: number } };
}

const FOCOS = 24;
/** Lo que tarda en levantarse la casilla que tocó. */
const SUBE_MS = 450;
const CAMPO = 30;
/** Lo que tiene que caber, en las unidades de la escena. */
const ALTO = 6.75;
const ANCHO = 7;

async function textura(svg: string): Promise<Texture> {
  const imagen = new Image();
  imagen.src = `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
  await imagen.decode();
  const canvas = document.createElement('canvas');
  canvas.width = 336;
  canvas.height = 348;
  canvas.getContext('2d')!.drawImage(imagen, 0, 0, 336, 348);
  const mapa = new CanvasTexture(canvas);
  mapa.colorSpace = SRGBColorSpace;
  mapa.anisotropy = 4;
  return mapa;
}

/** Un trozo de anillo entre dos radios y dos ángulos. */
function trozo(r0: number, r1: number, a0: number, a1: number): Shape {
  const forma = new Shape();
  forma.absarc(0, 0, r1, a0, a1, false);
  forma.absarc(0, 0, r0, a1, a0, true);
  forma.closePath();
  return forma;
}

/** `dibujos`: el SVG de cada personaje, por casilla. */
export async function crearEscena(canvas: HTMLCanvasElement, opciones: OpcionesEscena, dibujos: Record<string, string>): Promise<EscenaRuleta> {
  const ahora = opciones.ahora ?? (() => performance.now());
  let calidad = opciones.calidad;
  let reducido = opciones.movimientoReducido;
  let estado: EstadoRuleta = { giro: null, desde: 0, invita: false, visible: false };
  let angulo = REPOSO;

  // Falla sin WebGL 2: quien llama se queda con la dibujada.
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  renderer.setClearColor(0x000000, 0);
  const escena = new Scene();
  const camara = new PerspectiveCamera(CAMPO, 1, 0.1, 60);
  const entorno = crearEntorno(renderer);
  escena.environment = entorno.texture;
  escena.environmentIntensity = 0.32;
  const sol = new DirectionalLight(0xffffff, 1.15);
  sol.position.set(-3, 6, 7);
  escena.add(sol, new AmbientLight(0xffffff, 0.62));

  const halo = texturaHalo();
  const signo = lienzo(256, (c) => {
    c.font = '900 220px system-ui, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.lineWidth = 26;
    c.lineJoin = 'round';
    c.strokeStyle = '#0b0718';
    c.strokeText('?', 128, 136);
    c.fillStyle = '#fff';
    c.fillText('?', 128, 136);
  });
  const texturas: Texture[] = [halo, signo];
  let caras: Texture[];
  try {
    caras = await Promise.all(RULETA.map((casilla) => textura(dibujos[casilla]!)));
  } catch (e) {
    entorno.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    throw e;
  }
  texturas.push(...caras);

  const todo = new Group();
  todo.rotation.x = -0.6;
  todo.position.y = 0.1;
  escena.add(todo);
  const rueda = new Group();
  todo.add(rueda);
  const poner = (padre: Object3D, geometria: BufferGeometry, material: Material, x = 0, y = 0, z = 0) => {
    const malla = new Mesh(geometria, material);
    malla.position.set(x, y, z);
    padre.add(malla);
    return malla;
  };

  // Fondo, canto y aro.
  poner(todo, new CylinderGeometry(3.12, 3.3, 0.75, 72), new MeshStandardMaterial({ color: 0x4a38b0, metalness: 0.1, roughness: 0.45 }), 0, 0, -0.3).rotation.x = Math.PI / 2;
  poner(todo, new TorusGeometry(3.24, 0.07, 10, 96), new MeshBasicMaterial({ color: 0xff9a3c }), 0, 0, -0.55);
  poner(todo, new TorusGeometry(2.93, 0.2, 16, 96), new MeshStandardMaterial({ color: 0x6a55e0, metalness: 0.15, roughness: 0.38 }), 0, 0, 0.14);

  const focos = new InstancedMesh(new SphereGeometry(0.1, 14, 10), new MeshBasicMaterial(), FOCOS);
  const luces: Sprite[] = [];
  const pieza = new Object3D();
  for (let i = 0; i < FOCOS; i++) {
    const a = (i / FOCOS) * 2 * Math.PI;
    pieza.position.set(Math.cos(a) * 2.93, Math.sin(a) * 2.93, 0.36);
    pieza.updateMatrix();
    focos.setMatrixAt(i, pieza.matrix);
    if (i % 2) continue;
    const luz = new Sprite(new SpriteMaterial({ map: halo, color: 0xffc93b, transparent: true, depthWrite: false, blending: AdditiveBlending }));
    luz.position.set(pieza.position.x, pieza.position.y, 0.42);
    luz.scale.set(0.75, 0.75, 1);
    luces.push(luz);
    todo.add(luz);
  }
  todo.add(focos);
  const [apagado, prendido, color] = [new Color(0x9a6f25), new Color(0xfff0b8), new Color()];
  /** Una ola lenta: ningún foco parpadea. */
  const alumbrar = (t: number) => {
    for (let i = 0; i < FOCOS; i++) {
      const brillo = reducido ? (i % 2 ? 0.25 : 1) : 0.55 + 0.45 * Math.cos((i / FOCOS) * 8 * Math.PI - t / 480);
      focos.setColorAt(i, color.lerpColors(apagado, prendido, brillo));
      if (i % 2 === 0) luces[i / 2]!.material.opacity = 0.85 * brillo;
    }
    focos.instanceColor!.needsUpdate = true;
  };

  // Las ocho casillas. Cada una va en su grupo, para levantar la que toca.
  const plano = new PlaneGeometry(1, 1);
  const casillas = RULETA.map((casilla, i) => {
    const grupo = new Group();
    const [a0, a1] = [i * PASO + 0.012, (i + 1) * PASO - 0.012];
    const medio = (a0 + a1) / 2;
    const tono = new Color(BANDA[casilla].color);
    const alto = casilla === 'viti' ? 0.3 : 0.18;
    const cuerpo = new MeshStandardMaterial({ color: tono, roughness: 0.5, metalness: 0, emissive: tono, emissiveIntensity: 0.16 });
    poner(grupo, new ExtrudeGeometry(trozo(0.62, 2.68, a0, a1), { depth: alto, bevelEnabled: true, bevelSize: 0.035, bevelThickness: 0.05, bevelSegments: 2, curveSegments: 14 }), cuerpo);
    const filo = new MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.42 });
    poner(grupo, new ShapeGeometry(trozo(2.44, 2.6, a0 + 0.05, a1 - 0.05), 14), filo, 0, 0, alto + 0.07);
    const sombra = new MeshBasicMaterial({ map: halo, color: 0x000000, transparent: true, opacity: 0.55, depthWrite: false });
    poner(grupo, plano, sombra, Math.cos(medio) * 1.66, Math.sin(medio) * 1.66, alto + 0.075).scale.setScalar(1.35);
    const dibujo = new MeshBasicMaterial({ map: caras[i]!, transparent: true, alphaTest: 0.02 });
    const cara = poner(grupo, plano, dibujo, Math.cos(medio) * 1.7, Math.sin(medio) * 1.7, alto + 0.24);
    cara.scale.set(1.24, 1.285, 1);
    cara.rotation.z = medio - Math.PI / 2;
    cara.renderOrder = 2;
    rueda.add(grupo);
    return { grupo, tono, cuerpo, filo, dibujo };
  });
  /** `sube` de 0 a 1: la que tocó se levanta y las demás se apagan. */
  const senalar = (cual: number | null, sube: number) =>
    casillas.forEach(({ grupo, tono, cuerpo, filo, dibujo }, i) => {
      const suya = cual === i;
      const baja = cual === null || suya ? 0 : sube;
      grupo.position.z = suya ? 0.32 * sube : 0;
      cuerpo.emissiveIntensity = suya ? 0.16 + 0.42 * sube : 0.16 * (1 - baja);
      cuerpo.color.copy(tono).multiplyScalar(1 - 0.68 * baja);
      filo.opacity = 0.42 * (1 - 0.7 * baja) + (suya ? 0.4 * sube : 0);
      dibujo.color.setScalar(1 - 0.62 * baja);
    });

  // El centro.
  const cupula = poner(todo, new SphereGeometry(0.74, 36, 18, 0, 2 * Math.PI, 0, Math.PI / 2), new MeshStandardMaterial({ color: 0xff9a3c, roughness: 0.25, metalness: 0.15 }), 0, 0, 0.22);
  cupula.rotation.x = Math.PI / 2;
  cupula.scale.y = 0.62;
  poner(todo, new TorusGeometry(0.76, 0.08, 10, 48), new MeshStandardMaterial({ color: 0xffffff, roughness: 0.2, metalness: 0.4 }), 0, 0, 0.28);
  poner(todo, plano, new MeshBasicMaterial({ map: signo, transparent: true }), 0, -0.12, 0.72).renderOrder = 3;

  // La flecha cuelga de su perno.
  const flecha = new Group();
  flecha.position.set(0, 3.16, 0.55);
  todo.add(flecha);
  const punta = new Shape();
  punta.moveTo(0, -0.76);
  punta.quadraticCurveTo(0.16, -0.34, 0.4, 0);
  punta.quadraticCurveTo(0.42, 0.28, 0, 0.3);
  punta.quadraticCurveTo(-0.42, 0.28, -0.4, 0);
  punta.quadraticCurveTo(-0.16, -0.34, 0, -0.76);
  poner(
    flecha,
    new ExtrudeGeometry(punta, { depth: 0.16, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.08, bevelSegments: 3 }),
    new MeshStandardMaterial({ color: 0xffffff, roughness: 0.18, metalness: 0.25, emissive: 0xffffff, emissiveIntensity: 0.15 }),
  );
  poner(flecha, new SphereGeometry(0.16, 20, 14), new MeshStandardMaterial({ color: 0xff3bd4, roughness: 0.25 }), 0, 0, 0.27);

  let plazo: ReturnType<typeof setTimeout> | undefined;
  const pintar = (t: number): boolean => {
    if (!estado.visible) return false;
    const { giro, desde, invita } = estado;
    const va = t - desde;
    const rodando = !!giro && va < RUEDA_MS;
    const meciendo = !giro && invita && !reducido;
    const antes = angulo;
    if (!giro) angulo = REPOSO + (meciendo ? 0.07 * Math.sin(t / 700) : 0);
    // Con movimiento reducido no rueda: a la misma hora que en las demás pantallas, ya paró.
    else angulo = reducido ? (rodando ? REPOSO : finDe(giro)) : anguloEn(giro, va);
    rueda.rotation.z = angulo;
    const sube = !giro || rodando ? 0 : reducido ? 1 : suave(avance(va, RUEDA_MS, SUBE_MS));
    senalar(giro && !rodando ? giro.casilla : null, sube);
    // Cada borde que pasa la empuja, y vuelve antes del siguiente.
    const enCasilla = (((Math.PI / 2 - angulo) / PASO) % 1 + 1) % 1;
    const empuje = rodando && !reducido ? Math.min(1, Math.abs(antes - angulo) * 9) : 0;
    flecha.rotation.z = 0.5 * empuje * Math.max(0, 1 - enCasilla * 2.2);
    alumbrar(t);
    renderer.render(escena, camara);
    return !reducido && (meciendo || rodando || (!!giro && sube < 1));
  };
  const bucle = crearBucle(
    pintar,
    (media) => {
      if (calidad === 'alta') {
        calidad = 'baja';
        medir();
      } else if (media > 80) opciones.rendirse?.();
    },
    ahora,
  );

  function medir(): void {
    const [ancho, alto] = [canvas.clientWidth, canvas.clientHeight];
    if (!ancho || !alto) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, calidad === 'alta' ? 2 : 1.25));
    renderer.setSize(ancho, alto, false);
    camara.aspect = ancho / alto;
    camara.position.z = Math.max(ALTO, ANCHO / camara.aspect) / 2 / Math.tan((CAMPO * Math.PI) / 360);
    camara.updateProjectionMatrix();
    bucle.pedir();
  }

  let liberada = false;
  const creada: EscenaRuleta = {
    mostrar(nuevo) {
      estado = nuevo;
      clearTimeout(plazo);
      if (reducido && estado.giro) plazo = setTimeout(bucle.pedir, Math.max(0, RUEDA_MS - (ahora() - estado.desde)) + 20);
      bucle.pedir();
    },
    medidas() {
      const borde = Array.from({ length: 72 }, (_, i) => new Vector3(Math.cos((i / 36) * Math.PI) * 3.31, Math.sin((i / 36) * Math.PI) * 3.31, -0.62));
      const puntos = [...borde, new Vector3(0, 3.52, 0.6)].map((p) => todo.localToWorld(p).project(camara));
      const [xs, ys] = [puntos.map((p) => (p.x + 1) / 2), puntos.map((p) => (1 - p.y) / 2)];
      const caja = { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
      return { angulo, casilla: casillaEn(angulo), cuadros: bucle.cuadros, calidad, caja };
    },
    redimensionar: medir,
    reducirMovimiento(si) {
      reducido = si;
      creada.mostrar(estado);
    },
    pausar: bucle.pausar,
    liberar() {
      if (liberada) return;
      liberada = true;
      clearTimeout(plazo);
      bucle.pausar(true);
      const cosas = new Set<BufferGeometry | Material>();
      escena.traverse((objeto) => {
        const { geometry, material } = objeto as Mesh;
        if (geometry) cosas.add(geometry);
        if (material) cosas.add(material as Material);
        if (objeto instanceof InstancedMesh) objeto.dispose();
      });
      // Three comparte una tabla de luz entre renderers: sin soltarla, cada escena cerrada seguiría en memoria.
      for (const cosa of cosas) {
        const { uniforms } = renderer.properties.get(cosa) as { uniforms?: { dfgLUT?: { value: Texture | null } } };
        uniforms?.dfgLUT?.value?.dispose();
      }
      for (const cosa of cosas) cosa.dispose();
      for (const mapa of texturas) mapa.dispose();
      entorno.dispose();
      renderer.dispose();
      // El navegador limita los contextos vivos: se suelta en el acto.
      renderer.forceContextLoss();
    },
  };
  return creada;
}
