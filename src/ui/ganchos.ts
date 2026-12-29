import { useEffect, useState, useSyncExternalStore } from 'react';

/** Vuelve a pintar cada `ms`, para las cuentas regresivas. */
export function useLatido(ms: number): void {
  const [, poner] = useState(0);
  useEffect(() => {
    const id = setInterval(() => poner((n) => n + 1), ms);
    return () => clearInterval(id);
  }, [ms]);
}

export function useMedia(consulta: string): boolean {
  return useSyncExternalStore(
    (avisar) => {
      const lista = matchMedia(consulta);
      lista.addEventListener('change', avisar);
      return () => lista.removeEventListener('change', avisar);
    },
    () => matchMedia(consulta).matches,
    // Las pruebas pintan sin navegador.
    () => false,
  );
}

/** Un número que avanza cada `ms` y se queda quieto con la pestaña oculta o `parado`. */
export function useTurno(ms: number, parado = false, inicial = 0) {
  const [turno, poner] = useState(inicial);
  useEffect(() => {
    if (parado) return;
    const id = setInterval(() => document.hidden || poner((n) => n + 1), ms);
    return () => clearInterval(id);
  }, [ms, parado]);
  return [turno, poner] as const;
}

/** Con poco alto visible (teclado abierto) la partida pasa a modo compacto. */
export function useVistaCompacta(limite = 480): boolean {
  const medir = () => (window.visualViewport?.height ?? window.innerHeight) < limite;
  const [compacta, poner] = useState(medir);
  useEffect(() => {
    const vista = window.visualViewport;
    const alCambiar = () => {
      // Para navegadores que no encogen la página al abrir el teclado.
      const estilo = document.documentElement.style;
      estilo.setProperty('--alto-visible', `${vista?.height ?? window.innerHeight}px`);
      estilo.setProperty('--desde-arriba', `${vista?.offsetTop ?? 0}px`);
      poner(medir());
    };
    alCambiar();
    const fuente = vista ?? window;
    fuente.addEventListener('resize', alCambiar);
    vista?.addEventListener('scroll', alCambiar);
    return () => {
      fuente.removeEventListener('resize', alCambiar);
      vista?.removeEventListener('scroll', alCambiar);
    };
  }, []);
  return compacta;
}

/** Evita que la pantalla se apague durante la partida, donde el navegador lo permita. */
export function useDespierto(activo: boolean): void {
  useEffect(() => {
    if (!activo || !('wakeLock' in navigator)) return;
    let bloqueo: WakeLockSentinel | null = null;
    let soltado = false;
    const pedir = () => {
      if (document.visibilityState !== 'visible') return;
      navigator.wakeLock.request('screen').then(
        (nuevo) => (soltado ? void nuevo.release() : (bloqueo = nuevo)),
        () => {},
      );
    };
    pedir();
    // El sistema lo suelta al ocultar la pestaña.
    document.addEventListener('visibilitychange', pedir);
    return () => {
      soltado = true;
      document.removeEventListener('visibilitychange', pedir);
      void bloqueo?.release();
    };
  }, [activo]);
}
