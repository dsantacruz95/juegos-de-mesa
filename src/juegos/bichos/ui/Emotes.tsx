// Los emotes de BICHOS sobre la pieza común: su lista, dónde anclar las burbujas y qué no tapar.
import type { ReactNode } from 'react';
import { ConEmotes as ConEmotesComun, type ListaDeEmotes } from '../../../ui/emotes/Emotes';
import { CARAS, FRASES } from './listaDeEmotes';
import type { MesaBichos } from './Sala';
import * as sonido from './sonido';
import { apodoDe } from './textos';

export { BotonEmotes, hayPopover } from '../../../ui/emotes/Emotes';

const LISTA: ListaDeEmotes = {
  caras: CARAS.map((cara) => ({ ...cara, dibujo: `bx-emote-${cara.dibujo}` })),
  frases: FRASES,
  // La misma clave de `listaDeEmotes.ts`: quien ya los silenció los sigue teniendo así.
  silencio: 'bichos-sin-emotes',
  sonar: (esCara) => sonido.emote(esCara),
  lugares: (id) => [`[data-ancla="${CSS.escape(`cuerpo:${id}`)}"]`],
  noTapar: 'ul[aria-label="Tu mano"]',
};

export function ConEmotes({ mesa, children }: { mesa: MesaBichos; children: ReactNode }) {
  return (
    <ConEmotesComun mesa={mesa} lista={LISTA} apodoDe={(id) => apodoDe(mesa.estado, id)}>
      {children}
    </ConEmotesComun>
  );
}
