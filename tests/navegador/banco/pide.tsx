// La pantalla de quien espera en un juego que pregunta antes de pasar el mando, con un invitado de mentira.
import { createRoot } from 'react-dom/client';
import '../../../src/estilos/base.css';
import type { ClienteDeSala, VistaDeCliente } from '../../../src/sala/nucleo/cliente';
import { Foto } from '../../../src/ui/Foto';
import type { TiposDeSala } from '../../../src/ui/mesa';
import { SalaAjena } from '../../../src/ui/SalaAjena';

const vista = {
  situacion: 'reconectando',
  jugadorId: 'b',
  estado: {
    codigo: 'ABCDEF',
    anfitrionId: 'a',
    jugadores: [
      { id: 'a', apodo: 'Ana', conectado: false },
      { id: 'b', apodo: 'Beto', conectado: true },
    ],
    partida: { fase: 'turno' },
    sucesos: [],
    fotos: {},
    quietoEn: null,
  },
  rechazo: null,
  fin: null,
  fallo: null,
  ausenteDesde: Date.now() - 6_000,
  puedeDirigir: true,
  anfitrion: null,
} as unknown as VistaDeCliente<TiposDeSala>;

const cliente = {
  id: 'banco',
  vista: () => vista,
  observar: (f: (v: typeof vista) => void) => (f(vista), () => {}),
  alNegado: () => () => {},
  alVolver: () => {},
  salir: () => {},
  dirigir: async () => void (document.body.dataset.aceptado = String(Number(document.body.dataset.aceptado ?? 0) + 1)),
} as unknown as ClienteDeSala<TiposDeSala>;

const nada = () => {};

createRoot(document.getElementById('raiz')!).render(
  <>
    <SalaAjena
      cliente={cliente}
      codigo="ABCDEF"
      cupo={20}
      jugadas={() => ({})}
      pintar={(_mesa, avisos) => (
        <main>
          <h1>Partida</h1>
          {avisos}
        </main>
      )}
      propia={{ anunciar: () => nada, jugadas: () => ({}), negados: {} }}
      pide={{ pregunta: (nombre) => `${nombre} salió. ¿Quieres cantar tú?`, si: 'Cantar yo' }}
      alRelevada={nada}
      alDirigir={nada}
      alVolverASala={nada}
      alSalir={nada}
      alReintentar={nada}
      alCrear={nada}
    />
    {/* Una foto que no es de Google no se pide: queda la inicial. */}
    <Foto foto="https://rastreador.example/foto.png" nombre="Zoe" className="foto" />
  </>,
);
