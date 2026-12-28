// Banco de las pantallas de BINGO: motor y red de verdad sobre la red en memoria, en una sola pestaña.
// Se ve una pantalla a la vez; las demás personas se mueven desde `window.banco`. Solo lo sirve Vite en desarrollo.
// Parámetros: crear (empieza en el formulario) · juega · figura=r · jugadores=2 · anchos · verdana · semilla=1
import { useCallback, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '../../src/estilos/base.css';
import { FIGURAS, objetivoDe, type Objetivo } from '../../src/juegos/bingo/motor';
import { crearAnfitrion, type Anfitrion } from '../../src/juegos/bingo/red/anfitrion';
import { Cliente } from '../../src/juegos/bingo/red/cliente';
import { jugadasAjenas, jugadasPropias, NEGADOS, pintar, useCamposDeSala, type MesaBingo } from '../../src/juegos/bingo/ui/Bingo';
import { Qr } from '../../src/juegos/bichos/ui/Qr';
import { RedMemoria } from '../../src/sala/transporte/memoria';
import { Crear } from '../../src/ui/Crear';

const q = new URLSearchParams(location.search);
if (q.has('verdana')) document.body.style.fontFamily = 'Verdana, sans-serif';

const NOMBRES = ['Ana', 'Beto', 'Caro', 'Dani', 'Eli', 'Fito', 'Gabi', 'Hugo', 'Inés', 'Juan', 'Kike', 'Lola', 'Mary', 'Nico', 'Olga', 'Pepe', 'Rosa', 'Susi', 'Tito', 'Vale'];
const nombre = (i: number) => (q.has('anchos') ? `WWWWWWWWWWWWWW${String(i).padStart(2, '0')}` : NOMBRES[i]!);

let semilla = Number(q.get('semilla') ?? 1);
let forzado: number | null = null;
const azar = () => {
  if (forzado !== null) {
    const valor = forzado;
    forzado = null;
    return valor;
  }
  semilla = (semilla + 0x6d2b79f5) | 0;
  let t = Math.imul(semilla ^ (semilla >>> 15), 1 | semilla);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const red = new RedMemoria({ retraso: () => 40 });
const clientes: Record<string, Cliente> = {};
let anfitrion: Anfitrion;
let ver: (quien: string | null) => void = () => {};

const espera = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function hasta(vale: () => unknown) {
  for (let i = 0; i < 400; i++) {
    if (vale()) return;
    await espera(25);
  }
  throw new Error('El banco no llegó a lo esperado');
}

async function crear(objetivo: Objetivo, apodo: string | null) {
  anfitrion = await crearAnfitrion({ transport: red.transporte(), objetivo, apodo, titulo: 'Bingo de los viernes', ubicacion: 'PE', enLobby: true, azar });
}

const estado = () => anfitrion.vista().estado;
const cartillaDe = (quien: string) => (quien === 'cantador' ? estado().mia : clientes[quien]!.vista().estado!.mia)!;

const api = {
  /** Entra alguien; sin apodo solo mira. */
  async entrar(apodo: string, mirar = false) {
    const cliente = new Cliente({ transport: red.transporte(), codigo: anfitrion.codigo, apodo: mirar ? '' : apodo, mirar });
    clientes[apodo] = cliente;
    await hasta(() => cliente.vista().situacion === 'dentro');
    await espera(100);
  },
  ver: (quien: string) => ver(quien),
  iniciar: () => anfitrion.iniciar(),
  /** Saca esa bolilla, o una al azar, cuando ya se puede. */
  async sacar(numero?: number) {
    await hasta(() => anfitrion.cabina().sacarDesde <= anfitrion.tiempoAnfitrion());
    const { salidas } = anfitrion.cabina();
    if (numero !== undefined) {
      if (salidas.includes(numero)) return;
      const quedan = Array.from({ length: 75 }, (_, i) => i + 1).filter((n) => !salidas.includes(n));
      forzado = (quedan.indexOf(numero) + 0.5) / quedan.length;
    }
    const negado = anfitrion.sacar(estado().partida!.id, salidas.length);
    if (negado) throw new Error(negado);
    await espera(100);
  },
  cartilla: (quien: string) => cartillaDe(quien).cartilla.numeros,
  /** Los números de su cartilla que pide la figura. */
  pedidos(quien: string) {
    const { casillas } = estado().objetivo;
    return cartillaDe(quien).cartilla.numeros.filter((_, i) => casillas & (1 << i));
  },
  async marcar(quien: string, numero: number) {
    const id = estado().partida!.id;
    if (quien === 'cantador') anfitrion.marcar(id, numero);
    else clientes[quien]!.marcar(id, numero);
    await espera(150);
  },
  async cantar(quien: string) {
    const id = estado().partida!.id;
    if (quien === 'cantador') anfitrion.cantar(id);
    else clientes[quien]!.cantar(id);
    await espera(150);
  },
  /** Saca los de la figura y los marca: queda listo para cantar. */
  async completar(quien: string) {
    for (const n of api.pedidos(quien)) {
      await api.sacar(n);
      await api.marcar(quien, n);
    }
  },
  salidas: () => [...anfitrion.cabina().salidas],
  /** El cantador acepta el primero de la cola. */
  aceptar: () => void anfitrion.resolver(anfitrion.cabina().cola[0]!.canto, true),
  estado,
};
export type Banco = typeof api;
Object.assign(window, { banco: api });

/** La misma función en cada render, como la de las salas. */
function useAlNegado(alNegado: MesaBingo['alNegado']) {
  return useCallback(alNegado, []);
}

function Propia() {
  const [vista, poner] = useState(() => anfitrion.vista());
  const oyentes = useRef(new Set<(motivo: keyof typeof NEGADOS) => void>());
  useEffect(() => anfitrion.observar(poner), []);
  const avisar = (motivo: keyof typeof NEGADOS | null) => motivo && oyentes.current.forEach((f) => f(motivo));
  const alNegado = useAlNegado((f) => {
    oyentes.current.add(f);
    return () => void oyentes.current.delete(f);
  });
  const mesa: MesaBingo = {
    ...jugadasPropias(anfitrion, avisar),
    estado: vista.estado,
    yo: vista.estado.jugadores.some((j) => j.id === anfitrion.anfitrionId) ? anfitrion.anfitrionId : null,
    esAnfitrion: true,
    tiempo: () => anfitrion.tiempoAnfitrion(),
    alNegado,
    iniciar: () => void anfitrion.iniciar(),
    expulsar: (id) => anfitrion.expulsar(id),
    cerrarEntrada: (cerrada) => anfitrion.cerrarEntrada(cerrada),
    salir: () => ver(null),
  };
  return pintar(mesa, [], <Qr codigo={vista.estado.codigo} />);
}

function Ajena({ cliente }: { cliente: Cliente }) {
  const [vista, poner] = useState(() => cliente.vista());
  useEffect(() => cliente.observar(poner), [cliente]);
  const alNegado = useAlNegado((f) => {
    const dejar = cliente.alNegado((_accion, motivo) => f(motivo));
    return () => void dejar();
  });
  if (!vista.estado) return <p>Entrando…</p>;
  const mesa: MesaBingo = {
    ...jugadasAjenas(cliente),
    estado: vista.estado,
    yo: vista.jugadorId,
    esAnfitrion: false,
    tiempo: () => cliente.tiempoAnfitrion(),
    alNegado,
    iniciar: () => {},
    expulsar: () => {},
    cerrarEntrada: () => {},
    salir: () => ver(null),
  };
  return pintar(mesa, []);
}

function Formulario() {
  const { campos, pideApodo, validar, objetivo } = useCamposDeSala();
  return (
    <Crear
      ubicacion="PE"
      alCambiarUbicacion={() => {}}
      pideApodo={pideApodo}
      validar={validar}
      crear={async ({ apodo }) => {
        await crear(objetivo!, apodo);
        return anfitrion;
      }}
      alCrear={() => ver('cantador')}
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
  if (quien === 'cantador') return <Propia />;
  return <Ajena key={quien} cliente={clientes[quien]!} />;
}

async function empezar() {
  const directo = !q.has('crear');
  if (directo) {
    const figura = (q.get('figura') ?? 'l') as keyof typeof FIGURAS;
    await crear(objetivoDe(figura), q.has('juega') ? (q.has('anchos') ? nombre(19) : 'Cantador') : null);
    const cuantos = Number(q.get('jugadores') ?? 2);
    for (let i = 0; i < cuantos; i++) await api.entrar(nombre(i));
  }
  createRoot(document.getElementById('root')!).render(<Banco inicial={directo ? 'cantador' : 'crear'} />);
}

void empezar();
