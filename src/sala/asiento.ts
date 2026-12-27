// Asiento guardado para volver a una sala. La clave nunca se guarda.
export interface Asiento {
  apodo: string;
  secreto: string;
}

type Almacen = Pick<Storage, 'getItem' | 'setItem' | 'removeItem' | 'key' | 'length'>;

export interface Almacenes {
  /** Sobrevive a una recarga: se vuelve sin preguntar. */
  pestana: Almacen;
  /** Sobrevive al cierre de la pestaña: se ofrece volver. */
  equipo: Almacen;
}

const PREFIJO = 'jdm:zas:';
export const CADUCA_MS = 86_400_000;

// Con el almacenamiento bloqueado hasta nombrarlo falla: cada acceso va protegido.
const delNavegador: Almacenes = {
  get pestana() {
    return sessionStorage;
  },
  get equipo() {
    return localStorage;
  },
};

function intentar<T>(f: () => T, siFalla: T): T {
  try {
    return f();
  } catch {
    return siFalla;
  }
}

function leer(almacen: () => Almacen, clave: string, ahora: number): Asiento | null {
  return intentar(() => {
    const dato = JSON.parse(almacen().getItem(clave) ?? 'null');
    if (typeof dato?.apodo !== 'string' || !/^[0-9a-f]{32}$/.test(dato.secreto)) return null;
    return ahora - dato.ts > CADUCA_MS ? null : { apodo: dato.apodo, secreto: dato.secreto };
  }, null);
}

export function leerAsiento(codigo: string, almacenes = delNavegador, ahora = Date.now()) {
  return {
    deEstaPestana: leer(() => almacenes.pestana, PREFIJO + codigo, ahora),
    guardado: leer(() => almacenes.equipo, PREFIJO + codigo, ahora),
  };
}

export function guardarAsiento(codigo: string, asiento: Asiento, almacenes = delNavegador, ahora = Date.now()): void {
  const texto = JSON.stringify({ apodo: asiento.apodo, secreto: asiento.secreto, ts: ahora });
  intentar(() => almacenes.pestana.setItem(PREFIJO + codigo, texto), undefined);
  // Mirar desde otra pestaña no debe pisar el asiento de quien juega en este equipo.
  if (!asiento.apodo && leer(() => almacenes.equipo, PREFIJO + codigo, ahora)?.apodo) return;
  intentar(() => {
    const equipo = almacenes.equipo;
    // De paso se borran los de más de un día.
    const claves = Array.from({ length: equipo.length }, (_, i) => equipo.key(i));
    for (const clave of claves) {
      if (clave?.startsWith(PREFIJO) && !leer(() => equipo, clave, ahora)) equipo.removeItem(clave);
    }
    equipo.setItem(PREFIJO + codigo, texto);
  }, undefined);
}

/** Con `soloPestana` una recarga ya no vuelve sola, pero aún se puede volver al asiento. */
export function olvidarAsiento(codigo: string, soloPestana = false, almacenes = delNavegador): void {
  const { deEstaPestana, guardado } = leerAsiento(codigo, almacenes);
  intentar(() => almacenes.pestana.removeItem(PREFIJO + codigo), undefined);
  // El guardado puede ser el de otra pestaña.
  if (soloPestana || (deEstaPestana && guardado && deEstaPestana.secreto !== guardado.secreto)) return;
  intentar(() => almacenes.equipo.removeItem(PREFIJO + codigo), undefined);
}
