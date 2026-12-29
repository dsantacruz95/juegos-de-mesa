// El final de Ludo y de Ocho locos con datos fijos: `&parejas`, `&invitado` y `&gente=2..8`.
// Los apodos son los más largos que se aceptan: es donde se rompe una pantalla.
import { BASE, META, type Color } from '../../src/juegos/ludo/motor';
import { Final as FinalLudo } from '../../src/juegos/ludo/ui/Final';
import type { MesaLudo } from '../../src/juegos/ludo/ui/Sala';
import { Definiciones } from '../../src/juegos/ocho-locos/arte/Definiciones';
import type { CartaId } from '../../src/juegos/ocho-locos/motor';
import { Final as FinalOcho } from '../../src/juegos/ocho-locos/ui/Final';
import type { MesaOcho } from '../../src/juegos/ocho-locos/ui/mesa';

const q = new URLSearchParams(location.search);
const parejas = q.has('parejas');
const nada = () => {};
const APODOS = ['Ana', 'WWWWWWWWWWWWWWWW', 'Maximiliano Wong', 'Dani', 'MMMMMMMMMMMMMMMM', 'Fito', 'Mª José de la W.', 'Hugo'];
const jugadores = (cuantos: number) => APODOS.slice(0, cuantos).map((apodo, i) => ({ id: `j${i}`, apodo, conectado: true }));
const comun = (yo: string) => ({
  yo,
  esAnfitrion: !q.has('invitado'),
  tiempo: Date.now,
  alNegado: () => nada,
  emotear: () => true,
  alEmote: () => nada,
  iniciar: nada,
  expulsar: nada,
  cerrarEntrada: nada,
  salir: nada,
});
const sala = { codigo: 'K7PQ2M', titulo: 'Los viernes', ubicacion: 'PE', conClave: false, enLobby: true, entradaAbierta: true, anfitrionId: 'j0', fotos: {} };
// Quien mira la pantalla: el anfitrión, que ganó, o un invitado que quedó último.
const yo = (ultimo: number) => (q.has('invitado') ? `j${ultimo}` : 'j0');

function Ludo() {
  const modo = parejas ? 'parejas' : 'todos';
  const orden: Color[] = parejas ? [0, 2, 1, 3] : [0, 1, 2, 3];
  const fichas = [[META, META], [META, 30], [40, META], [BASE, BASE]];
  const mesa = {
    ...comun(yo(3)),
    tirar: nada,
    mover: nada,
    volvi: nada,
    tomarColor: nada,
    ...(!q.has('invitado') && { dirigir: { acomodar: nada, cambiarOpciones: nada } }),
    estado: {
      ...sala,
      hora: Date.now(),
      opciones: { modo, largo: 'rapido', segundos: 15 },
      jugadores: jugadores(4).map((j, color) => ({ ...j, color })),
      partida: {
        fase: 'finPartida',
        modo,
        largo: 'rapido',
        turno: null,
        orden,
        puestos: jugadores(4).map((j, color) => ({ jugadorId: j.id, apodo: j.apodo, color, fichas: fichas[color], vencidos: 0 })),
      },
      sucesos: [{ id: 90, t: Date.now(), tipo: 'gana', orden }],
    },
  } as unknown as MesaLudo;
  return <FinalLudo mesa={mesa} orden={orden} alertas={null} celebrar={false} />;
}

function Ocho() {
  const gente = jugadores(Number(q.get('gente') ?? 8));
  const ganadores = parejas ? ['j0', `j${gente.length / 2}`] : ['j0'];
  const tienen = [0, 5, 1, 24, 3, 9, 14, 2];
  const manos = Object.fromEntries(gente.map((j, i) => [j.id, Array.from({ length: tienen[i]! }, (_, k) => ((i * 13 + k) % 104) as CartaId)]));
  const mesa = {
    ...comun(yo(gente.length - 1)),
    jugar: nada,
    robar: nada,
    pasar: nada,
    gritar: nada,
    acusar: nada,
    mezclar: nada,
    sentarse: nada,
    estado: {
      ...sala,
      quietoEn: null,
      opciones: { parejas, acumular: true, hastaQueSalga: false, segundos: 30 },
      jugadores: gente,
      marcador: { j0: 4, j2: 1, j5: 3 },
      partida: {
        fase: 'finPartida',
        puestos: gente.map((j, i) => ({ id: j.id, cartas: tienen[i]! })),
        turno: null,
        sentido: 1,
        color: 'cian',
        castigo: 0,
        ventanas: [],
        ganadores,
        mazo: 20,
        descarte: { arriba: [27, 9, 61, 55, 29], total: 26 },
        manos,
      },
      mano: [],
      robada: null,
      grite: false,
      sucesos: [{ id: 90, tipo: 'gana', ganadores, por: 'sin_cartas' }],
    },
  } as unknown as MesaOcho;
  return (
    <>
      <Definiciones />
      <FinalOcho mesa={mesa} alertas={null} />
    </>
  );
}

export const FINALES: Record<string, () => React.ReactNode> = { ludo: () => <Ludo />, ocholocos: () => <Ocho /> };
