// Esta pestaña dirige una sala: tras recargar, vuelve a dirigirla sola.
const clave = (codigo: string) => `jdm:dirige:${codigo}`;

export function marcarDirige(codigo: string, si: boolean): void {
  try {
    if (si) sessionStorage.setItem(clave(codigo), '1');
    else sessionStorage.removeItem(clave(codigo));
  } catch {
    // Sin almacenamiento se retoma desde el lobby.
  }
}

export function dirigia(codigo: string): boolean {
  try {
    return !!sessionStorage.getItem(clave(codigo));
  } catch {
    return false;
  }
}
