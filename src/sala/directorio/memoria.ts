import { aValor, leerAnuncios } from './esquema';
import type { AnuncioSala, Directorio, EstadoServicio, Publicacion } from './tipos';

export class DirectorioMemoria implements Directorio {
  private readonly anuncios = new Map<string, ReturnType<typeof aValor> & { ts: number }>();
  private readonly observadores = new Set<() => void>();
  private servicio: EstadoServicio = 'activo';

  observar(f: (salas: AnuncioSala[], servicio: EstadoServicio) => void): () => void {
    const emitir = () => f(leerAnuncios(Object.fromEntries(this.anuncios), Date.now()), this.servicio);
    this.observadores.add(emitir);
    emitir();
    return () => this.observadores.delete(emitir);
  }

  publicar(inicial: AnuncioSala): Publicacion {
    const { codigo } = inicial;
    let aviso: ((visible: boolean) => void) | null = null;
    const escribir = (a: AnuncioSala) => {
      this.anuncios.set(codigo, { ...aValor(a), ts: Date.now() });
      this.avisar();
      aviso?.(this.servicio === 'activo');
    };
    escribir(inicial);
    return {
      actualizar: escribir,
      retirar: () => {
        this.anuncios.delete(codigo);
        this.avisar();
      },
      abandonar: () => {},
      alCambiar: (f) => {
        aviso = f;
        f(this.servicio === 'activo');
      },
    };
  }

  caer(): void {
    this.servicio = 'caido';
    this.avisar();
  }

  private avisar(): void {
    for (const observador of this.observadores) observador();
  }
}
