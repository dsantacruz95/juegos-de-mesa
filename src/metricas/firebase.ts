import { get, ref, remove, serverTimestamp, set, update } from 'firebase/database';
import type { Sesion } from '../sala/firebase/sesion';
import type { Metricas } from './contar';

export function crearMetricasFirebase(sesion: () => Promise<Sesion>): Metricas {
  const en = async (ruta: string) => ref((await sesion()).db, ruta);
  return {
    enVivo: async (codigo, sala) => set(await en(`metricas/ahora/${codigo}`), { ...sala, ts: serverTimestamp() }),
    retirar: async (codigo) => remove(await en(`metricas/ahora/${codigo}`)),
    fichaDe: async (codigo) => (await get(await en(`metricas/ahora/${codigo}/p`))).val(),
    // La marca de la cuenta va en la misma escritura: las reglas admiten una ficha cada 20 s.
    abrir: async (id, ficha) => {
      const { db, uid } = await sesion();
      await update(ref(db), {
        [`metricas/partidas/${id}`]: { ...ficha, i: serverTimestamp() },
        [`limites/${uid}/ficha`]: { t: serverTimestamp(), r: id },
      });
    },
    cerrar: async (id) => set(await en(`metricas/partidas/${id}/f`), serverTimestamp()),
  };
}
