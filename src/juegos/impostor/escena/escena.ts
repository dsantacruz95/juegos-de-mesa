// La carta, el mazo y el antifaz en 3D. Solo decorativo: el texto y los controles van en HTML.
// Se carga con `import()`: es lo único que trae Three.js.
// Mide en píxeles CSS (una unidad = un px en z = 0), así la carta cae sobre su caja en cualquier tamaño.
import {
  AdditiveBlending,
  AmbientLight,
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  CubicBezierCurve3,
  CurvePath,
  DirectionalLight,
  DoubleSide,
  ExtrudeGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  NeutralToneMapping,
  Path,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  PointLight,
  Points,
  PointsMaterial,
  Scene,
  Shape,
  ShapeGeometry,
  Sprite,
  SpriteMaterial,
  TubeGeometry,
  Vector3,
  WebGLRenderer,
  type Material,
  type Object3D,
} from 'three';
import { crearBucle } from '../../../escena/bucle';
import { avance, suave } from '../../../escena/curvas';
import { materialHalo, texturaHalo } from '../../../escena/recursos';
import { CONTORNO, OJOS, type Punto, type Trazo } from './formas';
import { arosCara, cara, dorso, haloAntifaz, luzCara, luzDorso } from './texturas';
import type { Escena, EstadoEscena, OpcionesEscena } from './tipos';

/** Distancia de la cámara en px: la misma `perspective` del texto. */
const P = 1_000;
/** Alto sobre ancho de la carta, y su grosor sobre el ancho. */
const RAZON = 1.4;
const GROSOR = 0.026;
const VOLTEO = 260;
const PASO = 420;
const REVELAR = 1_100;
const CHISPAS_MS = 1_700;
/** Ni la calidad baja da abasto: mejor el naipe 2D. */
const INSERVIBLE_MS = 80;

const VIOLETA = 0xa45cff;
const ROSA = 0xff5be0;
const LILA = 0xe2c4ff;
const CIAN = 0x22e6ff;

const salida = (t: number) => 1 - (1 - t) ** 3;
const rebote = (t: number) => 1 + 2.9 * (t - 1) ** 3 + 1.9 * (t - 1) ** 2;
const mezcla = (a: number, b: number, p: number) => a + (b - a) * p;

function rectangulo(w: number, h: number, r: number): Shape {
  const f = new Shape();
  const x = w / 2;
  const y = h / 2;
  f.moveTo(-x + r, -y);
  f.lineTo(x - r, -y);
  f.absarc(x - r, -y + r, r, -Math.PI / 2, 0, false);
  f.lineTo(x, y - r);
  f.absarc(x - r, y - r, r, 0, Math.PI / 2, false);
  f.lineTo(-x + r, y);
  f.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI, false);
  f.lineTo(-x, -y + r);
  f.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5, false);
  return f;
}

function dibujarTrazo<T extends Path>(destino: T, { inicio, tramos }: Trazo): T {
  destino.moveTo(...inicio);
  for (const [a, b, c] of tramos) destino.bezierCurveTo(...a, ...b, ...c);
  return destino;
}

/** Tubo que sigue un trazo cerrado. */
function filete({ inicio, tramos }: Trazo, grosor: number, pasos: number): TubeGeometry {
  const v = ([x, y]: Punto) => new Vector3(x, y, 0);
  const camino = new CurvePath<Vector3>();
  let desde = inicio;
  for (const [a, b, c] of tramos) {
    camino.add(new CubicBezierCurve3(v(desde), v(a), v(b), v(c)));
    desde = c;
  }
  const puntos = camino.getSpacedPoints(pasos).slice(0, -1);
  return new TubeGeometry(new CatmullRomCurve3(puntos, true, 'catmullrom', 0.3), pasos, grosor, 6, true);
}

/** Las texturas cubren la carta entera. */
function conUv(geometria: ShapeGeometry): ShapeGeometry {
  const p = geometria.getAttribute('position');
  const uv = geometria.getAttribute('uv');
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) + 0.5, p.getY(i) / RAZON + 0.5);
  return geometria;
}

const cresta = (y: number) => 0.1 * Math.exp(-((y - 0.02) ** 2) * 9);

/** El contorno con los ojos calados, abombado como sobre una cara. */
function relieve(): ExtrudeGeometry {
  const forma = dibujarTrazo(new Shape(), CONTORNO);
  for (const ojo of OJOS) forma.holes.push(dibujarTrazo(new Path(), ojo));
  const geometria = new ExtrudeGeometry(forma, {
    depth: 0.05,
    bevelEnabled: true,
    bevelSize: 0.028,
    bevelThickness: 0.05,
    bevelSegments: 5,
    curveSegments: 24,
  });
  // Con computeVertexNormals se veían los triángulos: la normal se curva igual que la superficie.
  const p = geometria.getAttribute('position');
  const n = geometria.getAttribute('normal');
  const v = new Vector3();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    p.setZ(i, p.getZ(i) - 0.16 * x * x + 0.05 + (n.getZ(i) > 0.5 ? cresta(y) : 0));
    v.set(n.getX(i) + 0.55 * x * n.getZ(i), n.getY(i) + 18 * (y - 0.02) * cresta(y) * n.getZ(i), n.getZ(i)).normalize();
    n.setXYZ(i, v.x, v.y, v.z);
  }
  return geometria;
}

/** Sube un filete plano hasta la superficie del relieve. */
function curvar(geometria: TubeGeometry): TubeGeometry {
  const p = geometria.getAttribute('position');
  for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) - 0.16 * p.getX(i) ** 2 + 0.145 + cresta(p.getY(i)));
  return geometria;
}

export function crearEscena(canvas: HTMLCanvasElement, opciones: OpcionesEscena): Escena {
  const ahora = opciones.ahora ?? (() => performance.now());
  let calidad = opciones.calidad;
  let reducido = opciones.movimientoReducido;

  // Falla sin WebGL 2: quien llama se queda con el naipe 2D.
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = NeutralToneMapping;
  const escena = new Scene();
  const camara = new PerspectiveCamera(40, 1, 50, 4_000);
  camara.position.z = P;

  // Reflejos: un estudio de paneles de color horneado una sola vez.
  const estudio = new Scene();
  const plano = new PlaneGeometry(1, 1);
  const paneles: Material[] = [];
  const panel = (color: number, fuerza: number, x: number, y: number, z: number, w: number, h: number) => {
    const material = new MeshBasicMaterial({ color: new Color(color).multiplyScalar(fuerza), side: DoubleSide });
    paneles.push(material);
    const malla = new Mesh(plano, material);
    malla.position.set(x, y, z);
    malla.scale.set(w, h, 1);
    malla.lookAt(0, 0, 0);
    estudio.add(malla);
  };
  panel(0xffffff, 5, -3, 5, 4, 3.4, 0.5);
  panel(VIOLETA, 6, 5, 1, 3, 0.8, 5);
  panel(ROSA, 5, -5, -1, 2, 0.8, 5);
  panel(CIAN, 3, 1, -5, 3, 5, 0.6);
  panel(0x2a1766, 1, 0, 0, -6, 14, 14);
  const generador = new PMREMGenerator(renderer);
  const entorno = generador.fromScene(estudio, 0.03);
  generador.dispose();
  plano.dispose();
  for (const material of paneles) material.dispose();
  escena.environment = entorno.texture;
  escena.environmentIntensity = 0.85;

  escena.add(new AmbientLight(0x8a7bff, 0.5));
  const sol = new DirectionalLight(0xffffff, 1.3);
  sol.position.set(-200, 500, 700);
  const foco = new PointLight(ROSA, 420_000, 0, 2);
  foco.position.set(300, 260, 460);
  escena.add(sol, foco);

  // --- Texturas y materiales ---
  const tex = {
    dorso: dorso(),
    luzDorso: luzDorso(),
    cara: cara(),
    luzCara: luzCara(),
    aros: arosCara(),
    halo: haloAntifaz(),
    mancha: texturaHalo(),
  };
  const matCanto = new MeshStandardMaterial({ color: 0x8f5cff, metalness: 0.95, roughness: 0.22, emissive: 0x3c1390, emissiveIntensity: 0.7 });
  const matDorso = new MeshPhysicalMaterial({
    map: tex.dorso,
    emissiveMap: tex.luzDorso,
    emissive: 0xffffff,
    emissiveIntensity: 1.25,
    metalness: 0.55,
    roughness: 0.36,
    clearcoat: 1,
    clearcoatRoughness: 0.16,
    iridescence: 1,
    iridescenceIOR: 1.7,
  });
  const matCara = new MeshPhysicalMaterial({
    map: tex.cara,
    emissiveMap: tex.luzCara,
    emissive: 0xffffff,
    emissiveIntensity: 0.9,
    metalness: 0.2,
    roughness: 0.6,
    clearcoat: 0.5,
    clearcoatRoughness: 0.35,
  });
  const matAros = new MeshBasicMaterial({ map: tex.aros, transparent: true, depthWrite: false, toneMapped: false });
  const matAntifaz = new MeshPhysicalMaterial({
    color: 0xb884ff,
    metalness: 0.9,
    roughness: 0.2,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
    emissive: 0x4a148f,
    emissiveIntensity: 0.55,
    iridescence: 0.6,
    iridescenceIOR: 1.5,
  });
  // Las del mazo se ven a medias: material barato.
  const matMazo = new MeshStandardMaterial({
    map: tex.dorso,
    emissiveMap: tex.luzDorso,
    emissive: 0xffffff,
    emissiveIntensity: 0.55,
    metalness: 0.3,
    roughness: 0.6,
    color: 0x9a8cc4,
  });
  const matFilete = new MeshBasicMaterial({ color: LILA, toneMapped: false });

  // --- Piezas, en unidades de ancho de carta ---
  const bisel = 0.006;
  const geoCanto = new ExtrudeGeometry(rectangulo(1 - 2 * bisel, RAZON - 2 * bisel, 0.066), {
    depth: GROSOR - 2 * bisel,
    bevelEnabled: true,
    bevelSize: bisel,
    bevelThickness: bisel,
    bevelSegments: 3,
    curveSegments: 10,
  });
  geoCanto.translate(0, 0, -(GROSOR - 2 * bisel) / 2);
  const geoLado = conUv(new ShapeGeometry(rectangulo(0.988, RAZON - 0.012, 0.066), 10));
  const geoAntifaz = relieve();
  const geoFilete = curvar(filete(CONTORNO, 0.014, 150));
  const geoOjos = OJOS.map((ojo) => curvar(filete(ojo, 0.012, 60)));

  const crearCarta = (material: Material) => {
    const grupo = new Group();
    const dorsoCarta = new Mesh(geoLado, material);
    dorsoCarta.position.z = GROSOR / 2 + 0.0008;
    const caraCarta = new Mesh(geoLado, matCara);
    caraCarta.position.z = -GROSOR / 2 - 0.0008;
    caraCarta.rotation.y = Math.PI;
    grupo.add(new Mesh(geoCanto, matCanto), dorsoCarta, caraCarta);
    return grupo;
  };
  const crearAntifaz = () => {
    const grupo = new Group();
    const resplandor = new Sprite(materialHalo(tex.halo, VIOLETA, 0.75));
    resplandor.scale.set(3.41, 2.56, 1);
    grupo.add(resplandor, new Mesh(geoAntifaz, matAntifaz), new Mesh(geoFilete, matFilete), ...geoOjos.map((o) => new Mesh(o, matFilete)));
    return { grupo, resplandor };
  };

  const fondo = new Sprite(materialHalo(tex.mancha, 0x7a3dff, 0.5));
  const abanico = Array.from({ length: 6 }, () => crearCarta(matMazo));
  const sombra = new Sprite(new SpriteMaterial({ map: tex.mancha, color: 0x05020f, transparent: true, opacity: 0.75, depthWrite: false }));
  const carta = crearCarta(matDorso);
  const aros = new Mesh(geoLado, matAros);
  aros.position.z = -GROSOR / 2 - 0.002;
  aros.rotation.y = Math.PI;
  carta.add(aros);
  const antifaz = crearAntifaz();
  // La que se va al pasar, con su antifaz pegado.
  const saliente = crearCarta(matDorso);
  const antifazSaliente = crearAntifaz();
  antifazSaliente.grupo.scale.setScalar(0.33);
  antifazSaliente.grupo.position.z = GROSOR / 2;
  saliente.add(antifazSaliente.grupo);
  saliente.visible = false;
  escena.add(fondo, ...abanico, sombra, carta, antifaz.grupo, saliente);

  // Polvo de luz, solo detrás de la carta: por delante ensuciaba el texto.
  let semilla = 7;
  const azar = () => (semilla = (semilla * 16807) % 2147483647) / 2147483647;
  const puntos = (n: number, tamano: number) => {
    const geometria = new BufferGeometry();
    geometria.setAttribute('position', new BufferAttribute(new Float32Array(n * 3), 3));
    geometria.setAttribute('color', new BufferAttribute(new Float32Array(n * 3), 3));
    const nube = new Points(
      geometria,
      new PointsMaterial({ map: tex.mancha, size: tamano, vertexColors: true, transparent: true, depthWrite: false, blending: AdditiveBlending }),
    );
    nube.frustumCulled = false;
    escena.add(nube);
    return { nube, posicion: geometria.getAttribute('position'), color: geometria.getAttribute('color') };
  };
  const N = 90;
  const polvo = puntos(N, 13);
  const sitios = Array.from({ length: N }, (_, i) => {
    const c = new Color([VIOLETA, ROSA, LILA, 0x5b7bff][i % 4]!).multiplyScalar(0.25 + azar() * 0.6);
    polvo.color.setXYZ(i, c.r, c.g, c.b);
    return [azar() - 0.5, azar() - 0.5, azar() * 300 - 420] as const;
  });
  // Chispas de la revelación.
  const K = 150;
  const chispas = puntos(K, 20);
  chispas.nube.visible = false;
  const vuelos = Array.from({ length: K }, (_, i) => {
    const a = azar() * 6.283;
    const f = 90 + azar() * 330;
    return { x: Math.cos(a) * f, y: Math.sin(a) * f * 0.8 + 130, z: (azar() - 0.3) * 260, color: [VIOLETA, ROSA, LILA, CIAN][i % 4]! };
  });
  const tinta = new Color();

  // --- Estado ---
  let ancho = 1;
  let alto = 1;
  let meta = { x: 0, y: 0, w: 200 };
  let caja: typeof meta | null = null;
  let alza = 0;
  let alzaA = 0;
  let giro = 0;
  let giroDe = 0;
  let giroA = 0;
  let giroDesde = -Infinity;
  const inclina = { x: 0, y: 0 };
  let inclinaA = { x: 0, y: 0 };
  let turno: number | null = null;
  let pasoDesde = -Infinity;
  let faltan = 0;
  let carga = 0;
  let revelada: number | null = null;
  let texto: HTMLElement | null = null;
  let cuadros = 0;
  let visible = false;
  let liberada = false;
  let destapada = false;
  /** Recién tapada: no se dibuja hasta que la página haya pintado sin el texto. */
  let aplazada = false;
  let alCubierta: (() => void) | null = null;

  const mazo = () => (calidad === 'alta' ? 6 : 3);
  const continuo = () => calidad === 'alta' && !reducido;
  const animando = (t: number) =>
    !reducido &&
    (t - giroDesde < VOLTEO ||
      t - pasoDesde < PASO ||
      (revelada !== null && t - revelada < CHISPAS_MS + 200) ||
      carga > 0 ||
      Math.abs(alzaA - alza) > 0.3 ||
      Math.hypot(inclinaA.x - inclina.x, inclinaA.y - inclina.y) > 0.005 ||
      (caja !== null && Math.abs(meta.x - caja.x) + Math.abs(meta.y - caja.y) + Math.abs(meta.w - caja.w) > 0.3));

  function pintar(t: number, dt: number): void {
    caja ??= { ...meta };
    if (reducido) {
      // Sin movimiento: cada cambio es un corte al estado final.
      Object.assign(caja, meta);
      alza = alzaA;
      giro = giroA;
      inclina.x = inclina.y = 0;
    } else {
      const k = 1 - Math.exp(-dt * 14);
      inclina.x += (inclinaA.x - inclina.x) * k;
      inclina.y += (inclinaA.y - inclina.y) * k;
      alza += (alzaA - alza) * k;
      const suavidad = 1 - Math.exp(-dt * 9);
      caja.x += (meta.x - caja.x) * suavidad;
      caja.y += (meta.y - caja.y) * suavidad;
      caja.w += (meta.w - caja.w) * suavidad;
      giro = mezcla(giroDe, giroA, suave(avance(t, giroDesde, VOLTEO)));
    }
    const { x, w } = caja;
    const y = caja.y + alza;
    const reposo = continuo() ? t : 0;

    fondo.position.set(x, y, -260);
    fondo.scale.set(w * 3.6, w * 4.2, 1);
    fondo.material.opacity = 0.42 + 0.05 * Math.sin(reposo / 1_400);
    sombra.position.set(x, y - w * 0.03, -14);
    sombra.scale.set(w * 1.5, w * 1.95, 1);

    // Se inclina hacia el dedo; en reposo, un balanceo lento.
    const rx = inclina.y * 0.16 + (reposo ? Math.sin(reposo / 1_700) * 0.035 * (1 - giro) : 0);
    const ry = inclina.x * 0.2 + (reposo ? Math.sin(reposo / 2_300) * 0.06 * (1 - giro) : 0);
    const salto = Math.sin(Math.PI * giro) * w * 0.32;
    const p = reducido ? 1 : avance(t, pasoDesde, PASO);
    const entra = salida(p);
    const r = revelada === null ? 0 : reducido ? 1 : avance(t, revelada, REVELAR);
    const tiembla = reducido || r ? 0 : carga * Math.sin(t / 22) * 0.02;

    carta.scale.setScalar(w * mezcla(0.93, 1, entra));
    carta.position.set(x, y, mezcla(-40, salto, entra));
    carta.rotation.set(rx, ry + giro * Math.PI, mezcla(0.08, 0, entra) + tiembla);

    // El antifaz va pegado al dorso; al revelar se despega y queda flotando arriba.
    const despega = r ? salida(Math.min(1, r * 1.25)) : 0;
    const mascara = antifaz.grupo;
    mascara.visible = giro < 0.5 || r > 0;
    if (r) {
      mascara.scale.setScalar(w * mezcla(0.33, 0.37, despega));
      mascara.position.set(
        x,
        mezcla(y, y + (w * RAZON) / 2 - w * 0.16, rebote(Math.min(1, r * 1.1))),
        20 + Math.sin(Math.PI * r) * 200 + despega * 60,
      );
      mascara.rotation.set(
        -0.12 + 0.1 * Math.sin(reposo / 900),
        (1 - despega) * Math.PI * 2 + Math.sin(reposo / 1_300) * 0.25,
        Math.sin(reposo / 1_700) * 0.06,
      );
    } else {
      mascara.scale.setScalar(carta.scale.x * (0.33 + 0.03 * carga));
      mascara.position.set(0, 0, GROSOR / 2).applyEuler(carta.rotation).multiplyScalar(carta.scale.x).add(carta.position);
      mascara.position.z += carga * 50;
      mascara.rotation.copy(carta.rotation);
    }
    antifaz.resplandor.material.opacity =
      (0.5 + 0.08 * Math.sin(reposo / 900) + 0.5 * carga) *
      (r ? 0.9 * Math.abs(Math.cos(mascara.rotation.y)) ** 3 : Math.max(0, 1 - giro * 3));
    matAros.opacity = 1 - despega;

    const detras = Math.min(faltan, mazo());
    abanico.forEach((c, i) => {
      c.visible = i < detras;
      const lado = i % 2 ? -1 : 1;
      const n = Math.floor(i / 2) + 1;
      const angulo = -lado * n * 0.05;
      // Gira sobre un punto por debajo de la carta, como en la mano.
      const radio = w * 1.5;
      c.scale.setScalar(w * 0.97);
      c.position.set(x - Math.sin(angulo) * radio, y - radio + Math.cos(angulo) * radio - n * 3, -26 - i * 9);
      c.rotation.set(rx * 0.5, ry * 0.5, angulo);
    });

    saliente.visible = p < 1;
    if (p < 1) {
      const s = suave(p);
      saliente.scale.setScalar(w);
      saliente.position.set(x - s * (ancho * 0.5 + w), y + s * w * 0.35, 60 + Math.sin(Math.PI * s) * 120);
      saliente.rotation.set(0, -0.6 * s, 0.7 * s);
    }

    polvo.nube.visible = continuo();
    if (polvo.nube.visible) {
      const f = t / 1_000;
      sitios.forEach(([sx, sy, sz], i) => {
        const sube = (((sy + 0.5 + f * 0.012 * (1 + (i % 3))) % 1) - 0.5) * alto * 1.35;
        polvo.posicion.setXYZ(i, sx * ancho * 1.3 + Math.sin(f * 0.3 + i) * 14, sube, sz);
      });
      polvo.posicion.needsUpdate = true;
    }

    const q = revelada === null || reducido ? 1 : avance(t, revelada + 120, CHISPAS_MS);
    chispas.nube.visible = q > 0 && q < 1;
    if (chispas.nube.visible) {
      const s = q * 1.7;
      vuelos.forEach((v, i) => {
        chispas.posicion.setXYZ(i, x + v.x * s, y + w * 0.3 + v.y * s - 260 * s * s, 60 + v.z * s);
        tinta.setHex(v.color).multiplyScalar((1 - q) ** 1.5);
        chispas.color.setXYZ(i, tinta.r, tinta.g, tinta.b);
      });
      chispas.posicion.needsUpdate = chispas.color.needsUpdate = true;
    }

    if (texto) {
      // El texto HTML gira con la cara: misma perspectiva y mismos ángulos (la Y de CSS va al revés).
      texto.style.transform =
        `translate(${-meta.x}px,${meta.y}px) perspective(${P}px) ` +
        `translate3d(${x}px,${-y}px,${carta.position.z}px) ` +
        `rotateX(${-rx}rad) rotateY(${ry + (giro - 1) * Math.PI}rad) ` +
        `translateZ(${(GROSOR / 2) * w}px)`;
    }
    renderer.render(escena, camara);
    cuadros++;
    if (alCubierta && giroA === 0 && giro === 0) {
      requestAnimationFrame(alCubierta);
      alCubierta = null;
    }
  }

  const bucle = crearBucle(
    (t, dt) => {
      pintar(t, dt);
      return continuo() || animando(t);
    },
    (media) => {
      if (calidad === 'alta') bajar();
      else if (media > INSERVIBLE_MS) opciones.rendirse?.();
    },
    ahora,
  );
  const pedir = () => {
    if (visible && !liberada && !aplazada) bucle.pedir();
  };
  const ya = () => {
    if (visible && !liberada && !aplazada) pintar(ahora(), 0);
    pedir();
  };
  /** Un dibujo en la misma tarea (o justo antes de pintar) retrasaría el borrado del texto. */
  const aplazar = () => {
    aplazada = true;
    bucle.parar();
    requestAnimationFrame(() =>
      setTimeout(() => {
        if (!aplazada) return;
        aplazada = false;
        pedir();
      }),
    );
  };

  /** Sin barniz ni tornasol, el material cuesta bastante menos y se parece mucho. */
  function abaratar(): void {
    for (const m of [matDorso, matCara, matAntifaz]) m.clearcoat = m.iridescence = 0;
  }
  if (calidad === 'baja') abaratar();

  function redimensionar(): void {
    if (liberada) return;
    ancho = canvas.clientWidth;
    alto = canvas.clientHeight;
    visible = ancho > 0 && alto > 0;
    if (!visible) return bucle.parar();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, calidad === 'alta' ? 2 : 1));
    renderer.setSize(ancho, alto, false);
    camara.aspect = ancho / alto;
    camara.fov = (2 * Math.atan(alto / 2 / P) * 180) / Math.PI;
    camara.updateProjectionMatrix();
    ya();
  }

  function bajar(): void {
    if (calidad === 'baja') return;
    calidad = 'baja';
    abaratar();
    redimensionar();
  }

  return {
    redimensionar,
    medir(elemento) {
      if (liberada) return;
      const m = canvas.getBoundingClientRect();
      // Medida de maquetación: el texto transformado no la altera.
      const c = elemento.getBoundingClientRect();
      if (!c.width) return;
      const nueva = { x: c.left + c.width / 2 - m.left - ancho / 2, y: -(c.top + c.height / 2 - m.top - alto / 2), w: c.width };
      if (nueva.x === meta.x && nueva.y === meta.y && nueva.w === meta.w) return;
      meta = nueva;
      // La primera vez no viaja hasta su sitio.
      if (turno === null) caja = { ...meta };
      ya();
    },
    actualizar(estado: EstadoEscena) {
      const t = ahora();
      const vuelta = estado.destapada || estado.revelada ? 1 : 0;
      if (destapada && !estado.destapada) aplazar();
      if (estado.destapada) aplazada = false;
      destapada = estado.destapada;
      faltan = estado.faltan;
      alzaA = estado.destapada ? estado.alza : 0;
      if (turno === null) {
        // Lo que ya pasó antes de montar no se anima.
        giro = giroDe = giroA = vuelta;
        alza = alzaA;
        revelada = estado.revelada ? -1e9 : null;
      } else {
        if (estado.turno !== turno) {
          pasoDesde = t;
          giro = giroDe = giroA = 0;
        }
        if (estado.revelada !== (revelada !== null)) revelada = estado.revelada ? t : null;
        if (estado.revelada) carga = 0;
        if (vuelta !== giroA) {
          giroDe = giro;
          giroA = vuelta;
          giroDesde = t;
        }
      }
      turno = estado.turno;
      ya();
    },
    seguir(capa) {
      if (texto && texto !== capa) texto.style.transform = '';
      texto = capa;
      ya();
    },
    inclinar(x, y) {
      inclinaA = { x, y };
      pedir();
    },
    cargar(parte) {
      carga = parte;
      // Llega en cada cuadro mientras se sostiene: con pedirlo basta.
      pedir();
    },
    alCubrir(aviso) {
      alCubierta = aviso;
    },
    reducirMovimiento(si) {
      reducido = si;
      ya();
    },
    pausar: (si) => bucle.pausar(si),
    dibujar() {
      if (!liberada) pintar(ahora(), 0);
    },
    medidas() {
      carta.updateMatrixWorld();
      const m = canvas.getBoundingClientRect();
      const esquinas = ([[-1, 1], [1, 1], [1, -1], [-1, -1]] as const).map(([ex, ey]): [number, number] => {
        const v = new Vector3(ex * 0.5, (ey * RAZON) / 2, giro > 0.5 ? -GROSOR / 2 : GROSOR / 2)
          .applyMatrix4(carta.matrixWorld)
          .project(camara);
        return [m.left + ((v.x + 1) / 2) * ancho, m.top + ((1 - v.y) / 2) * alto];
      });
      return {
        cuadros,
        animando: animando(ahora()),
        calidad,
        movimientoReducido: reducido,
        geometrias: renderer.info.memory.geometries,
        texturas: renderer.info.memory.textures,
        esquinas,
      };
    },
    liberar() {
      if (liberada) return;
      liberada = true;
      bucle.parar();
      if (texto) texto.style.transform = '';
      const materiales = new Set<Material>();
      const geometrias = new Set<{ dispose(): void }>();
      escena.traverse((objeto: Object3D) => {
        const { geometry, material } = objeto as Mesh;
        // Los sprites comparten una geometría de Three.js; liberarla la suelta de este renderer.
        if (geometry) geometrias.add(geometry);
        if (material) materiales.add(material as Material);
      });
      for (const geometria of geometrias) geometria.dispose();
      for (const material of materiales) material.dispose();
      for (const textura of Object.values(tex)) textura.dispose();
      entorno.dispose();
      renderer.dispose();
      // El navegador limita los contextos vivos: se suelta en el acto.
      renderer.forceContextLoss();
    },
  };
}
