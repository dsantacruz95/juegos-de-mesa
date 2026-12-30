// La cuenta, desde el lobby: quién eres, qué se guarda, salir y borrar.
import { useRef, useState } from 'react';
import { cerrarSesion, entrarConGoogle, observarCuenta, prepararEntrada, type Cuenta } from '../sala/firebase/sitio';
import { Confirmar } from './Confirmar';
import { CANAL_CUENTA, CUENTA_BORRADA } from './ConCuenta';
import { apodoSugerido, useCuenta } from './cuenta';
import { Foto } from './Foto';
import estilos from './MenuCuenta.module.css';
import { borrarMiCuenta, transporte } from './servicios';
import { hora } from './textos';
import type { SalaGuardada } from '../sala/transporte/tipos';

/** Lo que tardan las otras pestañas en soltar su sala, con la cuenta aún puesta. */
const SOLTAR_ANTES_MS = 500;

export async function salirDeLaCuenta(): Promise<void> {
  const canal = new BroadcastChannel(CANAL_CUENTA);
  canal.postMessage('soltar');
  canal.close();
  await new Promise((listo) => setTimeout(listo, SOLTAR_ANTES_MS));
  await cerrarSesion();
}

function preguntaDeSalir(sala: SalaGuardada | null): string {
  if (!sala) return '¿Cerrar sesión?';
  return sala.hasta === null
    ? `¿Cerrar sesión? Tu sala ${sala.codigo} está abierta en otra pestaña u otro equipo: si es en este navegador, quedará en pausa.`
    : `¿Cerrar sesión? Tu sala ${sala.codigo} queda guardada hasta las ${hora(sala.hasta)}. Para retomarla, entra con esta cuenta.`;
}

const quienEs = () =>
  new Promise<Cuenta | null>((listo) => {
    const dejar = observarCuenta((cuenta) => {
      listo(cuenta);
      queueMicrotask(dejar);
    });
  });

function marcarBorrada(si: boolean): void {
  try {
    if (si) sessionStorage.setItem(CUENTA_BORRADA, '1');
    else sessionStorage.removeItem(CUENTA_BORRADA);
  } catch {
    // Sin almacenamiento, no sale el aviso.
  }
}

export function MenuCuenta() {
  const cuenta = useCuenta();
  const ventana = useRef<HTMLDialogElement>(null);
  const [veces, abrirOtra] = useState(0);
  /** `entrar`: Google pide confirmar quién es antes de borrar. */
  const [paso, ponerPaso] = useState<'menu' | 'entrar' | 'listo_para_entrar' | 'borrando'>('menu');
  const [error, ponerError] = useState('');
  const [sala, ponerSala] = useState<SalaGuardada | null>(null);
  if (!cuenta) return null;
  const nombre = apodoSugerido(cuenta) || 'Tú';

  const abrir = () => {
    abrirOtra(veces + 1);
    ponerPaso('menu');
    ponerError('');
    ventana.current?.showModal();
    // Para avisar qué pasa con la sala al salir; si no se puede saber, se pregunta sin más.
    transporte.guardada().then(ponerSala, () => ponerSala(null));
  };

  const borrar = async () => {
    ponerPaso('borrando');
    ponerError('');
    marcarBorrada(true);
    try {
      await borrarMiCuenta();
    } catch (fallo) {
      marcarBorrada(false);
      if (fallo !== 'entrar_de_nuevo') {
        ponerPaso('menu');
        return ponerError('No pudimos borrar tu cuenta. Revisa tu internet e inténtalo otra vez.');
      }
      ponerPaso('entrar');
      prepararEntrada().then(
        () => ponerPaso('listo_para_entrar'),
        () => ponerError('No pudimos cargar la entrada de Google. Cierra y vuelve a abrir este menú.'),
      );
    }
  };

  const entrarYBorrar = () => {
    ponerError('');
    entrarConGoogle().then(
      async () => {
        // Con otra cuenta no se borra nada: la página empieza de nuevo con esa.
        if ((await quienEs())?.uid === cuenta.uid) await borrar();
      },
      () => ponerError('No se completó la entrada. Inténtalo otra vez.'),
    );
  };

  return (
    <>
      <button type="button" className={estilos.boton} aria-haspopup="dialog" aria-label={`Tu cuenta: ${nombre}`} onClick={abrir}>
        <Foto foto={cuenta.foto} nombre={cuenta.nombre} className="foto" />
        <span className={estilos.nombre}>{nombre}</span>
      </button>
      <dialog ref={ventana} className={`panel ${estilos.menu}`} aria-labelledby="tu-cuenta">
        <h2 id="tu-cuenta">Tu cuenta</h2>
        <p className={estilos.quien}>
          <Foto foto={cuenta.foto} nombre={cuenta.nombre} className="foto" />
          <span>{cuenta.nombre}</span>
        </p>
        <p className="suave">Guardamos tu nombre y tu foto de Google para que te reconozcan en la sala.</p>
        <div key={veces} className={estilos.acciones}>
          {paso === 'menu' && (
            <>
              <Confirmar etiqueta="Cerrar sesión" pregunta={preguntaDeSalir(sala)} alConfirmar={() => void salirDeLaCuenta()} />
              <Confirmar
                etiqueta="Borrar mi cuenta"
                pregunta="¿Borrar tu cuenta del juego? También se termina tu sala guardada."
                alConfirmar={() => void borrar()}
              />
            </>
          )}
          {(paso === 'entrar' || paso === 'listo_para_entrar') && (
            <>
              <p role="alert">Para borrarla, Google pide que entres otra vez con esta cuenta.</p>
              <button type="button" className="peligro" autoFocus disabled={paso === 'entrar'} onClick={entrarYBorrar}>
                Entrar con Google y borrar
              </button>
            </>
          )}
          {paso === 'borrando' && <p role="status">Borrando tu cuenta…</p>}
          {error && (
            <p className="alerta" role="alert">
              {error}
            </p>
          )}
          <button type="button" onClick={() => ventana.current?.close()}>
            Cerrar
          </button>
        </div>
      </dialog>
    </>
  );
}
