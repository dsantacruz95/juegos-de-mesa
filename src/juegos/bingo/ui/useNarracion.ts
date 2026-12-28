// Lo que pasa, en palabras y con sonido: el aviso en pantalla y lo que oye el lector. Solo la bolilla actual.
import { useEffect, useRef, useState } from 'react';
import { casillasDe, completa } from '../motor/figuras';
import type { MesaBingo } from './Sala';
import * as sonido from './sonido';
import { contarSuceso, NEGADOS, nombreDe } from './textos';

const AVISO_MS = 4_000;
/** Lo que tarda el bombo en soltar la bolilla. */
const SALE_MS = 700;

export function useNarracion(mesa: MesaBingo) {
  const { estado, yo } = mesa;
  const { partida, mia, sucesos, objetivo } = estado;
  const [aviso, ponerAviso] = useState('');
  const [voz, ponerVoz] = useState('');
  const jugando = partida?.fase === 'jugando';
  const clave = jugando && partida.bolilla !== null ? `${partida.id}:${partida.van}` : '';
  const marcas = jugando ? (mia?.marcas ?? 0) : 0;
  const errores = jugando ? (mia?.castigo?.errores ?? 0) : 0;
  const lista = jugando && !!mia && completa(mia.marcas, objetivo.casillas);
  // Al entrar o reconectar no se repite lo que ya pasó.
  const visto = useRef({ suceso: sucesos.at(-1)?.id ?? 0, clave, marcas, errores, lista, cartilla: mia?.cartilla.id });

  useEffect(
    () =>
      mesa.alNegado((motivo) => {
        ponerAviso(NEGADOS[motivo]);
        ponerVoz(NEGADOS[motivo]);
      }),
    [mesa.alNegado],
  );

  useEffect(() => {
    if (!aviso) return;
    const id = setTimeout(() => ponerAviso(''), AVISO_MS);
    return () => clearTimeout(id);
  }, [aviso]);

  useEffect(() => {
    const antes = visto.current;
    const dicho: string[] = [];
    const nuevos = sucesos.filter((s) => s.id > antes.suceso);
    for (const suceso of nuevos) {
      const texto = contarSuceso(suceso, estado, yo);
      dicho.push(texto);
      if (suceso.tipo !== 'empieza') ponerAviso(texto);
      if (suceso.tipo === 'canta') sonido.cantan();
      if (suceso.tipo === 'rechazado') sonido.rechazado();
      if (suceso.tipo === 'gana') sonido.bingo();
    }
    if (clave && clave !== antes.clave) {
      dicho.push(`Salió ${nombreDe(partida!.bolilla!)}`);
      ponerAviso('');
      if (mesa.cantador) setTimeout(sonido.bolilla, SALE_MS);
      else sonido.bolilla();
    }
    const otra = mia?.cartilla.id !== antes.cartilla;
    const puestas = casillasDe(marcas & ~antes.marcas);
    if (!otra && puestas.length) {
      dicho.push(...puestas.map((i) => `Marcaste ${nombreDe(mia!.cartilla.numeros[i]!)}`));
      sonido.marcar();
    }
    if (errores > antes.errores) {
      const { numero, hasta } = mia!.castigo!;
      dicho.push(`El ${numero} no ha salido. Espera ${Math.max(1, Math.ceil((hasta - mesa.tiempo()) / 1000))} segundos`);
      sonido.castigo();
    }
    if (lista && !antes.lista) {
      dicho.push('Completaste la figura: canta BINGO');
      sonido.figura();
    }
    if (otra && mia && antes.cartilla !== undefined) dicho.push(`Tienes la cartilla número ${mia.cartilla.id}`);
    visto.current = { suceso: sucesos.at(-1)?.id ?? antes.suceso, clave, marcas, errores, lista, cartilla: mia?.cartilla.id };
    if (dicho.length) ponerVoz(`${dicho.join('. ')}.`);
  }, [sucesos.at(-1)?.id, clave, marcas, errores, lista, mia?.cartilla.id]);

  return { aviso, voz };
}
