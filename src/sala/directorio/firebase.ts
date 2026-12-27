import {
  limitToLast,
  onDisconnect,
  onValue,
  orderByChild,
  query,
  ref,
  remove,
  serverTimestamp,
  set,
} from 'firebase/database';
import { desfaseDelServidor, type Sesion } from '../firebase/sesion';
import { aValor, leerAnuncios, MAX_ANUNCIOS } from './esquema';
import type { AnuncioSala, Directorio, EstadoServicio, Publicacion } from './tipos';

export const ENTRE_ENVIOS_MS = 5_000;
export const RENOVAR_MS = 120_000;
export const SIN_RESPUESTA_MS = 5_000;
/** Cada cuánto se vuelve a filtrar para ocultar lo que nadie renovó. */
const REVISAR_MS = 30_000;
const REINTENTAR_SESION_MS = 5_000;
const PULSO_MS = 500;
const ignorar = () => {};

export function crearDirectorioFirebase(sesion: () => Promise<Sesion>): Directorio {
  return {
    observar(f) {
      const dejar: (() => void)[] = [];
      let detenido = false;
      let valor: unknown = null;
      let servicio: EstadoServicio = 'conectando';
      let desfase = () => 0;
      const emitir = () => {
        if (!detenido) f(leerAnuncios(valor, Date.now() + desfase()), servicio);
      };
      const caer = () => {
        servicio = 'caido';
        emitir();
      };
      const plazo = setTimeout(caer, SIN_RESPUESTA_MS);
      const revisar = setInterval(emitir, REVISAR_MS);
      emitir();

      let reintento: ReturnType<typeof setTimeout> | undefined;
      const escuchar = ({ db }: Sesion) => {
        if (detenido) return;
        const reloj = desfaseDelServidor(db);
        desfase = reloj.leer;
        dejar.push(reloj.soltar);
        let huboConexion = false;
        dejar.push(
          onValue(
            query(ref(db, 'lobby'), orderByChild('ts'), limitToLast(MAX_ANUNCIOS)),
            (s) => {
              clearTimeout(plazo);
              valor = s.val();
              servicio = 'activo';
              emitir();
            },
            () => {
              clearTimeout(plazo);
              caer();
            },
          ),
          onValue(ref(db, '.info/connected'), (s) => {
            if (s.val() === true) {
              // Sin cambios en la lista no llega otro valor al volver.
              if (huboConexion && servicio === 'caido') {
                servicio = 'activo';
                emitir();
              }
              huboConexion = true;
            } else if (huboConexion) caer();
          }),
        );
      };
      // Sin sesión el lobby no se queda caído: se vuelve a intentar.
      const arrancar = () => {
        sesion().then(escuchar, () => {
          if (detenido) return;
          clearTimeout(plazo);
          caer();
          reintento = setTimeout(arrancar, REINTENTAR_SESION_MS);
        });
      };
      arrancar();

      return () => {
        detenido = true;
        clearTimeout(plazo);
        clearTimeout(reintento);
        clearInterval(revisar);
        for (const salir of dejar) salir();
      };
    },

    /** Solo lo admite la base si esta sesión es la anfitriona de la sala. */
    publicar(inicial): Publicacion {
      const ruta = `lobby/${inicial.codigo}`;
      let actual: AnuncioSala = inicial;
      let pendiente = true;
      let enviado = 0;
      let retirado = false;
      let visible: boolean | null = null;
      let aviso: ((visible: boolean) => void) | null = null;
      let escribir: (() => void) | null = null;
      const dejar: (() => void)[] = [];

      const avisar = (valor: boolean) => {
        if (retirado || valor === visible) return;
        visible = valor;
        aviso?.(valor);
      };
      const soltar = () => {
        retirado = true;
        clearInterval(pulso);
        for (const salir of dejar) salir();
      };
      const revisar = () => {
        const espera = Date.now() - enviado;
        if (pendiente ? espera >= ENTRE_ENVIOS_MS : espera >= RENOVAR_MS) escribir?.();
      };
      const pulso = setInterval(revisar, PULSO_MS);

      sesion().then(({ db }) => {
        if (retirado) return;
        escribir = () => {
          pendiente = false;
          enviado = Date.now();
          onDisconnect(ref(db, ruta)).remove().catch(ignorar);
          set(ref(db, ruta), { ...aValor(actual), ts: serverTimestamp() }).then(
            () => avisar(true),
            () => {
              pendiente = true;
              avisar(false);
            },
          );
        };
        let conexion: boolean | null = null;
        let caida = false;
        // Si el servidor nota tarde un corte viejo, marca la caída y borra el anuncio: al levantarse, se repone.
        const deCaida = onValue(ref(db, `salas/${inicial.codigo}/caida`), (s) => {
          if (!s.exists() && caida) {
            pendiente = true;
            enviado = 0;
          }
          caida = s.exists();
        }, ignorar);
        const deConexion = onValue(ref(db, '.info/connected'), (s) => {
          if (s.val() === true) {
            // Al caer, el servidor borró el anuncio: se vuelve a poner.
            if (conexion === false) {
              pendiente = true;
              enviado = 0;
            }
            conexion = true;
          } else if (conexion) {
            conexion = false;
            avisar(false);
          }
        });
        dejar.push(deCaida, deConexion);
        escribir();
      }, () => avisar(false));

      return {
        actualizar: (a) => {
          if (JSON.stringify(aValor(a)) === JSON.stringify(aValor(actual))) return;
          actual = a;
          pendiente = true;
          revisar();
        },
        retirar: () => {
          if (retirado) return;
          soltar();
          sesion().then(({ db }) => remove(ref(db, ruta)).catch(ignorar), ignorar);
        },
        abandonar: () => {
          if (retirado) return;
          soltar();
          // Si esta página se corta, no debe llevarse el anuncio de quien dirige.
          sesion().then(({ db }) => onDisconnect(ref(db, ruta)).cancel().catch(ignorar), ignorar);
        },
        alCambiar: (f) => {
          aviso = f;
          if (visible !== null) f(visible);
        },
      };
    },
  };
}
