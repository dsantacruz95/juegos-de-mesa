// La escena de BINGO. Un canvas transparente sobre la página: en el plano z = 0, un px es un px.
// Se carga con `import()`. No conoce la red ni guarda bolillas anteriores.
import {
  AdditiveBlending,
  AmbientLight,
  BackSide,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DirectionalLight,
  DynamicDrawUsage,
  ExtrudeGeometry,
  FrontSide,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  LatheGeometry,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  PerspectiveCamera,
  Quaternion,
  Scene,
  ShaderMaterial,
  Shape,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  TorusGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
  type Material,
  type Texture,
} from 'three';
import { crearBucle } from '../../../escena/bucle';
import { avance, suave } from '../../../escena/curvas';
import { texturaHalo } from '../../../escena/recursos';
import type { OpcionesEscena } from '../../../escena/tipos';
import { columnaDe } from '../motor/cartillas';
import { BOLILLAS, CENTRO } from '../motor/constantes';
import { tiene } from '../motor/figuras';
import { COLUMNAS_ATLAS, FILAS_ATLAS, texturaBolilla, texturaSinNumero, texturaTodas } from './bolillas';
import { COLORES } from './colores';
import { crearEntorno } from '../../../escena/entorno';
import { Pelotas, RADIO } from './pelotas';
import type { EscenaBingo, EstadoEscena, Zona, Zonas } from './tipos';

const CIAN = 0x22e6ff;
const MAGENTA = 0xff3bd4;
const LIMA = 0xb6ff3b;
const AMBAR = 0xffc93b;
const CAMPO = (24 * Math.PI) / 180;

const DURA = { mezcla: 700, sale: 700, cae: 1_100, rueda: 480, posa: 420, quita: 380, casilla: 260, entre: 85 };
/** El bombo descansa este tiempo después de la última bolilla, frenando al final. */
const DESCANSA_MS = 10_000;
const FRENA_MS = 1_500;
/** Las pelotas apiladas tiemblan: pasado esto, se dejan quietas. */
const ASIENTA_MS = 3_000;
/** En la espera, lo que el objetivo queda lleno antes de vaciarse. */
const LLENO_MS = 2_000;
/** Ni la calidad baja da abasto: mejor la versión 2D. */
const INSERVIBLE_MS = 80;

/** Caída con dos rebotes: 1 arriba, 0 en su sitio. */
export function rebote(p: number): number {
  if (p < 0.42) return 1 - (p / 0.42) ** 2;
  if (p < 0.74) return 0.2 * (1 - ((p - 0.58) / 0.16) ** 2);
  if (p < 0.92) return 0.05 * (1 - ((p - 0.83) / 0.09) ** 2);
  return 0;
}

function brilloDeBorde(color: number, fuerza: number, lado: typeof FrontSide | typeof BackSide): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: { tono: { value: new Color(color) }, fuerza: { value: fuerza } },
    vertexShader: `varying vec3 n; varying vec3 v;
      void main() { vec4 p = modelViewMatrix * vec4(position, 1.0); n = normalize(normalMatrix * normal); v = normalize(-p.xyz); gl_Position = projectionMatrix * p; }`,
    fragmentShader: `uniform vec3 tono; uniform float fuerza; varying vec3 n; varying vec3 v;
      void main() { float f = pow(1.0 - abs(dot(normalize(n), normalize(v))), 2.6);
        vec3 h = normalize(v + normalize(vec3(-0.5, 0.9, 0.7)));
        float g = pow(max(dot(normalize(n), h), 0.0), 24.0) * 0.16;
        gl_FragColor = vec4(tono * f + vec3(g), clamp(f * fuerza + g + 0.03, 0.0, 1.0)); }`,
    transparent: true,
    depthWrite: false,
    side: lado,
  });
}

/** `conBombo` lo arma y compila de entrada, que es lo más pesado. */
export async function crearEscena(canvas: HTMLCanvasElement, opciones: OpcionesEscena, conBombo = false): Promise<EscenaBingo> {
  const ahora = opciones.ahora ?? (() => performance.now());
  let calidad = opciones.calidad;
  let reducido = opciones.movimientoReducido;

  // Falla sin WebGL 2: quien llama se queda con la versión 2D.
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  renderer.setClearColor(0x000000, 0);
  const escena = new Scene();
  const camara = new PerspectiveCamera((CAMPO * 180) / Math.PI, 1, 10, 6000);
  const entorno = crearEntorno(renderer);
  escena.environment = entorno.texture;
  escena.environmentIntensity = 0.85;
  const sol = new DirectionalLight(0xffffff, 1.6);
  sol.position.set(-0.4, 1, 0.9);
  escena.add(new AmbientLight(0xffffff, 0.6), sol);

  const halo = texturaHalo();
  const texturas: Texture[] = [halo];
  const sombra = (opacidad: number) => new Sprite(new SpriteMaterial({ map: halo, color: 0x000000, opacity: opacidad, transparent: true, depthWrite: false }));
  const resplandor = (color: number, opacidad: number) =>
    new Sprite(new SpriteMaterial({ map: halo, color, opacity: opacidad, transparent: true, depthWrite: false, blending: AdditiveBlending }));

  let ancho = 1;
  let alto = 1;
  const centro = (z: Zona) => new Vector3(z.x + z.ancho / 2 - ancho / 2, alto / 2 - z.y - z.alto / 2, 0);

  // --- La bolilla del momento ---
  const esfera = new SphereGeometry(1, 48, 32);
  const dibujo = texturaBolilla(512);
  const sinNumero = texturaSinNumero(128);
  texturas.push(dibujo.mapa, sinNumero);
  const crearGrande = (map: Texture) => {
    const malla = new Mesh(esfera, new MeshStandardMaterial({ map, roughness: 0.48, metalness: 0 }));
    malla.visible = false;
    escena.add(malla);
    return malla;
  };
  const actual = crearGrande(dibujo.mapa);
  const saliente = crearGrande(sinNumero);
  /** La anterior se va rodando mientras llega la nueva. */
  let rueda = -Infinity;
  let numero: number | null = null;
  const peana = new Group();
  const aroPeana = new Mesh(new TorusGeometry(1, 0.045, 12, 64), new MeshBasicMaterial({ color: CIAN }));
  aroPeana.rotation.x = -Math.PI / 2.35;
  const luzPeana = resplandor(CIAN, 0.5);
  luzPeana.scale.set(3.4, 1.2, 1);
  const sombraPeana = sombra(0.75);
  sombraPeana.scale.set(2, 0.6, 1);
  peana.add(luzPeana, sombraPeana, aroPeana);
  peana.visible = false;
  escena.add(peana);
  let caida = -Infinity;

  // --- El bombo ---
  const bombo = new Group();
  bombo.visible = false;
  escena.add(bombo);
  const pelotas = new Pelotas();
  pelotas.dentro = Array.from({ length: BOLILLAS }, (_, i) => i);
  pelotas.asentar();
  let giraHasta = -Infinity;
  let girando = false;
  let muchas: InstancedMesh | null = null;
  const jaula = new Group();
  const metal = new MeshStandardMaterial({ color: 0xc9c2ff, metalness: 1, roughness: 0.22 });
  const oscuro = new MeshStandardMaterial({ color: 0x2a2168, metalness: 0.75, roughness: 0.35 });
  const armarBombo = () => {
    const atlas = texturaTodas(calidad === 'alta' ? 128 : 64);
    texturas.push(atlas);
    const material = new MeshStandardMaterial({ map: atlas, roughness: 0.22 });
    material.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec2 celda;')
        .replace('#include <uv_vertex>', `#include <uv_vertex>\nvMapUv = (uv + celda) / vec2(${COLUMNAS_ATLAS}.0, ${FILAS_ATLAS}.0);`);
    };
    const geometria = calidad === 'alta' ? new SphereGeometry(RADIO, 20, 14) : new SphereGeometry(RADIO, 14, 10);
    const celdas = Float32Array.from({ length: BOLILLAS * 2 }, (_, k) => {
      const i = k >> 1;
      return k % 2 ? FILAS_ATLAS - 1 - Math.floor(i / COLUMNAS_ATLAS) : i % COLUMNAS_ATLAS;
    });
    geometria.setAttribute('celda', new InstancedBufferAttribute(celdas, 2));
    muchas = new InstancedMesh(geometria, material, BOLILLAS);
    muchas.instanceMatrix.setUsage(DynamicDrawUsage);
    muchas.frustumCulled = false;
    bombo.add(muchas);

    const globo = new SphereGeometry(1, 48, 32);
    const atras = new Mesh(globo, brilloDeBorde(0x6d5cff, 0.7, BackSide));
    atras.renderOrder = -1;
    const delante = new Mesh(globo, brilloDeBorde(0x9fefff, 0.85, FrontSide));
    delante.renderOrder = 2;
    bombo.add(atras, delante);
    // Aros de la jaula, que giran con el bombo.
    const fino = new TorusGeometry(1.012, 0.011, 8, 72);
    for (let i = 0; i < 6; i++) {
      const aro = new Mesh(fino, metal);
      aro.rotation.set(0, Math.PI / 2, 0);
      aro.rotation.order = 'XYZ';
      const giro = new Group();
      giro.rotation.x = (i * Math.PI) / 6;
      aro.rotation.set(0, 0, 0);
      giro.add(aro);
      jaula.add(giro);
    }
    for (const lado of [-1, 1]) {
      const tapa = new Mesh(new CylinderGeometry(0.1, 0.17, 0.1, 32), oscuro);
      tapa.rotation.z = -lado * (Math.PI / 2);
      tapa.position.x = lado * 1.0;
      jaula.add(tapa);
    }
    bombo.add(jaula);
    // Soporte.
    const poste = new CylinderGeometry(0.055, 0.075, 1.5, 20);
    for (const lado of [-1, 1]) {
      const p = new Mesh(poste, oscuro);
      p.position.set(lado * 1.16, -0.7, 0);
      const cojinete = new Mesh(new SphereGeometry(0.12, 20, 16), metal);
      cojinete.position.set(lado * 1.14, 0, 0);
      bombo.add(p, cojinete);
    }
    const base = new Mesh(new CylinderGeometry(1.3, 1.42, 0.2, 64), oscuro);
    base.scale.z = 0.5;
    base.position.y = -1.42;
    const filo = new Mesh(new TorusGeometry(1.33, 0.022, 10, 90), new MeshBasicMaterial({ color: MAGENTA }));
    filo.rotation.x = Math.PI / 2;
    filo.scale.y = 0.5;
    filo.position.y = -1.33;
    const luz = resplandor(MAGENTA, 0.45);
    luz.scale.set(4, 1.1, 1);
    luz.position.y = -1.42;
    bombo.add(luz, base, filo);
    // La boca por donde sale.
    const boca = new Mesh(new CylinderGeometry(0.2, 0.24, 0.22, 28, 1, true), new MeshStandardMaterial({ color: 0xc9c2ff, metalness: 1, roughness: 0.25, side: 2 }));
    boca.position.set(0, -1.05, 0.1);
    const labio = new Mesh(new TorusGeometry(0.24, 0.025, 10, 40), new MeshBasicMaterial({ color: AMBAR }));
    labio.rotation.x = Math.PI / 2;
    labio.position.set(0, -1.16, 0.1);
    bombo.add(boca, labio);
  };
  let mezcla = -Infinity;
  let porSalir: number | null = null;

  // --- Fichas ---
  const perfil = [
    [0, -0.09], [0.86, -0.09], [0.97, -0.05], [1, 0.02], [0.96, 0.09], [0.86, 0.12], [0.8, 0.12], [0.74, 0.075], [0, 0.075],
  ].map(([x, y]) => new Vector2(x!, y!));
  const fichas = new InstancedMesh(new LatheGeometry(perfil, 40), new MeshStandardMaterial({ roughness: 0.25, metalness: 0.05, transparent: true, opacity: 0.94 }), 25);
  fichas.instanceMatrix.setUsage(DynamicDrawUsage);
  fichas.frustumCulled = false;
  fichas.visible = false;
  const sombras = Array.from({ length: 25 }, () => {
    const s = sombra(0);
    s.visible = false;
    escena.add(s);
    return s;
  });
  escena.add(fichas);
  type Fase = 'nada' | 'aire' | 'puesta' | 'fuera';
  const deCasilla = Array.from({ length: 25 }, () => ({ fase: 'nada' as Fase, cambio: -Infinity, z: 0 }));

  // --- Objetivo ---
  const forma = new Shape();
  const [m, r] = [0.44, 0.12];
  forma.moveTo(-m + r, -m).lineTo(m - r, -m).quadraticCurveTo(m, -m, m, -m + r).lineTo(m, m - r).quadraticCurveTo(m, m, m - r, m)
    .lineTo(-m + r, m).quadraticCurveTo(-m, m, -m, m - r).lineTo(-m, -m + r).quadraticCurveTo(-m, -m, -m + r, -m);
  const losa = new ExtrudeGeometry(forma, { depth: 0.16, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.05, bevelSegments: 2, curveSegments: 4 });
  losa.translate(0, 0, -0.1);
  const tablero = new Group();
  const losas = new InstancedMesh(losa, new MeshStandardMaterial({ roughness: 0.28, metalness: 0.2 }), 25);
  losas.frustumCulled = false;
  const luzObjetivo = resplandor(LIMA, 0);
  luzObjetivo.scale.set(9, 9, 1);
  luzObjetivo.position.z = -1;
  tablero.add(luzObjetivo, losas);
  tablero.visible = false;
  tablero.rotation.set(-0.22, 0.3, 0);
  escena.add(tablero);
  let llenado = -Infinity;
  let orden: number[] = [];

  let zonas: Zonas = {};
  let estado: EstadoEscena = { objetivo: 0, bolilla: null, marcas: 0, pendientes: 0, fuera: [] };
  let primera = true;
  let liberada = false;
  let visible = false;

  const auxiliar = new Object3D();
  const matriz = new Matrix4();
  const cuaternion = new Quaternion();
  const posicion = new Vector3();
  const uno = new Vector3(1, 1, 1);
  const cero = new Vector3(0, 0, 0);
  const color = new Color();
  const lima = new Color(LIMA);

  function pintarBombo(t: number, dt: number): boolean {
    if (!zonas.bombo || !muchas) return false;
    const p = avance(t, mezcla, DURA.mezcla);
    const mezclando = p < 1;
    const marcha = calidad === 'alta' ? 0.7 * Math.min(1, Math.max(0, (giraHasta - t) / FRENA_MS)) : 0;
    const omega = reducido ? 0 : marcha + (mezclando ? 7 * Math.sin(Math.PI * p) : 0);
    const soplo = mezclando && !reducido ? 34 * Math.sin(Math.PI * p) ** 0.6 : 0;
    if (porSalir !== null && (p >= 1 || reducido)) {
      pelotas.dentro = pelotas.dentro.filter((i) => i !== porSalir);
      porSalir = null;
      if (reducido) pelotas.asentar();
    }
    girando = !reducido && (mezclando || marcha > 0);
    const sigue = girando || (!reducido && !pelotas.quietas() && t < Math.max(giraHasta, mezcla + DURA.mezcla) + ASIENTA_MS);
    if (sigue && dt > 0) {
      pelotas.avanzar(dt, omega, soplo);
      jaula.rotation.x += omega * dt;
    }
    const dentro = new Set(pelotas.dentro);
    for (let i = 0; i < BOLILLAS; i++) {
      if (dentro.has(i)) {
        posicion.fromArray(pelotas.pos, i * 3);
        cuaternion.fromArray(pelotas.giro, i * 4);
        matriz.compose(posicion, cuaternion, uno);
      } else matriz.compose(cero, cuaternion.identity(), cero);
      muchas.setMatrixAt(i, matriz);
    }
    muchas.instanceMatrix.needsUpdate = true;
    return sigue;
  }

  function pintarBolilla(t: number): boolean {
    const zona = zonas.bolilla;
    const hay = !!zona && !!estado.bolilla;
    peana.visible = !!zona;
    if (!zona) {
      actual.visible = saliente.visible = false;
      return false;
    }
    const radio = Math.min(zona.ancho, zona.alto) * 0.4;
    const sitio = centro(zona);
    sitio.y += radio * 0.12;
    peana.position.set(sitio.x, sitio.y - radio * 1.02, -radio * 0.2);
    peana.scale.setScalar(radio * 0.92);
    const dura = zonas.bombo ? DURA.sale : DURA.cae;
    const p = reducido ? 1 : avance(t, caida, dura);
    actual.visible = hay && p > 0;
    if (hay) {
      actual.scale.setScalar(radio);
      if (zonas.bombo) {
        // Sale por la boca del bombo y viene hacia quien mira.
        const k = suave(p);
        const boca = bombo.position.clone().add(new Vector3(0, -1.2, 0.3).multiplyScalar(bombo.scale.x));
        const z = bombo.scale.x * 0.95 * Math.min(1, k * 2.2) + radio * 0.7 * Math.sin(Math.PI * k);
        // Acercada, la perspectiva la agrandaría y la correría: se compensa.
        const cerca = 1 - z / camara.position.z;
        actual.position.lerpVectors(boca, sitio, k).multiplyScalar(cerca).setZ(z);
        actual.scale.setScalar(radio * cerca * (0.3 + 0.7 * k + 0.12 * Math.sin(Math.PI * k)));
        actual.rotation.set(0, (1 - k) * 7, (1 - k) * 2);
      } else {
        const altura = rebote(p) * (alto / 2 - sitio.y + radio * 2.2);
        actual.position.set(sitio.x, sitio.y + altura, 0);
        const giro = (1 - suave(p)) * 6.5;
        actual.rotation.set(-giro, giro * 0.4, 0);
      }
    }
    const q = reducido ? 1 : avance(t, rueda, DURA.rueda);
    saliente.visible = q < 1;
    if (saliente.visible) {
      const z = zonas.bombo ? bombo.scale.x * 0.95 : -radio * 1.4 * q;
      const cerca = 1 - z / camara.position.z;
      const lado = zonas.bombo ? zona.ancho * 0.5 : ancho * 0.5 + radio * 2;
      saliente.scale.setScalar(radio * cerca * (1 - (zonas.bombo ? 1 : 0.4) * q));
      saliente.position.set(sitio.x + q * q * lado, sitio.y - q * radio * 0.3, 0).multiplyScalar(cerca).setZ(z);
      saliente.rotation.set(0, 0, -q * 6);
    }
    return p < 1 || q < 1;
  }

  function pintarFichas(t: number): boolean {
    const { casillas } = zonas;
    fichas.visible = !!casillas;
    let sigue = false;
    for (let i = 0; i < 25; i++) {
      const f = deCasilla[i]!;
      const zona = casillas?.[i];
      const s = sombras[i]!;
      s.visible = !!zona && f.fase !== 'nada';
      if (!zona || f.fase === 'nada') {
        matriz.makeScale(0, 0, 0);
        fichas.setMatrixAt(i, matriz);
        continue;
      }
      const radio = Math.min(zona.ancho, zona.alto) * 0.43;
      const c = centro(zona);
      let z = 0;
      let ladeo = 0;
      let escala = 1;
      if (f.fase === 'aire') {
        const p = reducido ? 1 : avance(t, f.cambio, 200);
        z = radio * (1.5 + 5 * (1 - suave(p))) + (reducido ? 0 : Math.sin(t / 140) * radio * 0.12);
        ladeo = 0.38;
        sigue ||= !reducido;
        f.z = z;
      } else if (f.fase === 'puesta') {
        const p = reducido ? 1 : avance(t, f.cambio, DURA.posa);
        z = f.z * rebote(p);
        ladeo = 0.38 * (1 - p) * Math.cos(p * 14);
        sigue ||= p < 1;
      } else {
        const p = reducido ? 1 : avance(t, f.cambio, DURA.quita);
        z = f.z + radio * 7 * p;
        ladeo = p * 5;
        escala = 1 - p;
        if (p < 1) sigue = true;
        else f.fase = 'nada';
      }
      const sube = z + radio * 0.12;
      const cerca = 1 - sube / camara.position.z;
      auxiliar.position.set(c.x * cerca, c.y * cerca, sube);
      auxiliar.rotation.set(Math.PI / 2 + ladeo, 0, ladeo * 0.5);
      auxiliar.scale.setScalar(radio * escala);
      auxiliar.updateMatrix();
      fichas.setMatrixAt(i, auxiliar.matrix);
      s.position.set(c.x + z * 0.12, c.y - radio * 0.16 - z * 0.22, 0);
      s.scale.setScalar(radio * (2.5 + z / radio / 3));
      s.material.opacity = 0.85 * escala * Math.max(0.15, 1 - z / radio / 8);
    }
    fichas.instanceMatrix.needsUpdate = true;
    return sigue;
  }

  function pintarObjetivo(t: number): boolean {
    const zona = zonas.objetivo;
    tablero.visible = !!zona;
    if (!zona) return false;
    tablero.position.copy(centro(zona));
    tablero.scale.setScalar(Math.min(zona.ancho, zona.alto) / 5.7);
    let sigue = false;
    let encendidas = 0;
    const sube = orden.length * DURA.entre + DURA.casilla;
    const repite = !!estado.repite && !reducido && orden.length > 0;
    // Se llena, espera y se vacía con la misma ola: sin cortes bruscos.
    const u = repite ? (t - llenado) % (sube * 2 + LLENO_MS) : t - llenado;
    for (let i = 0; i < 25; i++) {
      const paso = orden.indexOf(i);
      let p = paso < 0 ? 0 : reducido ? 1 : avance(u, paso * DURA.entre, DURA.casilla);
      if (paso >= 0 && repite) p -= avance(u, sube + LLENO_MS + paso * DURA.entre, DURA.casilla);
      if (paso >= 0 && (repite || (!reducido && u < paso * DURA.entre + DURA.casilla))) sigue = true;
      encendidas += p;
      const salto = Math.sin(Math.PI * p);
      auxiliar.position.set((i % 5) - 2, 2 - Math.floor(i / 5), salto * 0.9 + p * 0.12);
      auxiliar.rotation.set(-Math.PI * suave(p), 0, 0);
      auxiliar.scale.setScalar(1 + salto * 0.12);
      auxiliar.updateMatrix();
      losas.setMatrixAt(i, auxiliar.matrix);
      color.setHex(0x2b2560);
      if (i === CENTRO) color.setHex(AMBAR);
      else color.lerp(lima, p);
      losas.setColorAt(i, color);
    }
    luzObjetivo.material.opacity = orden.length ? 0.28 * (encendidas / orden.length) : 0;
    losas.instanceMatrix.needsUpdate = true;
    losas.instanceColor!.needsUpdate = true;
    return sigue;
  }

  function pintar(t: number, dt: number): boolean {
    const partes = [pintarBombo(t, dt), pintarBolilla(t), pintarFichas(t), pintarObjetivo(t)];
    renderer.render(escena, camara);
    return partes.includes(true);
  }

  const bucle = crearBucle(
    pintar,
    (media) => {
      if (calidad === 'alta') {
        calidad = 'baja';
        redimensionar();
      } else if (media > INSERVIBLE_MS) opciones.rendirse?.();
    },
    ahora,
  );

  function redimensionar(): void {
    if (liberada) return;
    ancho = canvas.clientWidth;
    alto = canvas.clientHeight;
    visible = ancho > 0 && alto > 0;
    if (!visible) return bucle.parar();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, calidad === 'alta' ? 2 : 1.25));
    renderer.setSize(ancho, alto, false);
    camara.aspect = ancho / alto;
    camara.position.set(0, 0, alto / 2 / Math.tan(CAMPO / 2));
    camara.near = camara.position.z / 20;
    camara.far = camara.position.z * 3;
    camara.updateProjectionMatrix();
    situar();
  }

  /** Compila sin trabar la página; hasta entonces se ve la versión 2D. */
  async function preparar(): Promise<void> {
    if (conBombo) armarBombo();
    const ocultos: Object3D[] = [];
    escena.traverse((o) => {
      if (!o.visible) ocultos.push(o);
      o.visible = true;
    });
    const lista = renderer.compileAsync(escena, camara);
    for (const o of ocultos) o.visible = false;
    await lista;
  }

  function situar(): void {
    bombo.visible = !!zonas.bombo;
    if (zonas.bombo) {
      if (!muchas) armarBombo();
      if (giraHasta === -Infinity) giraHasta = ahora() + DESCANSA_MS;
      const lado = Math.min(zonas.bombo.ancho / 2.9, zonas.bombo.alto / 2.75);
      bombo.position.copy(centro(zonas.bombo));
      bombo.position.y += lado * 0.26;
      bombo.scale.setScalar(lado);
      bombo.rotation.set(0.12, -0.18, 0);
    }
    if (visible) pintar(ahora(), 0);
    bucle.pedir();
  }

  let puestas = '';
  function colocar(nuevas: Zonas): void {
    // Se mide después de cada render: sin cambios no se dibuja.
    const texto = JSON.stringify(nuevas);
    if (liberada || texto === puestas) return;
    puestas = texto;
    zonas = nuevas;
    situar();
  }

  function actualizar(nuevo: EstadoEscena): void {
    const t = ahora();
    const previo = estado;
    estado = nuevo;
    if (primera || nuevo.objetivo !== previo.objetivo) {
      orden = Array.from({ length: 25 }, (_, i) => i).filter((i) => tiene(nuevo.objetivo, i));
      llenado = t;
    }
    if (primera || nuevo.bolilla?.clave !== previo.bolilla?.clave) {
      const n = nuevo.bolilla?.numero ?? null;
      rueda = !primera && numero !== null ? t : -Infinity;
      numero = n;
      dibujo.poner(n);
      // Al entrar o reconectar, la bolilla ya está en su sitio.
      caida = primera || n === null ? -Infinity : zonas.bombo ? t + DURA.mezcla : t;
      const tono = n === null ? CIAN : COLORES[columnaDe(n)]!;
      aroPeana.material.color.setHex(tono);
      luzPeana.material.color.setHex(tono);
      porSalir = null;
      if (n !== null && !primera) {
        llenado = t;
        if (zonas.bombo) {
          mezcla = t;
          porSalir = n - 1;
          giraHasta = t + DURA.mezcla + DESCANSA_MS;
        }
      }
    }
    const fuera = new Set(nuevo.fuera.map((n) => n - 1));
    if (porSalir !== null) fuera.delete(porSalir);
    const dentro = Array.from({ length: BOLILLAS }, (_, i) => i).filter((i) => !fuera.has(i));
    if (dentro.length !== pelotas.dentro.length) {
      pelotas.dentro = dentro;
      // Sin movimiento o recién montada, todo aparece ya en su sitio.
      if (reducido || primera) pelotas.asentar();
    }
    for (let i = 0; i < 25; i++) {
      const f = deCasilla[i]!;
      const fase: Fase = i === CENTRO || tiene(nuevo.marcas, i) ? 'puesta' : tiene(nuevo.pendientes, i) ? 'aire' : 'nada';
      const vieja = f.fase === 'fuera' ? 'nada' : f.fase;
      if (fase === vieja) continue;
      if (fase === 'puesta' && f.fase !== 'aire') f.z = 400;
      f.fase = fase === 'nada' ? 'fuera' : fase;
      f.cambio = primera ? -Infinity : t;
    }
    for (let i = 0; i < 25; i++) fichas.setColorAt(i, color.setHex(i === CENTRO ? AMBAR : MAGENTA));
    fichas.instanceColor!.needsUpdate = true;
    primera = false;
    if (visible) bucle.pedir();
  }

  /** Lo que quedó en la tarjeta al soltarlo todo: el renderer lo olvida al cerrarse. */
  let restos: { geometrias: number; texturas: number } | null = null;
  const enMemoria = () => ({ geometrias: renderer.info.memory.geometries, texturas: renderer.info.memory.textures });
  const enPantalla = (p: Vector3): [number, number] => [((p.x + 1) / 2) * ancho, ((1 - p.y) / 2) * alto];

  await preparar();

  return {
    redimensionar,
    colocar,
    actualizar,
    reducirMovimiento(si) {
      reducido = si;
      bucle.pedir();
    },
    pausar: bucle.pausar,
    dibujar: () => void (liberada || pintar(ahora(), 0)),
    medidas: () => ({
      cuadros: bucle.cuadros,
      calidad,
      movimientoReducido: reducido,
      girando,
      enBombo: pelotas.dentro.length,
      bolilla: numero,
      fichas: deCasilla.map((f, i) => {
        if (!zonas.casillas || f.fase === 'nada' || f.fase === 'fuera') return null;
        fichas.getMatrixAt(i, matriz);
        camara.updateMatrixWorld();
        return enPantalla(posicion.setFromMatrixPosition(matriz).project(camara));
      }),
      ...(restos ?? enMemoria()),
      llamadas: renderer.info.render.calls,
      triangulos: renderer.info.render.triangles,
    }),
    liberar() {
      if (liberada) return;
      liberada = true;
      bucle.pausar(true);
      const cosas = new Set<BufferGeometry | Material>();
      escena.traverse((objeto) => {
        const { geometry, material } = objeto as Mesh;
        if (geometry) cosas.add(geometry);
        if (material) cosas.add(material as Material);
        if (objeto instanceof InstancedMesh) objeto.dispose();
      });
      // Three comparte una tabla de luz entre renderers y cada uno queda escuchándola: sin soltarla,
      // cada escena cerrada seguiría en memoria.
      for (const cosa of cosas) {
        const { uniforms } = renderer.properties.get(cosa) as { uniforms?: { dfgLUT?: { value: Texture | null } } };
        uniforms?.dfgLUT?.value?.dispose();
      }
      for (const cosa of cosas) cosa.dispose();
      for (const textura of texturas) textura.dispose();
      entorno.dispose();
      restos = enMemoria();
      renderer.dispose();
      // El navegador limita los contextos vivos: se suelta en el acto.
      renderer.forceContextLoss();
    },
  };
}
