const MUESTRAS = 8;

/** Estima la diferencia con el reloj del anfitrión usando la ida y vuelta más corta. */
export class RelojRemoto {
  private muestras: { idaYVuelta: number; diferencia: number }[] = [];

  muestra(enviado: number, ahoraAnfitrion: number, recibido: number): void {
    this.muestras.push({ idaYVuelta: recibido - enviado, diferencia: ahoraAnfitrion - (enviado + recibido) / 2 });
    if (this.muestras.length > MUESTRAS) this.muestras.shift();
  }

  diferencia(): number {
    const mejor = this.muestras.reduce((a, b) => (b.idaYVuelta < a.idaYVuelta ? b : a), this.muestras[0]!);
    return mejor?.diferencia ?? 0;
  }

  limpiar(): void {
    this.muestras = [];
  }
}
