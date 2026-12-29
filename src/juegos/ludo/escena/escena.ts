// La escena de Ludo: un canvas transparente sobre la página, con el tablero, las fichas y el dado en los
// huecos que marca el HTML. Se carga con `import()`. No conoce la red ni decide nada: pinta el guion.
import {
  AdditiveBlending, AmbientLight, BufferGeometry, Color, CylinderGeometry, DirectionalLight, DynamicDrawUsage, Euler, Group, HemisphereLight,
  InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, MeshStandardMaterial, NeutralToneMapping, Object3D, PCFShadowMap, PerspectiveCamera,
  PlaneGeometry, Quaternion, RingGeometry, Scene, TorusGeometry, Vector3, WebGLRenderer, type Material, type Texture,
} from 'three';
import { crearBucle } from '../../../escena/bucle';
import { crearEntorno } from '../../../escena/entorno';
import { pulso, suave } from '../../../escena/curvas';
import { texturaHalo } from '../../../escena/recursos';
import type { Cuadro, Pose } from '../guion';
import { BASE, caminaMs, claveDeSitio, girar, lugarDe, META, type Avance, type Color as Casa } from '../motor';
import { Chispas, RAFAGA_MS, type Rafaga } from './chispas';
import { TONOS } from './colores';
import { colocarDado, crearDado, giroDeCara, invita } from './dado';
import { cuerpoDe, MIRA, OJOS, ojos } from './fichas';
import { rodar, type Rodada } from './fisica';
import { OBJETOS, VUELO_MS } from './listaDeObjetos';
import { geometriaDe } from './objetos';
import { reparto } from './reparto';
import { ALTO_LOSA, ALTO_META, ALTO_NIDO, crearTablero, LADO, type Tablero } from './tablero';
import type { EscenaLudo, EstadoEscena, Lanzado, OpcionesEscena, Zona, Zonas } from './tipos';

const CASAS = [0, 1, 2, 3] as const;
/** Ni la calidad baja da abasto: mejor la versión 2D. */
const INSERVIBLE_MS = 80;
/** Cuántos dados de largo recorre al rodar. */
const RECORRE = 6;
/** Cada cuánto una ficha se mueve sola mientras nadie juega. */
const GESTO_MS = 4_600;
const DURA_GESTO_MS = 620;
/** Sin toques ni novedades por este rato, todo se queda quieto: no se gasta batería. */
const REPOSO_MS = 12_000;
/** La mascota de quien juega da un salto cada tanto. */
const SALTO_MS = 1_700;

const altoDe = (avance: Avance) => (avance === BASE ? ALTO_NIDO + 0.1 : avance >= META ? ALTO_META : ALTO_LOSA);

export async function crearEscena(canvas: HTMLCanvasElement, opciones: OpcionesEscena): Promise<EscenaLudo> {
  const ahora = opciones.ahora ?? (() => performance.now());
  let calidad = opciones.calidad;
  let reducido = opciones.movimientoReducido;

  // Falla sin WebGL 2: quien llama se queda con la versión 2D.
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = NeutralToneMapping;
  renderer.toneMappingExposure = 1;
  renderer.shadowMap.enabled = calidad === 'alta';
  renderer.shadowMap.type = PCFShadowMap;
  const escena = new Scene();
  const camara = new PerspectiveCamera(30, 1, 1, 400);
  const entorno = crearEntorno(renderer);
  escena.environment = entorno.texture;
  escena.environmentIntensity = 0.5;
  const sol = new DirectionalLight(0xffffff, 2.3);
  sol.position.set(-7, 16, 6);
  sol.castShadow = true;
  sol.shadow.mapSize.set(1024, 1024);
  Object.assign(sol.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 2, far: 36 });
  sol.shadow.bias = -0.0006;
  sol.shadow.normalBias = 0.03;
  sol.shadow.radius = 3;
  const filo = new DirectionalLight(0xff5be0, 0.9);
  filo.position.set(10, 4, -8);
  escena.add(new AmbientLight(0xffffff, 0.35), new HemisphereLight(0xd6ccff, 0x2a1a66, 0.7), sol, filo);

  const halo = texturaHalo();
  const auxiliar = new Object3D();
  const matriz = new Matrix4();
  const cuaternion = new Quaternion();
  const punto = new Vector3();
  const otro = new Vector3();
  const color = new Color();
  const deCara = new Euler();

  // --- Fichas ---
  const deFicha = new MeshStandardMaterial({ vertexColors: true, roughness: 0.24, metalness: 0.04 });
  const cuerpos = CASAS.map((casa) => new InstancedMesh(cuerpoDe(casa, calidad === 'alta'), deFicha, 5));
  const miradas = new InstancedMesh(ojos(calidad === 'alta'), new MeshStandardMaterial({ vertexColors: true, roughness: 0.12 }), 20);
  const plano = new PlaneGeometry(1, 1);
  plano.rotateX(-Math.PI / 2);
  const sombras = new InstancedMesh(plano, new MeshBasicMaterial({ map: halo, color: 0x000000, transparent: true, opacity: 0.6, depthWrite: false }), 20);
  // --- Lo que se puede jugar ---
  const anilloFino = new RingGeometry(0.44, 0.5, 48);
  anilloFino.rotateX(-Math.PI / 2);
  const brillo = (opacity: number) => new MeshBasicMaterial({ transparent: true, opacity, depthWrite: false, blending: AdditiveBlending, toneMapped: false });
  const aros = new InstancedMesh(anilloFino, brillo(0.95), 8);
  const luces = new InstancedMesh(plano, Object.assign(brillo(0.85), { map: halo }), 8);
  const pasos = new InstancedMesh(plano, Object.assign(brillo(0.9), { map: halo }), 24);
  const estela = new InstancedMesh(plano, Object.assign(brillo(0.75), { map: halo }), 27);
  const destinos = new InstancedMesh(new TorusGeometry(0.44, 0.06, 8, 36).rotateX(Math.PI / 2), brillo(1), 4);
  const conjuntos = [...cuerpos, miradas, sombras, aros, luces, pasos, destinos, estela];
  for (const m of conjuntos) {
    m.instanceMatrix.setUsage(DynamicDrawUsage);
    m.frustumCulled = false;
    m.count = 0;
    escena.add(m);
  }
  for (const m of cuerpos) m.castShadow = true;
  sombras.renderOrder = 1;
  for (const m of [aros, luces, pasos, destinos, estela]) m.renderOrder = 2;

  // --- Dado y su bandeja ---
  const { malla: dado, textura: deDado } = crearDado();
  // Convexo: sin prueba de profundidad se ve siempre por encima de las fichas que cruza.
  Object.assign(dado.material, { depthTest: false, transparent: true });
  dado.renderOrder = 10;
  const bandeja = new Group();
  const fondoBandeja = new Mesh(new CylinderGeometry(1, 1.06, 0.12, 56), new MeshLambertMaterial({ color: 0x1d1350 }));
  fondoBandeja.position.y = -0.07;
  fondoBandeja.receiveShadow = true;
  const aroBandeja = new Mesh(new TorusGeometry(1, 0.045, 10, 72).rotateX(Math.PI / 2), new MeshBasicMaterial({ toneMapped: false }));
  const luzBandeja = new Mesh(plano, Object.assign(brillo(0.55), { map: halo }));
  luzBandeja.scale.setScalar(3.6);
  luzBandeja.position.y = -0.16;
  const sombraDado = new Mesh(plano, new MeshBasicMaterial({ map: halo, color: 0x000000, transparent: true, opacity: 0.75, depthWrite: false }));
  sombraDado.renderOrder = 3;
  bandeja.add(luzBandeja, fondoBandeja, aroBandeja);
  escena.add(bandeja, sombraDado, dado);
  let rodada: { clave: string; r: Rodada; cara: Quaternion } | null = null;

  // --- Chispas y objetos ---
  const chispas = new Chispas(halo);
  escena.add(chispas.grupo);
  const mallas = new Map<number, Mesh>();
  let lanzados: Lanzado[] = [];
  const deObjeto = new MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.02 });

  let tablero: Tablero | null = null;
  let armado = '';
  let zonas: Zonas = { tablero: { x: 0, y: 0, ancho: 1, alto: 1 }, placas: {}, mascotas: {} };
  let estado: EstadoEscena | null = null;
  let ancho = 1;
  let alto = 1;
  let visible = false;
  let liberada = false;
  let enMarco: Zona = { x: 0, y: 0, ancho: 0, alto: 0 };
  /** Dónde se paró cada ficha dentro de su casilla: llega de a poco. */
  const parada = new Map<string, { x: number; z: number; escala: number }>();
  /** Dónde está cada mascota: al cambiar el turno se corre para dejar lugar al dado. */
  const mascotas = new Map<Casa, { x: number; z: number; lado: number }>();
  const encendida = [0, 0, 0, 0];
  let despertar: ReturnType<typeof setTimeout> | undefined;
  /** El último toque o novedad. */
  let novedad = ahora();
  let enReposo = false;
  /** Sin nada que moverse solo: por preferencia o por llevar rato esperando. */
  let quieto = reducido;

  const enLugar = (casa: Casa) => (casa - (estado?.frente ?? 0) + 4) % 4;
  const lugar = (casa: Casa, ficha: number, avance: Avance) => girar(lugarDe(casa, ficha, avance), -(estado?.frente ?? 0));
  const miraDe = (casa: Casa) => (estado?.mesa ? -enLugar(casa) * (Math.PI / 2) : 0);
  const enPantalla = (p: Vector3): [number, number] => {
    otro.copy(p).project(camara);
    return [((otro.x + 1) / 2) * ancho, ((1 - otro.y) / 2) * alto];
  };
  /** El punto de la mesa (a la altura `y`) que se ve en ese px. */
  const enMesa = (px: number, py: number, y = 0): Vector3 => {
    const p = new Vector3((px / ancho) * 2 - 1, 1 - (py / alto) * 2, 0.5).unproject(camara).sub(camara.position);
    return p.multiplyScalar((y - camara.position.y) / p.y).add(camara.position);
  };

  // --- Cámara: el tablero entero dentro de su hueco, inclinado lo que el alto permita ---
  const BORDE = [-1, 1].flatMap((x) => [-1, 1].flatMap((z) => [[x, -0.8, z], [x, z < 0 ? 1.2 : 0.2, z]])).map(([x, y, z]) => new Vector3((x! * LADO) / 2, y!, (z! * LADO) / 2));
  let inclinacion = 0;
  let lejos = 40;
  function encuadrar(): void {
    const { tablero: z } = zonas;
    const razon = z.alto / z.ancho;
    inclinacion = estado?.mesa ? 0.0001 : Math.min(0.66, Math.max(0.24, Math.acos(Math.min(1, razon * 0.93))));
    // La misma perspectiva en cualquier pantalla: depende del hueco y no del canvas.
    const foco = Math.min(z.ancho, z.alto) * 2.3;
    camara.fov = (Math.atan(alto / 2 / foco) * 360) / Math.PI;
    camara.aspect = ancho / alto;
    camara.clearViewOffset();
    const medir = (d: number): Zona => {
      camara.position.set(0, Math.cos(inclinacion) * d, Math.sin(inclinacion) * d);
      camara.lookAt(0, 0, 0);
      camara.near = d / 8;
      camara.far = d * 3;
      camara.updateProjectionMatrix();
      camara.updateMatrixWorld(true);
      const px = BORDE.map(enPantalla);
      const [xs, ys] = [px.map((p) => p[0]), px.map((p) => p[1])];
      const [x, y] = [Math.min(...xs), Math.min(...ys)];
      return { x, y, ancho: Math.max(...xs) - x, alto: Math.max(...ys) - y };
    };
    let [cerca, fuera] = [14, 160];
    for (let i = 0; i < 26; i++) {
      const d = (cerca + fuera) / 2;
      const caja = medir(d);
      if (caja.ancho > z.ancho || caja.alto > z.alto) cerca = d;
      else fuera = d;
    }
    const caja = medir(fuera);
    lejos = fuera;
    const [dx, dy] = [z.x + (z.ancho - caja.ancho) / 2 - caja.x, z.y + (z.alto - caja.alto) / 2 - caja.y];
    camara.setViewOffset(ancho, alto, -dx, -dy, ancho, alto);
    camara.updateProjectionMatrix();
    enMarco = { ...caja, x: caja.x + dx, y: caja.y + dy };
  }

  function armar(): void {
    if (!estado) return;
    const clave = `${estado.porCasa}${estado.frente}${estado.mesa}`;
    if (clave === armado) return;
    armado = clave;
    if (tablero) soltar(tablero.grupo, tablero.texturas);
    tablero = crearTablero(estado);
    // De frente a la luz todo se lava: en la mesa se baja.
    sol.intensity = estado.mesa ? 1.75 : 2.3;
    escena.add(tablero.grupo);
    parada.clear();
    mascotas.clear();
  }

  // --- Cada cuadro ---

  /** Los que comparten sitio, en orden fijo, para repartirlos dentro de la casilla. */
  function sitios({ poses }: Cuadro): Map<string, Pose[]> {
    const juntos = new Map<string, Pose[]>();
    for (const p of poses) {
      const clave = p.gesto === 'quieta' ? claveDeSitio(p.color, p.a) : null;
      if (clave) juntos.set(clave, [...(juntos.get(clave) ?? []), p]);
    }
    return juntos;
  }

  function pintarFichas(t: number, dt: number, cuadro: Cuadro): boolean {
    let sigue = false;
    const juntos = sitios(cuadro);
    const cuenta = [0, 0, 0, 0];
    let n = 0;
    const gesto = Math.floor(t / GESTO_MS);
    const quienSaluda = cuadro.libre && !quieto ? (gesto * 7919) % cuadro.poses.length : -1;
    for (const [indice, pose] of cuadro.poses.entries()) {
      const { color: casa, ficha } = pose;
      const compas = claveDeSitio(casa, pose.a);
      const vecinas = (pose.gesto === 'quieta' && compas && juntos.get(compas)) || [pose];
      const meta = reparto(vecinas.indexOf(pose), vecinas.map((v) => v.color));
      const clave = `${casa}:${ficha}`;
      const actual = parada.get(clave) ?? { ...meta };
      const k = dt > 0 ? 1 - Math.exp(-dt * 13) : parada.has(clave) ? 0 : 1;
      actual.x += (meta.x - actual.x) * k;
      actual.z += (meta.z - actual.z) * k;
      actual.escala += (meta.escala - actual.escala) * k;
      parada.set(clave, actual);
      if (Math.abs(meta.x - actual.x) + Math.abs(meta.z - actual.z) + Math.abs(meta.escala - actual.escala) > 0.004) sigue = true;

      let [x, z] = lugar(casa, ficha, pose.a);
      let y = altoDe(pose.a);
      let giro = miraDe(casa);
      // Vista casi desde arriba, se echa hacia atrás para que se le vea la cara.
      let recuesta = estado!.mesa ? 0.62 : Math.max(0, 0.78 - inclinacion * 1.05);
      let vuelco = 0;
      let estira = 1;
      let escala = actual.escala;
      const { p } = pose;
      if (!reducido && pose.gesto !== 'quieta') {
        if (pose.gesto === 'camina') {
          const u = p * (pose.a - pose.de);
          const i = Math.min(pose.a - pose.de - 1, Math.floor(u));
          const f = u - i;
          const [xa, za] = lugar(casa, ficha, pose.de + i);
          const [xb, zb] = lugar(casa, ficha, pose.de + i + 1);
          const s = suave(f);
          [x, z] = [xa + (xb - xa) * s, za + (zb - za) * s];
          y = altoDe(pose.de + i) + (altoDe(pose.de + i + 1) - altoDe(pose.de + i)) * f + 2.5 * f * (1 - f);
          estira = 1 + 0.24 * Math.sin(Math.PI * f) - 0.2 * (1 - Math.sin(Math.PI * f));
          giro += Math.max(-0.7, Math.min(0.7, (xb - xa) * 0.7));
        } else if (pose.gesto === 'sale') {
          [x, y, z] = enVuelo(pose, p);
          giro += suave(p) * Math.PI * 2;
          estira = 1 + 0.25 * pulso(p);
        } else if (pose.gesto === 'vuelve') {
          [x, y, z] = enVuelo(pose, p);
          vuelco = suave(p) * Math.PI * 6;
          // En el aire se echa hasta mirar a la cámara: aun cabeza abajo se le ve la cara.
          recuesta += (Math.PI / 2 - inclinacion + MIRA - recuesta) * Math.min(1, p * 6, (1 - p) * 6);
          escala = 1.12 + 0.75 * pulso(p);
        } else {
          y += 1.7 * Math.abs(Math.sin(p * Math.PI * 2)) * (1 - p * 0.5);
          giro += suave(p) * Math.PI * 4;
        }
      } else {
        x += actual.x;
        z += actual.z;
        const elegible = estado!.elegibles.some((e) => e.color === casa && e.ficha === ficha);
        if (elegible && !quieto) {
          const f = (t / 560) % 1;
          y += 1.9 * f * (1 - f);
          estira = 1 + 0.12 * Math.sin(Math.PI * f) - 0.13 * (1 - Math.sin(Math.PI * f));
          sigue = true;
        } else if (indice === quienSaluda) {
          const f = (t % GESTO_MS) / DURA_GESTO_MS;
          if (f < 1) {
            y += 1.1 * f * (1 - f);
            giro += Math.sin(f * Math.PI * 2) * 0.5;
            sigue = true;
          }
        }
      }
      if (!reducido && (pose.gesto === 'sale' || pose.gesto === 'vuelve')) dejarEstela(pose);
      // Da vueltas de carro alrededor de la panza: siempre de cara a quien mira.
      auxiliar.position.set(x, y, z);
      auxiliar.rotation.set(-recuesta, giro, 0, 'YXZ');
      auxiliar.scale.set(escala / Math.sqrt(estira), escala * estira, escala / Math.sqrt(estira));
      auxiliar.updateMatrix();
      if (vuelco) auxiliar.matrix.multiply(matriz.makeTranslation(0, 0.5, 0)).multiply(matriz.makeRotationZ(vuelco)).multiply(matriz.makeTranslation(0, -0.5, 0));
      cuerpos[casa]!.setMatrixAt(cuenta[casa]!++, auxiliar.matrix);
      // Parpadean cada uno a su ritmo.
      const cierra = (t + indice * 1_370) % 3_900;
      const abierto = !quieto && cierra < 150 ? Math.max(0.08, Math.abs(cierra / 75 - 1)) : 1;
      matriz.compose(punto.set(OJOS[0], OJOS[1], OJOS[2]), cuaternion.setFromAxisAngle(otro.set(1, 0, 0), MIRA), new Vector3(1, abierto, 1));
      miradas.setMatrixAt(n, matriz.premultiply(auxiliar.matrix));
      const sube = Math.max(0, y - altoDe(pose.a));
      matriz.makeScale(escala * (1.25 + sube * 0.2), 1, escala * (1.05 + sube * 0.2)).setPosition(x + 0.05 + sube * 0.18, altoDe(pose.a) + 0.012, z + 0.1);
      sombras.setMatrixAt(n, matriz);
      n++;
    }
    n = pintarMascotas(t, dt, cuadro, cuenta, n);
    cuerpos.forEach((m, i) => (m.count = cuenta[i]!));
    miradas.count = sombras.count = n;
    return sigue || mascotaActiva;
  }

  /** El camino por el aire al salir de la base o al volver a ella. */
  function enVuelo({ color: casa, ficha, de, a, gesto }: Pose, p: number): [number, number, number] {
    const [[x0, z0], [x1, z1]] = [lugar(casa, ficha, de), lugar(casa, ficha, a)];
    const s = suave(p);
    const sube = gesto === 'vuelve' ? 22 * (1 - 0.25 * p) : 11;
    return [x0 + (x1 - x0) * s, altoDe(de) + (altoDe(a) - altoDe(de)) * p + sube * p * (1 - p), z0 + (z1 - z0) * s];
  }

  function dejarEstela(pose: Pose): void {
    color.set(TONOS[pose.color].neon);
    for (let k = 1; k <= 9 && estela.count < 27; k++) {
      const p = pose.p - k * 0.032;
      if (p <= 0) break;
      const [x, y, z] = enVuelo(pose, p);
      const lado = 1.7 * (1 - k / 11);
      estela.setMatrixAt(estela.count, matriz.makeScale(lado, 1, lado).setPosition(x, y + 0.5, z));
      estela.setColorAt(estela.count++, color.clone().multiplyScalar(1 - k / 10));
    }
  }

  /** Sigue moviéndose alguna mascota. */
  let mascotaActiva = false;
  function pintarMascotas(t: number, dt: number, { acto }: Cuadro, cuenta: number[], n: number): number {
    mascotaActiva = false;
    const s = acto?.suceso;
    const llego = acto && s?.tipo === 'mueve' ? t - acto.inicio - caminaMs(s) : -1;
    let k = estado!.elegibles.length;
    for (const casa of CASAS) {
      const zona = zonas.mascotas[casa];
      if (!zona || !zona.ancho) continue;
      // En la mesa está recostada hacia su dueño: los pies van del lado de él.
      const [ax, ay] = estado!.mesa ? girar([0, 0.3], enLugar(casa)) : [0, 0.34];
      const pies = enMesa(zona.x + zona.ancho * (0.5 + ax), zona.y + zona.alto * (0.5 + ay));
      const [px] = enPantalla(pies);
      const [qx] = enPantalla(punto.copy(pies).setX(pies.x + 1));
      const meta = { x: pies.x, z: pies.z, lado: (Math.min(zona.alto, zona.ancho * 1.15) * (estado!.mesa ? 0.8 : 0.78)) / Math.max(1, qx - px) };
      const m = mascotas.get(casa) ?? meta;
      const paso = dt > 0 && !reducido ? 1 - Math.exp(-dt * 9) : 1;
      for (const eje of ['x', 'z', 'lado'] as const) m[eje] += (meta[eje] - m[eje]) * paso;
      mascotas.set(casa, m);
      if (Math.abs(meta.x - m.x) + Math.abs(meta.z - m.z) > 0.02) mascotaActiva = true;
      let salto = 0;
      let giro = 0;
      let estira = 1;
      let ladeo = 0;
      const golpe = lanzados.find((l) => l.a === casa && t >= l.desde + VUELO_MS && t < l.desde + VUELO_MS + 600);
      if (!reducido) {
        if (golpe) {
          ladeo = Math.sin((t - golpe.desde) / 34) * 0.2 * (1 - (t - golpe.desde - VUELO_MS) / 600);
        } else if (s?.tipo === 'mueve' && llego >= 0 && s.come.some((c) => c.color === casa)) {
          // La comieron: se aplasta y tiembla.
          const p = Math.min(1, llego / 900);
          estira = 1 - 0.32 * pulso(p);
          ladeo = Math.sin(llego / 38) * 0.16 * (1 - p);
        } else if (s?.tipo === 'mueve' && llego >= 0 && s.color === casa && (s.come.length || s.a === META)) {
          const p = Math.min(1, llego / 800);
          salto = 0.95 * Math.abs(Math.sin(p * Math.PI * 2)) * (1 - 0.4 * p);
          giro = suave(p) * Math.PI * 2;
        } else if (estado!.turno === casa && !enReposo) {
          const f = (t % SALTO_MS) / 460;
          if (f < 1) {
            salto = 0.9 * f * (1 - f);
            estira = 1 + 0.1 * Math.sin(Math.PI * f) - 0.1 * (1 - Math.sin(Math.PI * f));
            mascotaActiva = true;
          }
        }
      }
      auxiliar.position.set(m.x, salto * m.lado, m.z);
      auxiliar.rotation.set(estado!.mesa ? -0.95 : -Math.max(0, 0.6 - inclinacion * 0.7), miraDe(casa) + giro, ladeo, 'YXZ');
      auxiliar.scale.set(m.lado / Math.sqrt(estira), m.lado * estira, m.lado / Math.sqrt(estira));
      auxiliar.updateMatrix();
      cuerpos[casa]!.setMatrixAt(cuenta[casa]!++, auxiliar.matrix);
      const cierra = (t + casa * 990) % 4_300;
      matriz.compose(punto.set(OJOS[0], OJOS[1], OJOS[2]), cuaternion.setFromAxisAngle(otro.set(1, 0, 0), MIRA), new Vector3(1, !quieto && cierra < 150 ? 0.1 : 1, 1));
      miradas.setMatrixAt(n, matriz.premultiply(auxiliar.matrix));
      sombras.setMatrixAt(n++, matriz.makeScale(m.lado * 1.5, 1, m.lado * 1.2).setPosition(m.x, 0.01, m.z));
      // Solo quien juega: un anillo de luz en el piso, separado de las patas.
      if (estado!.turno !== casa) continue;
      aros.setMatrixAt(k, matriz.makeScale(m.lado * 1.3, 1, m.lado * 1.3).setPosition(m.x, 0, m.z));
      aros.setColorAt(k++, color.set(TONOS[casa].neon));
    }
    aros.count = k;
    return n;
  }

  function pintarElegibles(t: number): void {
    const { elegibles, senalada } = estado!;
    const late = quieto ? 1 : 0.75 + 0.25 * Math.sin(t / 170);
    let nPasos = 0;
    let nLuces = 0;
    elegibles.forEach((e, i) => {
      const fuerza = senalada === null || senalada === e.ficha ? 1 : 0.25;
      const tono = color.set(TONOS[e.color].neon).lerp(otroColor.set(0xffffff), 0.35);
      const mia = parada.get(`${e.color}:${e.ficha}`);
      const [x, z] = lugar(e.color, e.ficha, e.de);
      matriz.makeScale(1.05 * late, 1, 1.05 * late).setPosition(x + (mia?.x ?? 0), altoDe(e.de) + 0.03, z + (mia?.z ?? 0));
      aros.setMatrixAt(i, matriz);
      aros.setColorAt(i, tono.clone().multiplyScalar(fuerza));
      const [dx, dz] = lugar(e.color, e.ficha, e.a);
      const y = altoDe(e.a) + 0.05;
      const abre = quieto ? 1 : 1 + 0.1 * Math.sin(t / 170 + 1);
      destinos.setMatrixAt(i, matriz.makeScale(abre, 1, abre).setPosition(dx, y, dz));
      destinos.setColorAt(i, tono.clone().multiplyScalar(fuerza));
      luces.setMatrixAt(nLuces, matriz.makeScale(2.6, 1, 2.6).setPosition(dx, y - 0.02, dz));
      luces.setColorAt(nLuces++, tono.clone().multiplyScalar(0.55 * fuerza));
      luces.setMatrixAt(nLuces, matriz.makeScale(2.1, 1, 2.1).setPosition(x, altoDe(e.de) + 0.025, z));
      luces.setColorAt(nLuces++, tono.clone().multiplyScalar(0.4 * fuerza));
      // El camino: puntos que corren hacia el destino.
      for (let a = Math.max(0, e.de) + 1; a < e.a && nPasos < 24; a++) {
        const [px, pz] = lugar(e.color, e.ficha, a);
        const ola = quieto ? 0.7 : 0.45 + 0.55 * Math.max(0, Math.sin(t / 150 - (a - e.de) * 0.9));
        pasos.setMatrixAt(nPasos, matriz.makeScale(0.5, 1, 0.5).setPosition(px, altoDe(a) + 0.04, pz));
        pasos.setColorAt(nPasos++, tono.clone().multiplyScalar(ola * fuerza));
      }
    });
    destinos.count = elegibles.length;
    luces.count = nLuces;
    pasos.count = nPasos;
  }
  const otroColor = new Color();

  function pintarDado(t: number, cuadro: Cuadro): boolean {
    const z = zonas.dado;
    const tiro = cuadro.dado;
    bandeja.visible = !!z;
    dado.visible = sombraDado.visible = !!z && (!!tiro || estado!.invita);
    if (!z) return false;
    const centro = enMesa(z.x + z.ancho / 2, z.y + z.alto / 2);
    const [px] = enPantalla(centro);
    const [qx] = enPantalla(punto.copy(centro).setX(centro.x + 1));
    const porCasilla = Math.max(1, qx - px);
    const radio = (Math.min(z.ancho, z.alto) * 0.47) / porCasilla;
    const lado = radio * 0.92;
    bandeja.position.copy(centro);
    bandeja.scale.setScalar(radio);
    const casa = estado!.turno ?? tiro?.color ?? 0;
    color.set(TONOS[casa].neon);
    const late = estado!.invita && !quieto ? 1 + 0.35 * Math.sin(t / 260) : 1;
    aroBandeja.material.color.copy(color).multiplyScalar(late);
    luzBandeja.material.color.copy(color);
    luzBandeja.material.opacity = estado!.invita ? 0.6 * late : 0.38;
    dado.scale.setScalar(lado);
    if (estado!.invita) {
      const flota = quieto ? 0 : Math.sin(t / 420) * 0.07;
      dado.position.copy(centro).setY(centro.y + lado * (0.92 + flota));
      dado.setRotationFromEuler(invita(quieto ? 900 : t));
      sombraDado.position.copy(centro).setY(centro.y + 0.02);
      sombraDado.scale.setScalar(lado * (1.35 - flota));
      return !quieto;
    }
    if (!tiro) return false;
    const clave = `${tiro.semilla}:${tiro.n}:${Math.round(centro.x * 4)}:${Math.round(centro.z * 4)}`;
    if (rodada?.clave !== clave) {
      const [cx, cz] = girar([-4.5, 4.5], enLugar(tiro.color));
      let rumbo = Math.atan2(centro.z - cz, centro.x - cx);
      // Con la bandeja pegada a la casa de quien tira, entra desde el centro del tablero.
      if (Math.hypot(centro.z - cz, centro.x - cx) < 7) rumbo = Math.atan2(centro.z, centro.x);
      const r = rodar(tiro.semilla, rumbo, RECORRE);
      rodada = { clave, r, cara: giroDeCara(tiro.n, r.arriba) };
    }
    colocarDado(dado, rodada.r, rodada.cara, reducido ? 1 : tiro.p, punto);
    const sube = punto.y - 0.5;
    dado.position.copy(punto).multiplyScalar(lado).add(centro);
    sombraDado.position.set(dado.position.x + sube * lado * 0.16, centro.y + 0.03, dado.position.z + sube * lado * 0.1);
    sombraDado.scale.setScalar(lado * (1.55 + Math.max(0, sube) * 0.4));
    (sombraDado.material as MeshBasicMaterial).opacity = 0.8 / (1 + Math.max(0, sube) * 0.8);
    return tiro.p < 1 && !reducido;
  }

  /** Las chispas salen del guion: comer, llegar a la meta y salir de la base. */
  function rafagasDe(t: number, { acto }: Cuadro): Rafaga[] {
    const s = acto?.suceso;
    if (!acto || s?.tipo !== 'mueve') return [];
    const edad = t - acto.inicio - caminaMs(s);
    const [x, z] = lugar(s.color, s.ficha, s.a);
    const en = new Vector3(x, altoDe(s.a) + 0.3, z);
    const { neon } = TONOS[s.color];
    const claro = new Color(neon).getHex();
    if (s.come.length) return [{ edad, en, colores: [new Color(TONOS[s.come[0]!.color].neon).getHex(), 0xffffff, claro], semilla: s.id, fuerza: 3.4 }];
    if (s.a === META) return [{ edad, en, colores: [claro, 0xffffff, 0xffe27a], semilla: s.id, fuerza: 4.2 }];
    if (s.de === BASE) return [{ edad, en, colores: [claro, 0xffffff], semilla: s.id, fuerza: 1.5 }];
    return [];
  }

  function pintarLanzados(t: number): Rafaga[] {
    lanzados = lanzados.filter((l) => t - l.desde < VUELO_MS + RAFAGA_MS);
    for (const m of mallas.values()) m.visible = false;
    return lanzados.flatMap((l) => {
      const de = sitioDePlaca(l.de);
      const a = sitioDePlaca(l.a);
      const p = Math.min(1, (t - l.desde) / VUELO_MS);
      let malla = mallas.get(l.objeto);
      if (!malla) {
        malla = new Mesh(geometriaDe(l.objeto), deObjeto);
        malla.renderOrder = 12;
        malla.castShadow = true;
        mallas.set(l.objeto, malla);
        escena.add(malla);
      }
      malla.visible = p < 1 && !reducido;
      const arco = Math.sin(Math.PI * p);
      malla.position.lerpVectors(de, a, p).setY(1.5 + arco * lejos * 0.2);
      const { deFrente, tamano } = OBJETOS[l.objeto];
      if (deFrente) {
        // Gira como un disco, con la cara buena hacia la cámara, y se mece un poco para que se le note el grosor.
        malla.quaternion.copy(camara.quaternion).multiply(cuaternion.setFromEuler(deCara.set(Math.PI / 2 - 0.32 + Math.sin(p * 9) * 0.22, 0, Math.cos(p * 7) * 0.2)));
        malla.quaternion.multiply(cuaternion.setFromAxisAngle(otro.set(0, 1, 0), 0.9 - p * 8.4));
      } else malla.rotation.set(0.5 + p * 9, p * 5, p * 3);
      malla.scale.setScalar((0.75 + arco * 0.5) * (lejos / 42) * tamano);
      return [{ edad: t - l.desde - (reducido ? 0 : VUELO_MS), en: a.clone().setY(1), colores: OBJETOS[l.objeto].restos, semilla: l.id, fuerza: 4 }];
    });
  }
  /** De la placa de cada quien; sin ella a la vista, de su casa. */
  function sitioDePlaca(casa: Casa): Vector3 {
    const z = zonas.placas[casa];
    if (z) return enMesa(z.x + z.ancho / 2, z.y + z.alto / 2, 1);
    const [x, y] = girar([-4.5, 4.5], enLugar(casa));
    return new Vector3(x, 1, y);
  }

  function pintar(t: number, dt: number): boolean {
    if (!estado || !tablero) return false;
    const cuadro = estado.cuadro(t);
    enReposo = cuadro.libre && !lanzados.length && t - novedad >= REPOSO_MS;
    quieto = reducido || enReposo;
    let sigue = !cuadro.libre;
    for (const casa of CASAS) {
      const meta = estado.turno === casa ? 1 : 0;
      encendida[casa]! += (meta - encendida[casa]!) * (reducido || dt === 0 ? 1 : 1 - Math.exp(-dt * 8));
      if (Math.abs(meta - encendida[casa]!) > 0.01) sigue = true;
      tablero.encender(casa, encendida[casa]!);
    }
    if (!quieto) {
      tablero.gema.rotation.y += dt * 1.1;
      tablero.gema.position.y = 0.78;
    }
    estela.count = 0;
    pintarElegibles(t);
    sigue = pintarFichas(t, dt, cuadro) || sigue;
    sigue = pintarDado(t, cuadro) || sigue;
    const rafagas = [...pintarLanzados(t), ...rafagasDe(t, cuadro)];
    sigue = chispas.pintar(reducido ? [] : rafagas) || lanzados.length > 0 || sigue;
    for (const m of conjuntos) {
      m.visible = m.count > 0;
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
    // Un golpe corto de cámara cuando alguien come.
    const golpe = !reducido && rafagas[0] && rafagas[0].fuerza > 3 ? Math.max(0, 1 - rafagas[0].edad / 260) * (rafagas[0].edad >= 0 ? 1 : 0) : 0;
    escena.position.set(Math.sin(t / 14) * 0.09 * golpe, 0, Math.cos(t / 11) * 0.09 * golpe);
    renderer.render(escena, camara);
    if (!sigue) dormir(t);
    return sigue;
  }

  /** En reposo no se dibuja; cada tanto una ficha saluda o parpadea y se vuelve a parar. */
  function dormir(t: number): void {
    clearTimeout(despertar);
    if (quieto || calidad === 'baja' || opciones.quieta) return;
    const conMascota = estado!.turno !== null && !!zonas.mascotas[estado!.turno]?.ancho;
    const falta = (cada: number) => cada - (t % cada) + 10;
    despertar = setTimeout(() => bucle.pedir(), Math.min(falta(GESTO_MS), conMascota ? falta(SALTO_MS) : Infinity));
  }

  /** Algo pasó: si estaba en reposo, se retoma en el acto. */
  function avivar(): void {
    novedad = ahora();
    if (!enReposo) return;
    enReposo = false;
    bucle.pedir();
  }
  const TOQUES = ['pointerdown', 'pointermove', 'keydown'] as const;
  for (const toque of TOQUES) addEventListener(toque, avivar, true);

  const bucle = crearBucle(
    pintar,
    (media) => {
      if (calidad === 'alta') {
        calidad = 'baja';
        renderer.shadowMap.enabled = false;
        sol.castShadow = false;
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
    situar();
  }

  function situar(): void {
    if (!visible || !estado) return;
    armar();
    encuadrar();
    pintar(ahora(), 0);
    bucle.pedir();
  }

  let puestas = '';
  let seVe = '';
  const cosas = new Set<BufferGeometry | Material>();
  function soltar(raiz: Object3D, texturas: readonly Texture[]): void {
    cosas.clear();
    raiz.traverse((o) => {
      const { geometry, material } = o as Mesh;
      if (geometry) cosas.add(geometry);
      if (material) cosas.add(material as Material);
      if (o instanceof InstancedMesh) o.dispose();
    });
    // Three comparte una tabla de luz entre renderers y cada uno queda escuchándola.
    for (const cosa of cosas) {
      const { uniforms } = renderer.properties.get(cosa) as { uniforms?: { dfgLUT?: { value: Texture | null } } };
      uniforms?.dfgLUT?.value?.dispose();
    }
    for (const cosa of cosas) cosa.dispose();
    for (const textura of texturas) textura.dispose();
    raiz.removeFromParent();
  }

  return {
    redimensionar,
    colocar(nuevas) {
      const texto = JSON.stringify(nuevas);
      if (liberada || texto === puestas) return;
      avivar();
      puestas = texto;
      zonas = nuevas;
      situar();
    },
    actualizar(nuevo) {
      const primero = !estado;
      estado = nuevo;
      // La pantalla se repinta por cosas que aquí no se ven (el contador del turno): eso no despierta a la escena.
      const { porCasa, frente, mesa, turno, invita, elegibles, senalada } = nuevo;
      const { poses, dado, acto, libre } = nuevo.cuadro(ahora());
      const ahoraSeVe = JSON.stringify([porCasa, frente, mesa, turno, invita, elegibles, senalada, poses, dado, acto?.suceso.id, libre]);
      const igual = ahoraSeVe === seVe;
      seVe = ahoraSeVe;
      if (!igual) avivar();
      if (primero || `${porCasa}${frente}${mesa}` !== armado) situar();
      if (visible && !igual) bucle.pedir();
    },
    lanzar(l) {
      // Sin movimiento no hay vuelo que ver: la sacudida de la placa la pone el HTML.
      if (reducido || lanzados.some((x) => x.id === l.id)) return;
      lanzados.push(l);
      avivar();
      if (visible) bucle.pedir();
    },
    puntos: () =>
      (estado?.elegibles ?? []).map((e) => {
        const mia = parada.get(`${e.color}:${e.ficha}`);
        const [x, z] = lugar(e.color, e.ficha, e.de);
        const [px, py] = enPantalla(punto.set(x + (mia?.x ?? 0), altoDe(e.de) + 0.6, z + (mia?.z ?? 0)));
        return { ficha: e.ficha, x: px, y: py };
      }),
    proyectar([x, z]) {
      const [px, py] = enPantalla(punto.set(x, ALTO_LOSA, z));
      return { x: px, y: py };
    },
    reducirMovimiento(si) {
      reducido = si;
      bucle.pedir();
    },
    pausar(si) {
      if (si) clearTimeout(despertar);
      else novedad = ahora();
      bucle.pausar(si);
    },
    dibujar: () => void (liberada || pintar(ahora(), 0)),
    medidas: () => ({
      cuadros: bucle.cuadros,
      calidad,
      movimientoReducido: reducido,
      llamadas: renderer.info.render.calls,
      triangulos: renderer.info.render.triangles,
      geometrias: renderer.info.memory.geometries,
      texturas: renderer.info.memory.textures,
      tablero: enMarco,
    }),
    liberar() {
      if (liberada) return;
      liberada = true;
      for (const toque of TOQUES) removeEventListener(toque, avivar, true);
      clearTimeout(despertar);
      bucle.pausar(true);
      sol.dispose();
      soltar(escena, [halo, deDado, ...(tablero?.texturas ?? [])]);
      entorno.dispose();
      renderer.dispose();
      // El navegador limita los contextos vivos: se suelta en el acto.
      renderer.forceContextLoss();
    },
  };
}
