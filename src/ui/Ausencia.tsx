// Lo que se ve mientras una sala espera a alguien que salió.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ESPERA_MS, type JugadorDeSala } from '../sala/nucleo/juego';
import estilos from './Ausencia.module.css';
import { useLatido } from './ganchos';

/** La frase con lo que queda. Al lector de pantalla se le dice al empezar y en el último minuto, no cada segundo. */
export function Cuenta({ frase, quedan }: { frase: string; quedan: () => number }) {
  useLatido(250);
  // El tope evita mostrar de más por el margen de error del reloj estimado.
  const s = Math.max(0, Math.ceil(Math.min(ESPERA_MS, quedan()) / 1000));
  const ultimo = s <= 60;
  const [anuncio, anunciar] = useState('');
  // Se llena después de montar: una región que nace con texto no siempre se lee.
  useEffect(() => {
    anunciar(`${frase}: ${ultimo ? 'queda menos de un minuto' : `quedan ${Math.ceil(s / 60)} minutos`}.`);
  }, [frase, ultimo]);
  return (
    <>
      {frase}:{' '}
      <span className={estilos.reloj}>
        {Math.floor(s / 60)}:{String(s % 60).padStart(2, '0')}
      </span>
      <span className="oculto" role="status">
        {anuncio}
      </span>
    </>
  );
}

/** Para quien entró: quien dirige salió y la sala lo espera. */
export function Salio({ nombre, hasta, alSalir }: { nombre: string; hasta: number; alSalir: () => void }) {
  return (
    <div className={`alerta ${estilos.aviso}`}>
      <span>
        <Cuenta frase={`${nombre} salió un momento. La sala espera`} quedan={() => hasta - Date.now()} />
      </span>
      <button type="button" onClick={alSalir}>
        Salir
      </button>
    </div>
  );
}

const enLista = new Intl.ListFormat('es', { type: 'conjunction' });

/** Para quien dirige: volvió y todavía no llegan todos. */
export function Faltan({ jugadores, alSeguir }: { jugadores: readonly JugadorDeSala[]; alSeguir: () => void }) {
  const aviso = useRef<HTMLDivElement>(null);
  // Al quitarse el aviso, por el botón o porque llegaron todos, el foco pasa al título en vez de perderse.
  useLayoutEffect(
    () => () => {
      const foco = document.activeElement;
      if (foco !== document.body && !aviso.current?.contains(foco)) return;
      const titulo = document.querySelector<HTMLElement>('main h1');
      if (!titulo) return;
      titulo.tabIndex = -1;
      titulo.focus();
    },
    [],
  );
  return (
    <div ref={aviso} className={`alerta ${estilos.aviso}`}>
      <span role="alert">
        Esperando a que {jugadores.length === 1 ? 'vuelva' : 'vuelvan'} {enLista.format(jugadores.map((j) => j.apodo))}
      </span>
      <button type="button" onClick={alSeguir}>
        Seguir sin esperar
      </button>
    </div>
  );
}
