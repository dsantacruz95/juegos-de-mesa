// La lista del lobby: se reordena como mucho cada 5 s y nunca mientras se está usando.
import { useEffect, useRef, useState } from 'react';
import { juegoDe } from '../catalogo';
import type { AnuncioSala, EstadoServicio } from '../sala/directorio/tipos';
import { ordenarSalas, type Ubicacion } from '../sala/ubicacion';
import { directorio, soltarConexion, recuperarConexion } from './servicios';

const ENTRE_ORDENES_MS = 5_000;
/** Oculto este tiempo, el lobby deja libre su conexión: Firebase admite pocas a la vez. */
const SOLTAR_MS = 60_000;

export function useSalas(mia: Ubicacion, enUso: () => boolean) {
  const [{ salas, servicio }, poner] = useState<{ salas: AnuncioSala[]; servicio: EstadoServicio }>({
    salas: [],
    servicio: 'conectando',
  });
  const orden = useRef<{ codigos: string[]; mia: Ubicacion; hecho: number }>({ codigos: [], mia, hecho: 0 });
  const [, repintar] = useState(0);

  // Oculto, el lobby deja de escuchar enseguida y suelta la conexión al minuto.
  useEffect(() => {
    let dejar: (() => void) | null = null;
    let soltar: ReturnType<typeof setTimeout> | undefined;
    let suelta = false;
    const recuperar = () => {
      clearTimeout(soltar);
      soltar = undefined;
      if (suelta) recuperarConexion();
      suelta = false;
    };
    const revisar = () => {
      if (document.visibilityState === 'hidden') {
        dejar?.();
        dejar = null;
        soltar ??= setTimeout(() => {
          suelta = true;
          soltarConexion();
        }, SOLTAR_MS);
      } else {
        recuperar();
        dejar ??= directorio.observar((lista, estado) => poner({ salas: lista, servicio: estado }));
      }
    };
    revisar();
    const latido = setInterval(() => repintar((n) => n + 1), ENTRE_ORDENES_MS);
    document.addEventListener('visibilitychange', revisar);
    return () => {
      document.removeEventListener('visibilitychange', revisar);
      clearInterval(latido);
      dejar?.();
      // Salir del lobby es para abrir o entrar a una sala: la conexión tiene que estar.
      recuperar();
    };
  }, []);

  const previo = orden.current;
  const toca = previo.codigos.length === 0 || previo.mia !== mia || Date.now() - previo.hecho >= ENTRE_ORDENES_MS;
  if (toca && (previo.mia !== mia || !enUso())) {
    orden.current = { codigos: ordenarSalas(salas, mia, (s) => juegoDe(s.juego ?? 'zas').cupo).map((s) => s.codigo), mia, hecho: Date.now() };
  }
  const { codigos } = orden.current;
  const porCodigo = new Map(salas.map((s) => [s.codigo, s]));
  // Las que llegaron después del último orden van al final.
  const enOrden = [...codigos, ...salas.map((s) => s.codigo).filter((c) => !codigos.includes(c))].flatMap(
    (codigo) => porCodigo.get(codigo) ?? [],
  );
  return { salas: enOrden, servicio };
}
