// El disco en 3D. Solo decorativo: letras, tiempo y controles van en HTML.
// Se carga con `import()`: es lo único que trae Three.js.
import {
  AdditiveBlending,
  AmbientLight,
  CatmullRomCurve3,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DirectionalLight,
  ExtrudeGeometry,
  Group,
  HalfFloatType,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  PointLight,
  RingGeometry,
  Scene,
  Shape,
  SphereGeometry,
  Sprite,
  TubeGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
  WebGLRenderTarget,
  type CanvasTexture,
  type Material,
  type Object3D,
  type Texture,
} from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { LETRAS, type Letra, type Suceso } from '../motor';
import { Chispas } from './chispas';
import { avance, DURACION, ENTRE_DESTELLOS_MS, latido, pulso, suave } from './curvas';
import { materialHalo, texturaCorona, texturaHalo, texturaLetra } from './recursos';
import { repartir } from './reparto';
import type { Escena, EstadoEscena, OpcionesEscena } from './tipos';

const CIAN = 0x22e6ff;
const MAGENTA = 0xff3bd4;
const LIMA = 0xb6ff3b;
const AMBAR = 0xffc93b;
const ROJO = 0xff2e55;

/** Semiejes del disco, de las fichas y del anillo de jugadores. */
const DISCO = { a: 4.15, b: 3.7 };
const FICHAS = { a: 3.45, b: 3.05 };
const ANILLO = { a: 2.45, b: 2.1 };
/** Ángulo de la cámara sobre el horizonte. */
const ELEVACION = (47 * Math.PI) / 180;
/** Cuadros más lentos que esto durante `VENTANA_MS` bajan la calidad, sin vuelta. */
const LENTO_MS = 22;
const VENTANA_MS = 2_000;

interface Ficha {
  grupo: Group;
  borde: MeshBasicMaterial;
  cuerpo: MeshStandardMaterial;
  cara: MeshBasicMaterial;
  halo: Sprite;
  encendida: CanvasTexture;
  apagada: CanvasTexture;
  /** 0 libre, 1 usada. */
  nivel: number;
  desde: number;
  meta: number;
  cambio: number;
  dura: number;
  destello: number;
}

/** Tubo que sigue un arco de elipse sobre el plano del disco. */
function arco(a: number, b: number, grosor: number, desde = 0, hasta = 2 * Math.PI, cerrado = true): TubeGeometry {
  const pasos = Math.max(8, Math.round(((hasta - desde) / (2 * Math.PI)) * 96));
  const puntos = Array.from({ length: cerrado ? pasos : pasos + 1 }, (_, i) => {
    const angulo = desde + ((hasta - desde) * i) / pasos - Math.PI / 2;
    return new Vector3(a * Math.cos(angulo), 0, b * Math.sin(angulo));
  });
  return new TubeGeometry(new CatmullRomCurve3(puntos, cerrado), pasos, grosor, 8, cerrado);
}

const neon = (color: number) => new MeshBasicMaterial({ color });

export function crearEscena(canvas: HTMLCanvasElement, opciones: OpcionesEscena): Escena {
  const ahora = opciones.ahora ?? (() => performance.now());
  let calidad = opciones.calidad;
  let reducido = opciones.movimientoReducido;

  // Falla sin WebGL 2: quien llama se queda con el disco 2D.
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' });
  // Fondo negro que la página mezcla en modo "screen": se ve transparente y admite el bloom.
  renderer.setClearColor(0x000000, 1);

  const escena = new Scene();
  const camara = new PerspectiveCamera(30, 1, 0.1, 100);
  const mundo = new Group();
  escena.add(mundo);

  const halo = texturaHalo();
  const corona = texturaCorona();
  const texturas: Texture[] = [halo, corona];

  // --- Luces ---
  escena.add(new AmbientLight(0x6a5cff, 0.5));
  const sol = new DirectionalLight(0xffffff, 0.8);
  sol.position.set(2, 8, 4);
  const luzCian = new PointLight(CIAN, 14, 20);
  luzCian.position.set(-5, 2.5, 1);
  const luzMagenta = new PointLight(MAGENTA, 18, 20);
  luzMagenta.position.set(5, 2, -1);
  escena.add(sol, luzCian, luzMagenta);

  // --- Disco ---
  const pieza = (geometria: CylinderGeometry, material: Material, y: number, a: number, b: number) => {
    const malla = new Mesh(geometria, material);
    malla.scale.set(a, 1, b);
    malla.position.y = y;
    mundo.add(malla);
    return malla;
  };
  const metal = new MeshStandardMaterial({ color: 0x241c5c, metalness: 0.65, roughness: 0.32 });
  pieza(new CylinderGeometry(1, 0.93, 0.72, 72), metal, -0.45, DISCO.a, DISCO.b);
  pieza(
    new CylinderGeometry(1, 1, 0.04, 72),
    new MeshStandardMaterial({ color: 0x151040, metalness: 0.5, roughness: 0.45 }),
    -0.07,
    DISCO.a * 0.94,
    DISCO.b * 0.94,
  );
  pieza(new CylinderGeometry(0.8, 0.5, 0.45, 48), metal, -1, DISCO.a, DISCO.b);

  const aro = (a: number, b: number, grosor: number, color: number, y: number) => {
    const malla = new Mesh(arco(a, b, grosor), neon(color));
    malla.position.y = y;
    mundo.add(malla);
    return malla.material as MeshBasicMaterial;
  };
  const bordeSuperior = aro(DISCO.a, DISCO.b, 0.055, CIAN, -0.07);
  aro(DISCO.a * 0.945, DISCO.b * 0.945, 0.065, MAGENTA, -0.8);

  // Sin bloom, un tubo más ancho y tenue hace de resplandor en los bordes.
  const fundas = new Group();
  const funda = (a: number, b: number, color: number, y: number) => {
    const material = new MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
      blending: AdditiveBlending,
    });
    const malla = new Mesh(arco(a, b, 0.17), material);
    malla.position.y = y;
    fundas.add(malla);
    return material;
  };
  const fundaSuperior = funda(DISCO.a, DISCO.b, CIAN, -0.07);
  funda(DISCO.a * 0.945, DISCO.b * 0.945, MAGENTA, -0.8);
  fundas.visible = calidad === 'baja';
  mundo.add(fundas);
  aro(DISCO.a * 0.62, DISCO.b * 0.62, 0.04, MAGENTA, -1.22);
  aro(DISCO.a * 0.94, DISCO.b * 0.94, 0.018, 0x5b4bd6, -0.04);

  const resplandor = new Sprite(materialHalo(halo, MAGENTA, 0.05));
  resplandor.scale.set(8.5, 2.6, 1);
  resplandor.position.y = -1.75;
  mundo.add(resplandor);

  // Luces pequeñas que giran despacio por dentro del disco.
  const perlas = new Group();
  const perla = new SphereGeometry(0.05, 8, 8);
  const materialPerla = neon(0x8f7bff);
  const sitiosPerlas = repartir(28, ANILLO.a * 0.78, ANILLO.b * 0.78);
  for (const { x, y } of sitiosPerlas) {
    const punto = new Mesh(perla, materialPerla);
    punto.position.set(x, 0, y);
    perlas.add(punto);
  }
  mundo.add(perlas);

  // --- Rayo central ---
  const forma = new Shape(
    [
      [36, 3],
      [11, 36],
      [29, 36],
      [25, 61],
      [53, 25],
      [34, 25],
    ].map(([x, y]) => new Vector2((x! - 32) / 30, (32 - y!) / 30)),
  );
  const rayo = new Mesh(
    new ExtrudeGeometry(forma, { depth: 0.22, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.05, bevelSegments: 2 }),
    new MeshStandardMaterial({ color: AMBAR, emissive: AMBAR, emissiveIntensity: 0.55, metalness: 0.4, roughness: 0.3 }),
  );
  rayo.rotation.x = -Math.PI / 2.6;
  rayo.position.y = 0.55;
  const haloRayo = new Sprite(materialHalo(halo, AMBAR, 0.08));
  haloRayo.scale.set(3.6, 3, 1);
  // Sin prueba de profundidad: el plato le cortaba la mitad con un borde recto.
  haloRayo.material.depthTest = false;
  haloRayo.position.y = 0.4;
  mundo.add(rayo, haloRayo);

  // --- Fichas ---
  const cilindro = new CylinderGeometry(0.4, 0.43, 0.24, 32);
  const tapa = new CircleGeometry(0.36, 32);
  const canto = arco(0.385, 0.385, 0.032);
  const sitios = repartir(LETRAS.length, FICHAS.a, FICHAS.b);
  const fichas = new Map<Letra, Ficha>(
    LETRAS.map((letra, i) => {
      const grupo = new Group();
      grupo.position.set(sitios[i]!.x, 0, sitios[i]!.y);
      const cuerpo = new MeshStandardMaterial({ color: 0x3a2f96, emissive: 0x1b1466, metalness: 0.55, roughness: 0.3 });
      const base = new Mesh(cilindro, cuerpo);
      base.position.y = 0.1;
      const encendida = texturaLetra(letra, '#1d1760', '#ffffff');
      const apagada = texturaLetra(letra, '#0c0a1c', '#575278');
      texturas.push(encendida, apagada);
      const cara = new MeshBasicMaterial({ map: encendida });
      const tope = new Mesh(tapa, cara);
      tope.rotation.x = -Math.PI / 2;
      tope.position.y = 0.225;
      const borde = neon(CIAN);
      const orla = new Mesh(canto, borde);
      orla.position.y = 0.23;
      const luz = new Sprite(materialHalo(corona, CIAN, 0.12));
      luz.position.y = 0.2;
      // Delante de todo: el plato le cortaba la mitad de abajo.
      luz.material.depthTest = false;
      grupo.add(base, tope, orla, luz);
      mundo.add(grupo);
      return [
        letra,
        { grupo, borde, cuerpo, cara, halo: luz, encendida, apagada, nivel: 0, desde: 0, meta: 0, cambio: 0, dura: 1, destello: -Infinity },
      ];
    }),
  );

  // --- Anillo: un tramo por jugador de la ronda ---
  let tramos: { id: string; malla: Mesh<TubeGeometry, MeshBasicMaterial>; vivo: boolean; cambio: number }[] = [];
  let orden = '';
  const armarAnillo = (ids: readonly string[]) => {
    for (const { malla } of tramos) {
      mundo.remove(malla);
      malla.geometry.dispose();
      malla.material.dispose();
    }
    const paso = (2 * Math.PI) / ids.length;
    tramos = ids.map((id, i) => {
      const malla = new Mesh(arco(ANILLO.a, ANILLO.b, 0.075, i * paso + 0.06, (i + 1) * paso - 0.06, false), neon(LIMA));
      malla.position.y = 0.02;
      mundo.add(malla);
      return { id, malla, vivo: true, cambio: -Infinity };
    });
  };

  // --- Barrido de la victoria ---
  const barrido = new Mesh(
    new RingGeometry(0.2, 1, 24, 1, 0, 0.75),
    new MeshBasicMaterial({ color: LIMA, transparent: true, opacity: 0, depthWrite: false, blending: AdditiveBlending }),
  );
  barrido.rotation.x = -Math.PI / 2;
  barrido.scale.set(DISCO.a, DISCO.b, 1);
  barrido.position.y = 0.42;
  barrido.visible = false;
  mundo.add(barrido);

  const chispas = new Chispas(halo);
  mundo.add(chispas.puntos);

  // --- Bloom, solo en calidad alta ---
  let compositor: EffectComposer | null = null;
  let pases: { dispose(): void }[] = [];
  if (calidad === 'alta') {
    compositor = new EffectComposer(renderer, new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: 2 }));
    // Fuerza, radio y umbral: brillan los neones sin lavar las letras.
    // Con radio 0 los factores de abajo se aplican tal cual.
    const bloom = new UnrealBloomPass(new Vector2(1, 1), 0.5, 0, 0.3);
    // Solo los dos niveles estrechos: los anchos teñían todo el canvas y se veía su rectángulo.
    bloom.compositeMaterial.uniforms.bloomFactors!.value = [1, 0.45, 0, 0, 0];
    const salida = new OutputPass();
    const base = new RenderPass(escena, camara);
    for (const pase of [base, bloom, salida]) compositor.addPass(pase);
    pases = [base, bloom, salida];
  }
  const quitarBloom = () => {
    for (const pase of pases.splice(0)) pase.dispose();
    compositor?.dispose();
    compositor = null;
  };

  // --- Estado y bucle ---
  let primera = true;
  let apurado = false;
  let apuradoDesde = 0;
  let victoria = -Infinity;
  let encendidas = 0;
  let pausada = false;
  let visible = false;
  let liberada = false;
  let pendiente = 0;
  let cuadros = 0;
  let anterior = 0;
  let lentos = { suma: 0, n: 0, desde: 0 };

  const animando = (t: number) =>
    [...fichas.values()].some((f) => f.nivel !== f.meta || t - f.destello < DURACION.apagar) ||
    tramos.some((s) => t - s.cambio < DURACION.eliminar) ||
    t - victoria < DURACION.ganar ||
    encendidas > 0 ||
    (apurado && !reducido);
  const continuo = () => calidad === 'alta' && !reducido;

  function pintar(): void {
    const t = ahora();
    const dt = Math.min(0.05, Math.max(0, (t - anterior) / 1000));
    anterior = t;

    for (const f of fichas.values()) {
      const p = suave(avance(t, f.cambio, f.dura));
      f.nivel = p === 1 ? f.meta : f.desde + (f.meta - f.desde) * p;
      const usada = f.nivel;
      const brillo = reducido ? 0 : pulso(avance(t, f.destello, DURACION.apagar));
      // Con movimiento reducido no hay desplazamiento: solo cambia la luz.
      f.grupo.position.y = -0.2 * (reducido ? f.meta : usada);
      f.borde.color.setHex(CIAN).lerp(COLOR_APAGADO, usada).lerp(BLANCO, brillo);
      f.cuerpo.color.setHex(0x3a2f96).lerp(COLOR_CUERPO, usada);
      f.cuerpo.emissive.setHex(0x1b1466).multiplyScalar(1 - usada);
      f.cara.map = usada > 0.5 ? f.apagada : f.encendida;
      f.cara.color.setScalar(1 - 0.6 * pulso(usada));
      // Sin bloom, las coronas hacen el neón.
      f.halo.material.opacity = (calidad === 'alta' ? 0.1 : 0.45) * (1 - usada) + 0.6 * brillo;
      f.halo.scale.set(1.38 + brillo * 0.9, 1.1 + brillo * 0.7, 1);
    }

    for (const tramo of tramos) {
      const dura = reducido ? DURACION.fundido : DURACION.eliminar;
      const p = avance(t, tramo.cambio, dura);
      tramo.malla.material.color.setHex(tramo.vivo ? LIMA : 0x2c2850);
      if (!tramo.vivo && p < 1) tramo.malla.material.color.setHex(ROJO).lerp(COLOR_TRAMO, suave(p));
    }

    // Últimos segundos: el borde pasa a rojo y late una vez por segundo.
    const alarma = !apurado ? 0 : reducido ? 1 : latido(t - apuradoDesde);
    // Rojo pleno, sin mezclar con el cian: a medio camino se veía blanco.
    if (apurado) bordeSuperior.color.setHex(ROJO).multiplyScalar(0.45 + 0.55 * alarma);
    else bordeSuperior.color.setHex(CIAN);
    luzCian.color.copy(bordeSuperior.color);
    fundaSuperior.color.copy(bordeSuperior.color);
    resplandor.material.color.setHex(apurado ? ROJO : MAGENTA);
    resplandor.material.opacity = 0.05 + 0.12 * alarma;

    const p = avance(t, victoria, DURACION.ganar);
    barrido.visible = !reducido && p < 1;
    barrido.rotation.z = -p * 2 * Math.PI;
    barrido.material.opacity = 0.55 * pulso(p);
    const fiesta = p < 1 ? (reducido ? 0 : pulso(p)) : 0;
    rayo.scale.setScalar(1 + 0.45 * fiesta);
    haloRayo.material.opacity = 0.08 + 0.2 * fiesta;
    (rayo.material as MeshStandardMaterial).color.setHex(p < 1 ? LIMA : AMBAR);
    (rayo.material as MeshStandardMaterial).emissive.setHex(p < 1 ? LIMA : AMBAR);

    encendidas = reducido ? 0 : chispas.mover(t, dt);

    // Movimiento de reposo, solo con la calidad alta.
    const reposo = continuo() ? t : 0;
    perlas.children.forEach((punto, i) => {
      const k = i + reposo / 900;
      const de = sitiosPerlas[Math.floor(k) % sitiosPerlas.length]!;
      const a = sitiosPerlas[(Math.floor(k) + 1) % sitiosPerlas.length]!;
      punto.position.set(de.x + (a.x - de.x) * (k % 1), 0, de.y + (a.y - de.y) * (k % 1));
    });
    rayo.position.y = 0.55 + Math.sin(reposo / 700) * 0.09;
    rayo.rotation.z = Math.sin(reposo / 1_900) * 0.12;

    if (compositor) compositor.render();
    else renderer.render(escena, camara);
    cuadros++;
  }

  function cuadro(marca: number): void {
    pendiente = 0;
    const desde = lentos.desde;
    pintar();
    // Solo mide cuadros seguidos; un hueco largo es una pausa, no lentitud.
    // Los primeros cuadros cargan texturas y shaders: no cuentan.
    if (continuo() && cuadros > 30 && desde && marca - desde < 500) {
      lentos.suma += marca - desde;
      lentos.n++;
      if (lentos.suma >= VENTANA_MS) {
        if (lentos.suma / lentos.n > LENTO_MS) bajar();
        lentos.suma = lentos.n = 0;
      }
    }
    lentos.desde = marca;
    if (continuo() || animando(ahora())) pedir();
    else lentos.desde = 0;
  }

  function pedir(): void {
    if (pendiente || pausada || !visible || liberada) return;
    pendiente = requestAnimationFrame(cuadro);
  }

  function parar(): void {
    cancelAnimationFrame(pendiente);
    pendiente = 0;
    lentos = { suma: 0, n: 0, desde: 0 };
  }

  /** Aleja la cámara lo justo para que el disco entero quepa. */
  function encuadrar(): void {
    const contorno = repartir(24, DISCO.a, DISCO.b).flatMap(({ x, y }) => [
      new Vector3(x * 1.02, 0.55, y * 1.02),
      new Vector3(x * 0.95, -0.9, y * 0.95),
    ]);
    contorno.push(new Vector3(0, -1.35, DISCO.b * 0.62));
    const punto = new Vector3();
    let [cerca, lejos] = [6, 80];
    let desvio = 0;
    for (let i = 0; i < 18; i++) {
      const distancia = (cerca + lejos) / 2;
      camara.clearViewOffset();
      camara.position.set(0, Math.sin(ELEVACION) * distancia, Math.cos(ELEVACION) * distancia);
      camara.lookAt(0, 0, 0);
      camara.updateMatrixWorld();
      const puntos = contorno.map((p) => punto.copy(p).project(camara).clone());
      const ys = puntos.map((p) => p.y);
      desvio = (Math.max(...ys) + Math.min(...ys)) / 2;
      const cabe =
        // El margen deja que el resplandor se apague antes del borde del canvas.
      puntos.every((p) => Math.abs(p.x) <= 0.9) && Math.max(...ys) - Math.min(...ys) <= 1.8;
      if (cabe) lejos = distancia;
      else cerca = distancia;
    }
    camara.position.set(0, Math.sin(ELEVACION) * lejos, Math.cos(ELEVACION) * lejos);
    camara.lookAt(0, 0, 0);
    // Centra en vertical lo que se ve.
    const { x: ancho, y: alto } = renderer.getSize(new Vector2());
    camara.setViewOffset(ancho, alto, 0, (-desvio * alto) / 2, ancho, alto);
  }

  function redimensionar(): void {
    if (liberada) return;
    const ancho = canvas.clientWidth;
    const alto = canvas.clientHeight;
    visible = ancho > 0 && alto > 0;
    // Oculto (modo compacto): no se dibuja, pero no se libera nada.
    if (!visible) return parar();
    // Por debajo del máximo de 2 del diseño: a 2 el bloom cuesta demasiado en una gráfica integrada.
    const densidad = Math.min(window.devicePixelRatio || 1, calidad === 'alta' ? 1.5 : 1);
    renderer.setPixelRatio(densidad);
    renderer.setSize(ancho, alto, false);
    compositor?.setPixelRatio(densidad);
    compositor?.setSize(ancho, alto);
    camara.aspect = ancho / alto;
    camara.updateProjectionMatrix();
    encuadrar();
    pintar();
    pedir();
  }

  function bajar(): void {
    calidad = 'baja';
    fundas.visible = true;
    quitarBloom();
    redimensionar();
  }

  function actualizar({ partida, apurado: ultimos }: EstadoEscena): void {
    const t = ahora();
    for (const [letra, f] of fichas) {
      const meta = partida.letras[letra] === null ? 0 : 1;
      if (meta === f.meta && !primera) continue;
      f.meta = meta;
      f.desde = primera ? meta : f.nivel;
      f.cambio = t;
      f.dura = reducido ? DURACION.fundido : meta ? DURACION.apagar : DURACION.devolver;
    }
    const ids = partida.orden.join();
    if (ids !== orden) {
      orden = ids;
      armarAnillo(partida.orden);
    }
    for (const tramo of tramos) {
      const vivo = partida.vivos.includes(tramo.id);
      if (vivo === tramo.vivo) continue;
      tramo.vivo = vivo;
      tramo.cambio = primera ? -Infinity : t;
    }
    if (ultimos && !apurado) apuradoDesde = t;
    apurado = ultimos;
    primera = false;
    pedir();
  }

  function animar(suceso: Suceso): void {
    const t = ahora();
    switch (suceso.tipo) {
      case 'letra_apagada':
      case 'letra_devuelta': {
        const f = fichas.get(suceso.letra)!;
        if (t - f.destello >= ENTRE_DESTELLOS_MS) f.destello = t;
        break;
      }
      case 'eliminado': {
        const tramo = tramos.find((s) => s.id === suceso.jugadorId);
        if (!tramo || reducido) break;
        const medio = tramo.malla.geometry.parameters.path.getPoint(0.5);
        chispas.soltar(medio.setY(0.2), 70, ROJO, 1.6, DURACION.eliminar, t);
        chispas.soltar(medio, 25, AMBAR, 1.1, DURACION.eliminar, t);
        encendidas = 1;
        break;
      }
      case 'gana_ronda':
      case 'gana_partida': {
        if (suceso.jugadorId === null || t - victoria < ENTRE_DESTELLOS_MS) break;
        victoria = t;
        if (reducido) break;
        const cima = new Vector3(0, 0.8, 0);
        for (const color of [LIMA, CIAN, MAGENTA]) chispas.soltar(cima, 80, color, 3.2, DURACION.ganar, t);
        encendidas = 1;
        break;
      }
      default:
        return;
    }
    pedir();
  }

  return {
    actualizar,
    animar,
    redimensionar,
    reducirMovimiento(si) {
      reducido = si;
      if (si) {
        chispas.apagar();
        encendidas = 0;
      }
      if (visible) pintar();
      pedir();
    },
    pausar(si) {
      pausada = si;
      if (si) parar();
      else pedir();
    },
    dibujar() {
      if (!liberada) pintar();
    },
    medidas: () => ({
      cuadros,
      animando: animando(ahora()),
      particulas: encendidas,
      calidad,
      movimientoReducido: reducido,
      geometrias: renderer.info.memory.geometries,
      texturas: renderer.info.memory.textures,
    }),
    liberar() {
      if (liberada) return;
      liberada = true;
      parar();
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
      for (const textura of texturas) textura.dispose();
      quitarBloom();
      renderer.dispose();
      // El navegador limita los contextos vivos: se suelta en el acto.
      renderer.forceContextLoss();
    },
  };
}

const COLOR_APAGADO = new Color(0x2a2650);
const COLOR_CUERPO = new Color(0x100d24);
const COLOR_TRAMO = new Color(0x2c2850);
const BLANCO = new Color(0xffffff);
