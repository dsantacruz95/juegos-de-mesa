import { lazy, Suspense, useEffect, useState } from 'react';
import { crearAnfitrion, type Anfitrion } from '../../../sala/anfitrion';
import { leerAsiento } from '../../../sala/asiento';
import { Cliente } from '../../../sala/cliente';
import { normalizarCodigo } from '../../../sala/codigo';
import { anunciar } from '../../../sala/publicacion';
import type { Ubicacion } from '../../../sala/ubicacion';
import { Crear } from '../../../ui/Crear';
import { Entrar } from '../../../ui/Entrar';
import { Lobby } from '../../../ui/Lobby';
import type { Avisos } from '../../../ui/mesa';
import { SalaAjena } from '../../../ui/SalaAjena';
import { SalaPropia } from '../../../ui/SalaPropia';
import { apodoDelSalto, saltoA } from '../../../ui/salto';
import { directorio, transporte } from '../../../ui/servicios';
import { guardarUbicacion, leerUbicacion } from '../../../ui/ubicacionElegida';
import { CATEGORIAS } from '../categorias';
import { Ayuda } from './Ayuda';
import type { Mesa as MesaZas } from './mesa';
import { Sala } from './Sala';
import { NEGADOS, ZAS } from './textos';

const Selector = lazy(() => import('../mesa/Selector').then((m) => ({ default: m.Selector })));
const Mesa = lazy(() => import('../mesa/Mesa').then((m) => ({ default: m.Mesa })));

export type Pantalla =
  | { tipo: 'modos' }
  | { tipo: 'mesa' }
  | { tipo: 'lobby' }
  | { tipo: 'crear' }
  | { tipo: 'entrar'; codigo: string | null }
  | { tipo: 'propia'; anfitrion: Anfitrion }
  | { tipo: 'ajena'; cliente: Cliente; codigo: string; apodo: string };

const codigoDelEnlace = () => normalizarCodigo(new URLSearchParams(location.hash.slice(1)).get('sala') ?? '');

/** Cada modo tiene su dirección, para que recargar no saque de él. Sin ninguna se elige en el selector. */
const MODOS = { '#modos': 'modos', '#mesa': 'mesa', '#salas': 'lobby' } as const;
const modoDelEnlace = () => MODOS[location.hash as keyof typeof MODOS] ?? null;

const cambiarHash = (hash: string) => history.replaceState(null, '', location.pathname + location.search + hash);
const ponerEnlace = (codigo: string | null) => cambiarHash(codigo ? `#sala=${codigo}` : '#salas');

function unirse(codigo: string, apodo: string, secreto?: string): Pantalla {
  ponerEnlace(codigo);
  return { tipo: 'ajena', codigo, apodo, cliente: new Cliente({ transport: transporte, codigo, apodo, secreto }) };
}

/** Se llama una sola vez, fuera de React: puede abrir una conexión. */
export function pantallaInicial(): Pantalla {
  const modo = modoDelEnlace();
  if (modo) return { tipo: modo };
  const codigo = codigoDelEnlace();
  if (!codigo) return { tipo: 'modos' };
  // Tras una recarga se vuelve solo al mismo asiento.
  const asiento = leerAsiento(codigo).deEstaPestana;
  if (asiento) return unirse(codigo, asiento.apodo, asiento.secreto);
  // Quien viene de la otra página ya escribió su apodo.
  const apodo = apodoDelSalto();
  return apodo ? unirse(codigo, apodo) : { tipo: 'entrar', codigo };
}

// En ¡Zas! todos juegan: `yo` nunca es null.
const pintar = (mesa: Omit<MesaZas, 'yo'> & { yo: string | null }, avisos: Avisos) => (
  <Sala mesa={{ ...mesa, yo: mesa.yo! }} avisos={avisos} />
);

export function Zas({ inicial }: { inicial: Pantalla }) {
  const [pantalla, poner] = useState(inicial);
  const [ubicacion, ponerUbicacion] = useState(leerUbicacion);

  // Un enlace de sala pegado en esta misma pestaña.
  useEffect(() => {
    const alCambiar = () => {
      const codigo = codigoDelEnlace();
      // Dentro de una sala no se sale por tocar la dirección.
      const libre =
        pantalla.tipo === 'ajena' ? pantalla.cliente.vista().situacion === 'terminado' : pantalla.tipo !== 'propia';
      const modo = modoDelEnlace();
      if (codigo && libre) poner({ tipo: 'entrar', codigo });
      else if (modo && libre) poner({ tipo: modo });
    };
    window.addEventListener('hashchange', alCambiar);
    return () => window.removeEventListener('hashchange', alCambiar);
  }, [pantalla]);

  const cambiarUbicacion = (nueva: Ubicacion) => {
    guardarUbicacion(nueva);
    ponerUbicacion(nueva);
  };
  const irA = (nueva: Pantalla) => {
    if (nueva.tipo === 'lobby' || nueva.tipo === 'crear' || nueva.tipo === 'entrar') ponerEnlace(nueva.tipo === 'entrar' ? nueva.codigo : null);
    if (nueva.tipo === 'modos' || nueva.tipo === 'mesa') cambiarHash(`#${nueva.tipo}`);
    poner(nueva);
  };
  const alLobby = () => irA({ tipo: 'lobby' });
  const alCrear = () => irA({ tipo: 'crear' });

  switch (pantalla.tipo) {
    case 'modos':
      return (
        <Suspense>
          <Selector alElegir={(modo) => irA({ tipo: modo === 'mesa' ? 'mesa' : 'lobby' })} />
        </Suspense>
      );
    case 'mesa':
      return (
        <Suspense>
          <Mesa alSalir={() => irA({ tipo: 'modos' })} />
        </Suspense>
      );
    case 'lobby':
      return (
        <Lobby
          juego="zas"
          antes={
            <p>
              <a href="#modos">← Cambiar modo</a>
            </p>
          }
          ayuda={<Ayuda />}
          ubicacion={ubicacion}
          alCambiarUbicacion={cambiarUbicacion}
          alCrear={alCrear}
          alEntrar={(codigo) => irA({ tipo: 'entrar', codigo })}
        />
      );
    case 'crear':
      return (
        <Crear
          ubicacion={ubicacion}
          alCambiarUbicacion={cambiarUbicacion}
          crear={(datos) =>
            crearAnfitrion({ transport: transporte, categorias: CATEGORIAS, ...datos, apodo: datos.apodo! })
          }
          alCrear={(anfitrion) => irA({ tipo: 'propia', anfitrion })}
          alVolver={alLobby}
        />
      );
    case 'entrar':
      return (
        <Entrar
          key={pantalla.codigo}
          codigo={pantalla.codigo}
          alEntrar={(codigo, apodo, secreto) => irA(unirse(codigo, apodo, secreto))}
          alVolver={alLobby}
        />
      );
    case 'propia': {
      const { anfitrion } = pantalla;
      return (
        <SalaPropia
          anfitrion={anfitrion}
          anunciar={() => anunciar(anfitrion, directorio)}
          jugadas={(avisar) => ({
            jugar: (turnoId: number, palabra: string) => avisar(anfitrion.jugar(turnoId, palabra)),
            impugnar: (jugadaId: number) => avisar(anfitrion.impugnar(jugadaId)),
            votar: (votoId: number, vale: boolean) => avisar(anfitrion.votar(votoId, vale)),
            detener: () => avisar(anfitrion.detener()),
          })}
          negados={NEGADOS}
          pintar={pintar}
          alSalir={alLobby}
        />
      );
    }
    case 'ajena': {
      const { cliente } = pantalla;
      return (
        <SalaAjena
          key={cliente.secreto}
          cliente={cliente}
          codigo={pantalla.codigo}
          cupo={ZAS.cupo}
          jugadas={() => ({
            jugar: (turnoId: number, palabra: string) => cliente.jugar(turnoId, palabra),
            impugnar: (jugadaId: number) => cliente.impugnar(jugadaId),
            votar: (votoId: number, vale: boolean) => cliente.votar(votoId, vale),
          })}
          pintar={pintar}
          alOtroJuego={saltoA('zas', pantalla.codigo, pantalla.apodo)}
          alSalir={alLobby}
          alReintentar={(codigo) => irA({ tipo: 'entrar', codigo })}
          alCrear={alCrear}
        />
      );
    }
  }
}
