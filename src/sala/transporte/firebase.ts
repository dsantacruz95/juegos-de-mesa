// Salas sobre Realtime Database: cada invitado tiene con el anfitrión una bandeja privada por dirección.
import { get, onDisconnect, onValue, ref, remove, serverTimestamp, set, update, type Database } from 'firebase/database';
import { aleatorioHex } from '../codigo';
import { desfaseDelServidor, type Sesion } from '../firebase/sesion';
import { GUARDAR_MS } from '../nucleo/juego';
import type { Anfitrionaje, Enlace, FalloConexion, SalaEnPausa, Transport } from './tipos';

/** Ranuras por dirección: nadie puede acumular más mensajes sin leer. */
export const RANURAS = 32;
const PLAZO_MS = 20_000;
/** Las reglas admiten un enlace cada 2 s por identidad. */
const ENTRE_ENLACES_MS = 2_200;
const INTENTOS_ENLACE = 3;
/** Cuánto se espera a las demás pestañas antes de intentarlo de todos modos. */
const ESPERA_TURNO_MS = 10_000;
/** Y una sala cada 10 s. */
const INTENTOS_SALA = 6;
const ENTRE_SALAS_MS = 2_000;
const VACIADO_MS = 3_000;
const REUTILIZAR_MS = 86_400_000;

const esperar = (ms: number) => new Promise((listo) => setTimeout(listo, ms));
const ignorar = () => {};

/** Falla si la base no contesta: sin conexión, sus promesas pueden no terminar nunca. */
function conPlazo<T>(promesa: Promise<T>): Promise<T> {
  return new Promise((listo, fallo) => {
    const plazo = setTimeout(() => fallo('senalizacion_caida' satisfies FalloConexion), PLAZO_MS);
    promesa.then(listo, fallo).finally(() => clearTimeout(plazo));
  });
}

/**
 * Las pestañas de un mismo navegador comparten identidad y, con ella, el límite de enlaces: se turnan
 * para no rechazarse entre sí. Devuelve cómo ceder el turno.
 */
function turnoDeEnlace(uid: string, corte: AbortSignal): Promise<() => void> {
  const locks = globalThis.navigator?.locks;
  if (!locks) return Promise.resolve(ignorar);
  return new Promise((listo) => {
    const limite = AbortSignal.any([corte, AbortSignal.timeout(ESPERA_TURNO_MS)]);
    locks
      .request(`jdm:enlace:${uid}`, { signal: limite }, () => new Promise<void>((ceder) => listo(ceder)))
      .catch(() => listo(ignorar));
  });
}

type Ranuras = Record<number, { n: number; t: string } | undefined> | undefined;

/** Rutas de las bandejas de un enlace. */
const rutas = (codigo: string, uid: string, enlace: string) => ({
  subida: `haciaAnfitrion/${codigo}/${uid}/${enlace}`,
  bajada: `haciaInvitado/${codigo}/${uid}/${enlace}`,
});

/** Procesa siempre el último valor, fuera de la llamada que lo provocó: las escrituras locales avisan en el acto. */
function diferido<T>(procesar: (valor: T) => void): (valor: T) => void {
  let ultimo: T;
  let pendiente = false;
  return (valor) => {
    ultimo = valor;
    if (pendiente) return;
    pendiente = true;
    queueMicrotask(() => {
      pendiente = false;
      procesar(ultimo);
    });
  };
}

class Canal implements Enlace {
  cerrado = false;
  private n = 0;
  private esperado = 1;
  private recibir: ((texto: string) => void) | null = null;
  private cierre: (() => void) | null = null;
  private readonly pendientes: string[] = [];

  constructor(
    private readonly db: Database,
    readonly identidad: string,
    private readonly salida: string,
    private readonly entrada: string,
    private readonly despedir: (remoto: boolean) => void,
  ) {}

  enviar(texto: string): void {
    if (this.cerrado) return;
    const n = ++this.n;
    // Ranura ocupada, veto o sala caída: las reglas lo rechazan y el enlace se da por perdido.
    set(ref(this.db, `${this.salida}/m/${n % RANURAS}`), { n, t: texto }).catch(() => this.perder());
  }

  /** Entrega en orden lo que haya llegado y libera sus ranuras. */
  leer(ranuras: Ranuras): void {
    if (this.cerrado) return;
    const listos: string[] = [];
    const borrar: Record<string, null> = {};
    for (;;) {
      const ranura = this.esperado % RANURAS;
      const mensaje = ranuras?.[ranura];
      if (mensaje?.n !== this.esperado) break;
      listos.push(mensaje.t);
      borrar[`${this.entrada}/m/${ranura}`] = null;
      this.esperado++;
    }
    if (!listos.length) return;
    update(ref(this.db), borrar).catch(ignorar);
    for (const texto of listos) {
      if (this.cerrado) return;
      if (this.recibir) this.recibir(texto);
      else this.pendientes.push(texto);
    }
  }

  alRecibir(f: (texto: string) => void): void {
    this.recibir = f;
    for (const texto of this.pendientes.splice(0)) f(texto);
  }

  alCerrar(f: () => void): void {
    this.cierre = f;
  }

  cerrar(): void {
    if (this.cerrado) return;
    this.cerrado = true;
    this.despedir(false);
  }

  /** El cierre viene de fuera. */
  perder(remoto = false): void {
    if (this.cerrado) return;
    this.cerrado = true;
    this.despedir(remoto);
    this.cierre?.();
  }
}

/** Resuelve cuando hay conexión con el servidor. */
function conectado(db: Database, corte?: AbortSignal): Promise<void> {
  return new Promise((listo, fallo) => {
    const plazo = setTimeout(() => terminar(() => fallo('senalizacion_caida' satisfies FalloConexion)), PLAZO_MS);
    const abortar = () => terminar(() => fallo('senalizacion_caida' satisfies FalloConexion));
    let dejar: (() => void) | null = null;
    let hecho = false;
    const terminar = (fin: () => void) => {
      if (hecho) return;
      hecho = true;
      clearTimeout(plazo);
      corte?.removeEventListener('abort', abortar);
      dejar?.();
      fin();
    };
    corte?.addEventListener('abort', abortar);
    dejar = onValue(ref(db, '.info/connected'), (s) => {
      if (s.val() === true) terminar(listo);
    });
    if (hecho) dejar();
  });
}

export function crearTransporteFirebase(sesion: () => Promise<Sesion>): Transport {
  const entrar = async (corte?: AbortSignal) => {
    const actual = await sesion().catch(() => {
      throw 'senalizacion_caida' satisfies FalloConexion;
    });
    await conectado(actual.db, corte);
    return actual;
  };
  return {
    abrir: async (codigo) => abrir(await entrar(), codigo),
    unirse: (codigo, corte) => {
      // El corte manda también mientras se espera al servidor.
      return new Promise<Enlace>((listo, fallo) => {
        if (corte.aborted) return fallo('sin_conexion' satisfies FalloConexion);
        let conServicio = false;
        const limite = new AbortController();
        const abortar = () => {
          limite.abort();
          fallo((conServicio ? 'sin_conexion' : 'senalizacion_caida') satisfies FalloConexion);
        };
        const plazo = setTimeout(abortar, PLAZO_MS);
        corte.addEventListener('abort', abortar);
        entrar(limite.signal)
          .then((actual) => {
            conServicio = true;
            return unirse(actual, codigo, limite.signal);
          })
          .then(
            (canal) => (limite.signal.aborted ? canal.cerrar() : listo(canal)),
            fallo,
          )
          .finally(() => {
            clearTimeout(plazo);
            corte.removeEventListener('abort', abortar);
          });
      });
    },
  };
}

// --- Anfitrión ---

async function crearSala({ db, uid }: Sesion, codigo: string): Promise<void> {
  const desfase = desfaseDelServidor(db);
  for (let intento = 1; ; intento++) {
    const previa = (await get(ref(db, `salas/${codigo}`))).val() as { caida?: number } | null;
    // También si es propia: dos pestañas no deben compartir un código.
    if (previa && !(previa.caida !== undefined && previa.caida < Date.now() + desfase.leer() - REUTILIZAR_MS)) {
      desfase.soltar();
      throw 'codigo_ocupado' satisfies FalloConexion;
    }
    try {
      await update(ref(db), {
        [`salas/${codigo}`]: { anfitrion: uid, creada: serverTimestamp() },
        [`limites/${uid}/sala`]: { t: serverTimestamp(), c: codigo },
      });
      desfase.soltar();
      return;
    } catch {
      if (intento === INTENTOS_SALA) {
        desfase.soltar();
        throw 'senalizacion_caida' satisfies FalloConexion;
      }
      await esperar(ENTRE_SALAS_MS);
    }
  }
}

async function abrir(sesion: Sesion, codigo: string): Promise<Anfitrionaje> {
  const { db, uid } = sesion;

  const canales = new Map<string, Canal>();
  const descartados = new Set<string>();
  const vetadas = new Set<string>();
  const dejar: (() => void)[] = [];
  let alConectar: ((e: Enlace) => void) | null = null;
  let alSenal: ((activa: boolean) => void) | null = null;
  let activa = true;
  let cerrado = false;
  /** Sube con cada corte: lo empezado en una conexión anterior se abandona. */
  let conexion = 0;
  let volviendo: number | null = null;
  let reintento: ReturnType<typeof setTimeout> | undefined;

  const bandejas = () => ({ [`haciaAnfitrion/${codigo}`]: null, [`haciaInvitado/${codigo}`]: null });
  const deLaSala = () => [`haciaAnfitrion/${codigo}`, `haciaInvitado/${codigo}`, `lobby/${codigo}`, `vetados/${codigo}`];

  /** Solo valen una vez: hay que registrarlos en cada conexión. */
  const registrar = () =>
    Promise.all([
      onDisconnect(ref(db, `salas/${codigo}/caida`)).set(serverTimestamp()),
      ...deLaSala().map((ruta) => onDisconnect(ref(db, ruta)).remove()),
    ]);

  const preparar = async () => {
    await crearSala(sesion, codigo);
    // Restos de una sala anterior con el mismo código.
    await update(ref(db), { ...bandejas(), [`lobby/${codigo}`]: null, [`vetados/${codigo}`]: null });
    await registrar();
  };
  try {
    await conPlazo(preparar());
  } catch (fallo) {
    // Si llegó a crearse, queda como caída y no como una sala viva sin nadie.
    if (fallo === 'senalizacion_caida') set(ref(db, `salas/${codigo}/caida`), serverTimestamp()).catch(ignorar);
    throw fallo;
  }

  const despedir = (clave: string, uidInvitado: string, enlace: string) => (remoto: boolean) => {
    const { subida, bajada } = rutas(codigo, uidInvitado, enlace);
    canales.delete(clave);
    descartados.add(clave);
    // `fin` va detrás del último mensaje, y necesita que el enlace aún exista.
    if (!remoto) set(ref(db, `${bajada}/fin`), true).catch(ignorar);
    remove(ref(db, subida)).catch(ignorar);
    setTimeout(() => remove(ref(db, bajada)).catch(ignorar), VACIADO_MS);
  };

  type Arbol = Record<string, Record<string, { abierto?: number; m?: Ranuras }>> | null;
  const atender = diferido((arbol: Arbol) => {
    if (cerrado || !activa) return;
    const vistos = new Set<string>();
    for (const [invitado, enlaces] of Object.entries(arbol ?? {})) {
      for (const [enlace, datos] of Object.entries(enlaces)) {
        const clave = `${invitado}/${enlace}`;
        vistos.add(clave);
        let canal = canales.get(clave);
        if (!canal) {
          if (!datos.abierto || descartados.has(clave)) continue;
          const { subida, bajada } = rutas(codigo, invitado, enlace);
          canal = new Canal(db, invitado, bajada, subida, despedir(clave, invitado, enlace));
          canales.set(clave, canal);
          alConectar?.(canal);
        }
        canal.leer(datos.m);
      }
    }
    for (const [clave, canal] of canales) if (!vistos.has(clave)) canal.perder(true);
  });

  const senal = (valor: boolean) => {
    if (valor === activa) return;
    activa = valor;
    alSenal?.(valor);
  };

  /** Tras un corte: se recupera la sala si sigue siendo nuestra. Los enlaces viejos ya no sirven. */
  const volver = async () => {
    const esta = conexion;
    if (volviendo === esta || cerrado) return;
    volviendo = esta;
    const vigente = () => esta === conexion && !cerrado;
    const paso = async <T>(promesa: Promise<T>): Promise<T> => {
      const valor = await conPlazo(promesa);
      if (!vigente()) throw new Error('intento abandonado');
      return valor;
    };
    try {
      if ((await paso(get(ref(db, `salas/${codigo}/anfitrion`)))).val() !== uid) return;
      for (const canal of canales.values()) canal.perder(true);
      await paso(update(ref(db), bandejas()));
      await paso(registrar());
      if (vetadas.size) {
        await paso(set(ref(db, `vetados/${codigo}`), Object.fromEntries([...vetadas].map((v) => [v, true]))));
      }
      await paso(remove(ref(db, `salas/${codigo}/caida`)));
      senal(true);
    } catch {
      // Tras otro corte lo reintenta la siguiente conexión; si esta sigue en pie, hay que insistir aquí.
      if (vigente()) reintento = setTimeout(() => void volver(), ENTRE_SALAS_MS);
    } finally {
      if (volviendo === esta) volviendo = null;
    }
  };

  /** Las dos horas iguales dicen que se cerró a propósito. */
  const cierre = () => ({ creada: serverTimestamp(), caida: serverTimestamp() });

  dejar.push(
    onValue(ref(db, `haciaAnfitrion/${codigo}`), (s) => atender(s.val() as Arbol), ignorar),
    onValue(ref(db, '.info/connected'), (s) => {
      if (cerrado) return;
      if (s.val() === true) {
        if (!activa) void volver();
        return;
      }
      conexion++;
      clearTimeout(reintento);
      senal(false);
      // Se pausa en el acto: nadie debe perder su turno porque el anfitrión se quedó sin red.
      for (const canal of canales.values()) canal.perder(true);
    }),
    // El servidor puede notar un corte viejo cuando ya se ha vuelto.
    onValue(ref(db, `salas/${codigo}/caida`), (s) => {
      if (!s.exists() || !activa) return;
      // Antes de soltar los enlaces: así el juego sabe a quién tiene que esperar.
      senal(false);
      void volver();
    }, ignorar),
  );

  return {
    alConectar: (f) => (alConectar = f),
    alCambiarSenal: (f) => (alSenal = f),
    vetar: (identidad) => {
      vetadas.add(identidad);
      set(ref(db, `vetados/${codigo}/${identidad}`), true).catch(ignorar);
    },
    marcarCierre: () => {
      if (cerrado) return;
      // Un solo mensaje, que el servidor cumple aunque de la página no salga nada más.
      onDisconnect(ref(db, `salas/${codigo}`)).update(cierre()).catch(ignorar);
    },
    cerrar: () => {
      if (cerrado) return;
      cerrado = true;
      clearTimeout(reintento);
      for (const salir of dejar) salir();
      for (const canal of canales.values()) canal.cerrar();
      remove(ref(db, `lobby/${codigo}`)).catch(ignorar);
      remove(ref(db, `vetados/${codigo}`)).catch(ignorar);
      const sala = ref(db, `salas/${codigo}`);
      update(sala, cierre()).catch(ignorar);
      // Un corte viejo que el servidor note ahora separaría las horas: mientras la página viva, se rehacen.
      // Las dos llegan de a una: se miran cuando ya se asentaron.
      let repaso: ReturnType<typeof setTimeout> | undefined;
      onValue(sala, (s) => {
        const actual = s.val() as Sala | null;
        clearTimeout(repaso);
        if (actual?.anfitrion !== uid || actual.caida === actual.creada) return;
        repaso = setTimeout(() => update(sala, cierre()).catch(ignorar), VACIADO_MS / 10);
      }, ignorar);
      setTimeout(() => {
        update(ref(db), bandejas()).catch(ignorar);
        for (const ruta of [`salas/${codigo}`, ...deLaSala()]) onDisconnect(ref(db, ruta)).cancel().catch(ignorar);
      }, VACIADO_MS);
    },
  };
}

// --- Invitado ---

interface Sala {
  anfitrion: string;
  creada: number;
  caida?: number;
}

/** Por qué no se puede entrar a una sala caída: se cerró, venció o su anfitrión salió un momento. */
function sinAnfitrion(db: Database, { creada, caida }: Sala): FalloConexion | SalaEnPausa {
  const desfase = desfaseDelServidor(db);
  const pausadaHace = Math.max(0, Date.now() + desfase.leer() - caida!);
  desfase.soltar();
  return caida === creada || pausadaHace >= GUARDAR_MS ? 'sala_inexistente' : { pausadaHace };
}

async function unirse({ db, uid }: Sesion, codigo: string, corte: AbortSignal): Promise<Canal> {
  const enlace = aleatorioHex(8);
  const { subida, bajada } = rutas(codigo, uid, enlace);
  const limpiar = [subida, bajada];

  for (let intento = 1; ; intento++) {
    const sala = (await get(ref(db, `salas/${codigo}`))).val() as Sala | null;
    if (!sala) throw 'sala_inexistente' satisfies FalloConexion;
    if (sala.caida !== undefined) throw sinAnfitrion(db, sala);
    if (corte.aborted) throw 'sin_conexion' satisfies FalloConexion;
    await Promise.all(limpiar.map((ruta) => onDisconnect(ref(db, ruta)).remove()));
    const ceder = await turnoDeEnlace(uid, corte);
    try {
      await update(ref(db), {
        [`${subida}/abierto`]: serverTimestamp(),
        [`limites/${uid}/enlace`]: { t: serverTimestamp(), r: `${codigo}/${enlace}` },
      });
      // La siguiente pestaña espera a que el límite vuelva a admitir un enlace.
      setTimeout(ceder, ENTRE_ENLACES_MS);
      return escuchar(db, uid, codigo, sala.anfitrion, subida, bajada);
    } catch {
      ceder();
      // Rechazo repetido con la sala viva: o es el límite de ritmo, o esta identidad está vetada.
      if (intento === INTENTOS_ENLACE) throw 'vetado' satisfies FalloConexion;
      await esperar(ENTRE_ENLACES_MS);
    }
  }
}

function escuchar(
  db: Database,
  uid: string,
  codigo: string,
  anfitrion: string,
  subida: string,
  bajada: string,
): Canal {
  const dejar: (() => void)[] = [];
  const canal = new Canal(db, uid, subida, bajada, () => {
    for (const salir of dejar.splice(0)) salir();
    for (const ruta of [subida, bajada]) {
      remove(ref(db, ruta))
        .then(() => onDisconnect(ref(db, ruta)).cancel())
        .catch(ignorar);
    }
  });

  // Todo pasa por la misma cola, para leer el último mensaje antes de notar el cierre.
  const enOrden = (f: () => void) => queueMicrotask(f);
  let huboConexion = false;
  dejar.push(
    onValue(ref(db, bajada), (s) => {
      const datos = s.val() as { m?: Ranuras; fin?: boolean } | null;
      enOrden(() => {
        canal.leer(datos?.m);
        if (datos?.fin) canal.perder(true);
      });
    }, () => canal.perder(true)),
    onValue(ref(db, `salas/${codigo}`), (s) => {
      const sala = s.val() as { anfitrion: string; caida?: number } | null;
      if (!sala || sala.anfitrion !== anfitrion || sala.caida !== undefined) enOrden(() => canal.perder(true));
    }, () => canal.perder(true)),
    onValue(ref(db, '.info/connected'), (s) => {
      if (s.val() === true) huboConexion = true;
      // Sin conexión, el servidor ya borra las bandejas: hay que abrir otro enlace.
      else if (huboConexion) enOrden(() => canal.perder(true));
    }),
  );
  return canal;
}
