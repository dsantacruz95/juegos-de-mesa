// Banco de las pantallas de Trivia: motor y red de verdad sobre la red en memoria, en una sola pestaña.
// Se ve una pantalla a la vez; las demás personas se mueven desde `window.banco`. Solo lo sirve Vite en desarrollo.
// Parámetros: crear · tablero (quien dirige no juega) · personas=4 · equipos=0 · meta=7 · segundos=20 · anchos · verdana · largas · semilla=1
import { useCallback, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '../../src/estilos/base.css';
import { competidorDe, DE_SIEMPRE, GRACIA_MS, RULETA, type Banco as Preguntas, type Casilla, type Competidor, type EstadoTrivia, type Opciones } from '../../src/juegos/trivia/motor';
import { MATERIAS, type Materia } from '../../src/juegos/trivia/preguntas/tipos';
import { crearAnfitrion, type Anfitrion } from '../../src/juegos/trivia/red/anfitrion';
import { Cliente } from '../../src/juegos/trivia/red/cliente';
import { useCamposDeSala } from '../../src/juegos/trivia/ui/CamposDeSala';
import { Sala, type MesaTrivia } from '../../src/juegos/trivia/ui/Sala';
import { RedMemoria } from '../../src/sala/transporte/memoria';
import { Crear } from '../../src/ui/Crear';
import { Qr } from '../../src/ui/Qr';

const q = new URLSearchParams(location.search);
if (q.has('verdana')) document.body.style.fontFamily = 'Verdana, sans-serif';

const NOMBRES = ['Ana', 'Beto', 'Caro', 'Dani', 'Eli', 'Fito', 'Gina', 'Hugo', 'Inés', 'Juan', 'Kike', 'Lola', 'Mary', 'Nico', 'Olga', 'Pepe', 'Rosa', 'Susi', 'Tito', 'Vale'];
const nombre = (i: number) => (q.has('anchos') ? `WWWWWWWWWWWWWW${String(i).padStart(2, '0')}` : NOMBRES[i]!);

let semilla = Number(q.get('semilla') ?? 1);
const azar = () => {
  semilla = (semilla + 0x6d2b79f5) | 0;
  let t = Math.imul(semilla ^ (semilla >>> 15), 1 | semilla);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

/** Las más largas que admite el banco, para ver si caben. */
const LARGAS = Object.fromEntries(
  MATERIAS.map((m) => [
    m,
    Array.from({ length: 40 }, (_, i) => ({
      texto: `¿Cómo se llama ${i} el monumento más grande que mandaron construir junto al río hace muchos años?`.slice(0, 90),
      correcta: `Santa María de la Sierra ${i}`.slice(0, 26),
      malas: ['Nuestra Señora del Camino R', 'San Bartolomé de los Andes', 'Villa Hermosa del Marañón'].map((t) => t.slice(0, 26)),
      dato: 'Lo terminaron después de cuarenta años de trabajo y hoy recibe visitas de todo el mundo.'.slice(0, 90),
    })),
  ]),
) as unknown as Preguntas;

const red = new RedMemoria({ retraso: () => 30 });
const clientes: Record<string, Cliente> = {};
let anfitrion: Anfitrion;
let ver: (quien: string | null) => void = () => {};
let detenido: number | null = null;
const ahora = () => detenido ?? performance.now();

const espera = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function hasta(vale: () => unknown) {
  for (let i = 0; i < 400; i++) {
    if (vale()) return;
    await espera(25);
  }
  throw new Error('El banco no llegó a lo esperado');
}

const crear = async (opciones: Opciones, apodo: string | null) =>
  void (anfitrion = await crearAnfitrion({
    transport: red.transporte(),
    opciones,
    apodo,
    titulo: 'Trivia de los viernes',
    ubicacion: 'PE',
    enLobby: true,
    azar,
    ahora,
    ...(q.has('largas') && { banco: LARGAS }),
  }));

/** Por dentro: el estado del motor y cómo difundirlo. */
interface Dentro {
  motor: EstadoTrivia;
  publicar(): void;
  revisarReloj(): void;
}
const dentro = () => anfitrion as unknown as Dentro;
const partida = () => dentro().motor.partida!;
function cambiar(f: (e: EstadoTrivia) => void) {
  const e = structuredClone(dentro().motor);
  f(e);
  e.version++;
  dentro().motor = e;
  dentro().publicar();
}
/** Con `anchos`, las pruebas siguen diciendo Ana o Beto. */
const real = (quien: string) => (NOMBRES.includes(quien) ? nombre(NOMBRES.indexOf(quien)) : quien);
const idDe = (quien: string) => {
  const { jugadores } = dentro().motor;
  return quien === 'dirige' ? anfitrion.anfitrionId : jugadores.find((j) => j.apodo === real(quien))!.id;
};
const mesaDe = (quien: string) => (quien === 'dirige' || idDe(quien) === anfitrion.anfitrionId ? anfitrion : clientes[real(quien)]!);
const quieto = () => espera(120);

const api = {
  /** Entra alguien; `mirar` es sin asiento. */
  async entrar(apodo: string, mirar = false) {
    const cliente = new Cliente({ transport: red.transporte(), codigo: anfitrion.codigo, apodo: mirar ? '' : apodo, mirar, ahora });
    clientes[apodo] = cliente;
    await hasta(() => cliente.vista().situacion === 'dentro');
    await quieto();
  },
  async irse(quien: string) {
    clientes[real(quien)]!.salir();
    delete clientes[real(quien)];
    await quieto();
  },
  /** `dirige`, el nombre de alguien o null. */
  ver: (quien: string) => ver(real(quien)),
  iniciar: async (primero = 'Ana') => {
    const negado = anfitrion.iniciar();
    if (negado) throw new Error(negado);
    cambiar((e) => {
      const p = e.partida!;
      const suyo = competidorDe(p.competidores, idDe(primero))!;
      p.competidores = [suyo, ...p.competidores.filter((k) => k !== suyo)];
      p.turno.de = suyo.id;
      suyo.capitan = idDe(primero);
    });
    await quieto();
  },
  /** El reloj de la sala se detiene, para mirar con calma. */
  detener: () => void (detenido = performance.now()),
  /** Acaba la fase como si se hubiera pasado el tiempo. */
  async vencer() {
    const { fase, ronda } = partida();
    // Si la página estuvo trabada, la sala corre el plazo: se descuenta antes, para que no lo haga al vencer.
    dentro().revisarReloj();
    if (partida().fase === fase && partida().ronda === ronda) {
      cambiar((e) => void (e.partida!.hasta = ahora() - GRACIA_MS));
      dentro().revisarReloj();
    }
    await quieto();
  },
  /** Empieza el giro hacia esa casilla. */
  async girar(casilla: Casilla) {
    if (partida().fase === 'gira') anfitrionGira();
    cambiar((e) => void (e.partida!.casilla = RULETA.indexOf(casilla)));
    await quieto();
  },
  /** Gira y para ahí, sin esperar. */
  async parar(casilla: Casilla) {
    if (partida().fase === 'resultado') await api.vencer();
    await api.girar(casilla);
    await api.vencer();
  },
  async elegir(quien: string, materia: Materia) {
    const negado = mesaDe(quien).elegir(partida().id, materia);
    if (negado) throw new Error(negado);
    await quieto();
  },
  /** La correcta, si `bien`; si no, una mala. */
  async responder(quien: string, bien: boolean) {
    const k = competidorDe(partida().competidores, idDe(quien))!;
    const { correcta } = dentro().motor.privado.vivas[partida().va[k.id]!.materia]!;
    mesaDe(quien).responder(partida().ronda, bien ? correcta : (correcta + 1) % 4);
    await espera(80);
  },
  /** Deja a alguien, o a su equipo, con lo que se diga. */
  async poner(quien: string, cambios: Partial<Competidor>) {
    cambiar((e) => void Object.assign(competidorDe(e.partida!.competidores, idDe(quien))!, cambios));
    await quieto();
  },
  /** Una sala a media partida: cada quien con algo distinto. */
  async repartir() {
    cambiar((e) =>
      e.partida!.competidores.forEach((k, i) => {
        k.personajes = MATERIAS.filter((_, m) => (i * 5 + m * 3) % 7 < 4 - (i % 5));
        k.focos = (i * 2 + 1) % 3;
      }),
    );
    await quieto();
  },
  /** Le falta un personaje, le toca y acierta: queda a la vista el resultado. */
  async ganar(quien: string) {
    while (partida().fase === 'pregunta' || partida().fase === 'resultado') await api.vencer();
    cambiar((e) => {
      const k = competidorDe(e.partida!.competidores, idDe(quien))!;
      k.personajes = MATERIAS.slice(0, e.opciones.meta - 1);
      e.partida!.turno.de = k.id;
    });
    await api.parar('viti');
    await api.responder(quien, true);
    await api.vencer();
  },
  ganarYa: () => api.ganar('Ana').then(() => api.vencer()),
  correcta: (quien: string) => {
    const { privado } = dentro().motor;
    const viva = privado.vivas[partida().va[competidorDe(partida().competidores, idDe(quien))!.id]!.materia]!;
    return viva.opciones[viva.correcta]!;
  },
  partida: () => structuredClone(partida()),
  hora: () => anfitrion.tiempoAnfitrion(),
};
function anfitrionGira() {
  const { turno, competidores, ronda } = partida();
  const { capitan } = competidores.find((k) => k.id === turno.de)!;
  const apodo = dentro().motor.jugadores.find((j) => j.id === capitan)!.apodo;
  // Quien gira de verdad es esa persona; aquí se espera a que llegue.
  dentro().motor = structuredClone(dentro().motor);
  const mesa = mesaDe(apodo);
  if (mesa === anfitrion) anfitrion.girar(ronda);
  else (anfitrion as unknown as { ejecutarLocal(a: object): void }).ejecutarLocal({ tipo: 'girar', ronda, jugadorId: capitan });
}
export type Banco = typeof api;
Object.assign(window, { banco: api });

type Motivo = Parameters<Parameters<MesaTrivia['alNegado']>[0]>[0];

function Propia() {
  const [vista, poner] = useState(() => anfitrion.vista());
  const oyentes = useRef(new Set<(motivo: Motivo) => void>());
  useEffect(() => anfitrion.observar(poner), []);
  const avisar = (motivo: Motivo | null) => void (motivo && oyentes.current.forEach((f) => f(motivo)));
  const alNegado = useCallback<MesaTrivia['alNegado']>((f) => {
    oyentes.current.add(f);
    return () => void oyentes.current.delete(f);
  }, []);
  const emotear = useCallback<NonNullable<MesaTrivia['emotear']>>((n) => anfitrion.emotear(n), []);
  const alEmote = useCallback<NonNullable<MesaTrivia['alEmote']>>((f) => anfitrion.alEmote(f), []);
  const mesa: MesaTrivia = {
    estado: vista.estado,
    yo: vista.estado.jugadores.some((j) => j.id === anfitrion.anfitrionId) ? anfitrion.anfitrionId : null,
    esAnfitrion: true,
    tiempo: () => anfitrion.tiempoAnfitrion(),
    alNegado,
    emotear,
    alEmote,
    iniciar: () => avisar(anfitrion.iniciar()),
    expulsar: (id) => anfitrion.expulsar(id),
    cerrarEntrada: (cerrada) => anfitrion.cerrarEntrada(cerrada),
    salir: () => ver(null),
    girar: (ronda) => avisar(anfitrion.girar(ronda)),
    elegir: (id, materia) => avisar(anfitrion.elegir(id, materia)),
    responder: (ronda, opcion) => avisar(anfitrion.responder(ronda, opcion)),
    quitar: (ronda) => avisar(anfitrion.quitar(ronda)),
    cambiarDeEquipo: (equipo) => avisar(anfitrion.cambiarDeEquipo(equipo)),
    sentarse: () => {},
    dirigir: {
      configurar: (opciones) => avisar(anfitrion.configurar(opciones)),
      mezclarEquipos: () => avisar(anfitrion.mezclarEquipos()),
      terminar: (id) => avisar(anfitrion.cerrarPartida(id)),
    },
  };
  return <Sala mesa={mesa} avisos={[]} qr={<Qr codigo={vista.estado.codigo} juego="trivia" />} />;
}

function Ajena({ cliente }: { cliente: Cliente }) {
  const [vista, poner] = useState(() => cliente.vista());
  useEffect(() => cliente.observar(poner), [cliente]);
  const alNegado = useCallback<MesaTrivia['alNegado']>((f) => cliente.alNegado((_accion, motivo) => f(motivo as Motivo)), [cliente]);
  const emotear = useCallback<NonNullable<MesaTrivia['emotear']>>((n) => cliente.emotear(n), [cliente]);
  const alEmote = useCallback<NonNullable<MesaTrivia['alEmote']>>((f) => cliente.alEmote(f), [cliente]);
  if (!vista.estado) return <p>Entrando…</p>;
  const mesa: MesaTrivia = {
    estado: vista.estado,
    yo: vista.jugadorId,
    esAnfitrion: false,
    tiempo: () => cliente.tiempoAnfitrion(),
    alNegado,
    emotear,
    alEmote,
    iniciar: () => {},
    expulsar: () => {},
    cerrarEntrada: () => {},
    salir: () => ver(null),
    girar: (ronda) => cliente.girar(ronda),
    elegir: (id, materia) => cliente.elegir(id, materia),
    responder: (ronda, opcion) => cliente.responder(ronda, opcion),
    quitar: (ronda) => cliente.quitar(ronda),
    cambiarDeEquipo: (equipo) => cliente.cambiarDeEquipo(equipo),
    sentarse: (apodo) => cliente.sentarse(apodo),
  };
  return <Sala mesa={mesa} avisos={[]} />;
}

function Formulario() {
  const { campos, pideApodo, resumen, opciones } = useCamposDeSala();
  return (
    <Crear
      ubicacion="PE"
      alCambiarUbicacion={() => {}}
      pideApodo={pideApodo}
      resumen={resumen}
      crear={async ({ apodo }) => {
        await crear(opciones, apodo);
        return anfitrion;
      }}
      alCrear={() => ver('dirige')}
      alVolver={() => {}}
    >
      {campos}
    </Crear>
  );
}

function Banco({ inicial }: { inicial: string }) {
  const [quien, poner] = useState<string | null>(inicial);
  ver = poner;
  if (quien === null) return <p>Fuera de la sala.</p>;
  if (quien === 'crear') return <Formulario />;
  if (quien === 'dirige') return <Propia />;
  return <Ajena key={quien} cliente={clientes[quien]!} />;
}

async function empezar() {
  const directo = !q.has('crear');
  if (directo) {
    const n = (clave: string, falta: number) => Number(q.get(clave) ?? falta);
    const tablero = q.has('tablero');
    await crear({ equipos: n('equipos', 0), meta: n('meta', DE_SIEMPRE.meta), segundos: n('segundos', DE_SIEMPRE.segundos) } as Opciones, tablero ? null : nombre(0));
    for (let i = tablero ? 0 : 1; i < n('personas', 4); i++) await api.entrar(nombre(i));
  }
  createRoot(document.getElementById('root')!).render(<Banco inicial={directo ? 'dirige' : 'crear'} />);
}

void empezar();
