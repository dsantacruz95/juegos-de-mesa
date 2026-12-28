import {
  limitToLast,
  onValue,
  orderByChild,
  query,
  ref,
  remove,
  serverTimestamp,
  set,
} from 'firebase/database';
import { desfaseDelServidor, type Sesion } from '../firebase/sesion';
import { aValor, leerAnuncios, MAX_ANUNCIOS, type EstadoDeSala } from './esquema';
import type { AnuncioSala, Directorio, EstadoServicio, Publicacion } from './tipos';

export const ENTRE_ENVIOS_MS = 5_000;
/** El anuncio sigue ahí si quien dirige se corta, y sin renovar caduca: así la sala se ve en pausa unos 4 minutos. */
export const RENOVAR_MS = 60_000;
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
      const seguidas = new Map<string, { estado: EstadoDeSala; dejar: () => void }>();
      let seguir: ((codigo: string) => void) | null = null;
      const emitir = () => {
        if (detenido) return;
        const ahora = Date.now() + desfase();
        // Una escucha por cada sala vigente. Va antes de pintar: su primer valor puede llegar en el acto.
        const vigentes = new Set(leerAnuncios(valor, ahora).map((s) => s.codigo));
        for (const codigo of vigentes) if (!seguidas.has(codigo)) seguir?.(codigo);
        for (const [codigo, sala] of seguidas) {
          if (vigentes.has(codigo)) continue;
          sala.dejar();
          seguidas.delete(codigo);
        }
        f(leerAnuncios(valor, ahora, (codigo) => seguidas.get(codigo)?.estado ?? 'activa'), servicio);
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
        seguir = (codigo) => {
          const sala = { estado: 'activa' as EstadoDeSala, dejar: () => {} };
          seguidas.set(codigo, sala);
          sala.dejar = onValue(
            ref(db, `salas/${codigo}`),
            (s) => {
              const estado = s.child('cerrada').exists() ? 'cerrada' : s.child('caida').exists() ? 'pausa' : 'activa';
              if (estado === sala.estado) return;
              sala.estado = estado;
              emitir();
            },
            ignorar,
          );
        };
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
        for (const sala of seguidas.values()) sala.dejar();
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
        // Mientras la sala está en pausa las reglas no admiten el anuncio: al levantarse, se renueva.
        const deCaida = onValue(ref(db, `salas/${inicial.codigo}/caida`), (s) => {
          if (!s.exists() && caida) {
            pendiente = true;
            enviado = 0;
          }
          caida = s.exists();
        }, ignorar);
        const deConexion = onValue(ref(db, '.info/connected'), (s) => {
          if (s.val() === true) {
            // Pudo caducar mientras no había conexión.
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
          if (!retirado) soltar();
        },
        alCambiar: (f) => {
          aviso = f;
          if (visible !== null) f(visible);
        },
      };
    },
  };
}
