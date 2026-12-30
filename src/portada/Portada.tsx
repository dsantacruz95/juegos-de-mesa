import { useEffect, useState, type CSSProperties } from 'react';
import { PUBLICADOS } from '../catalogo';
import { Logo } from '../ui/viti/Logo';
import estilos from './Portada.module.css';

/** La cara de cada juego, ya dibujada: la portada no carga sus pantallas. `-feliz` al pasar por encima. */
const DIBUJOS = import.meta.glob<string>('./personajes/*.svg', { eager: true, query: '?url&no-inline', import: 'default' });
const dibujo = (nombre: string) => DIBUJOS[`./personajes/${nombre}.svg`];

/** Lo que dura la risa al tocar a Viti. */
const RISA_MS = 1_600;

function Viti() {
  const [risas, reir] = useState(0);
  const [tocado, tocar] = useState(false);
  const [encima, pasar] = useState(false);
  useEffect(() => {
    if (!risas) return;
    tocar(true);
    const id = setTimeout(() => tocar(false), RISA_MS);
    return () => clearTimeout(id);
  }, [risas]);
  return (
    <div className={estilos.marca}>
      <h1>
        <Logo riendo={tocado || encima} />
      </h1>
      <button
        type="button"
        className={estilos.viti}
        aria-label="Hacer reír a Viti"
        onClick={() => reir(risas + 1)}
        onPointerEnter={(e) => e.pointerType === 'mouse' && pasar(true)}
        onPointerLeave={() => pasar(false)}
      />
    </div>
  );
}

const ESTRELLA = Array.from({ length: 32 }, (_, i) => {
  const a = (i * Math.PI) / 16;
  const r = i % 2 ? 41 : 50;
  return `${(50 + r * Math.sin(a)).toFixed(1)} ${(50 - r * Math.cos(a)).toFixed(1)}`;
}).join('L');

function Estallido({ clase, grande, chico }: { clase: string; grande: string; chico: string }) {
  return (
    <div className={`${estilos.estallido} ${clase}`}>
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <path d={`M${ESTRELLA}Z`} />
      </svg>
      <p>
        <b>{grande}</b> {chico}
      </p>
    </div>
  );
}

export function Portada() {
  return (
    <main className={estilos.portada}>
      <div className={estilos.rayos} aria-hidden="true">
        <i />
      </div>
      <header className={estilos.cartel}>
        <Viti />
        <Estallido clase={estilos.cuantos!} grande={String(PUBLICADOS.length)} chico="juegos" />
        <Estallido clase={estilos.donde!} grande="Juntos" chico="o a distancia" />
        <p className={estilos.lema}>Juegos en familia, sin picones.</p>
        <p className={estilos.aviso}>Sin instalar nada. Las salas piden entrar con Google.</p>
      </header>
      <ul className={estilos.catalogo}>
        {PUBLICADOS.map((juego) => (
          <li key={juego.id} style={{ '--tono': juego.tono } as CSSProperties}>
            <div className={estilos.juego}>
              <span className={estilos.foto} style={{ viewTransitionName: `emblema-${juego.id}` }} aria-hidden="true">
                <span className={estilos.quien}>
                  <img src={dibujo(juego.id)} alt="" />
                  {dibujo(`${juego.id}-feliz`) && <img className={estilos.feliz} src={dibujo(`${juego.id}-feliz`)} alt="" />}
                </span>
              </span>
              <span className={estilos.texto}>
                <h2>{juego.nombre}</h2>
                <span className={estilos.dice}>
                  {juego.lema}
                </span>
                <span className={estilos.jugadores}>
                  {juego.jugadores}
                </span>
              </span>
              {/* Toda la tarjeta lleva al juego. */}
              <a className={estilos.jugar} href={juego.ruta} aria-label={`Jugar a ${juego.nombre}`} />
            </div>
          </li>
        ))}
      </ul>
      <footer className={estilos.pie}>
        <a href="./privacidad/">Privacidad</a>
      </footer>
    </main>
  );
}
