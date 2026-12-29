// La cuenta, sin Google ni Firebase. La sirve el Vite de este banco en lugar de `src/sala/firebase/sitio.ts`.
// cuenta=no: nadie ha entrado · cuenta=nunca: no se llega a saber · entrada=lenta|falla: el botón de Google
export interface Cuenta {
  uid: string;
  nombre: string;
  foto: string | null;
}

const q = new URLSearchParams(location.search);
const nunca = new Promise<void>(() => {});

export const observarCuenta = (f: (cuenta: Cuenta | null) => void): (() => void) => {
  const caso = q.get('cuenta');
  if (caso !== 'nunca')
    setTimeout(
      () => f(caso === 'no' ? null : { uid: 'yo', nombre: q.get('nombre') ?? 'Ana Flores', foto: 'https://lh3.googleusercontent.com/a/ana' }),
      Number(q.get('cuentaMs') ?? 0),
    );
  return () => {};
};
export const prepararEntrada = (): Promise<void> =>
  q.get('entrada') === 'lenta' ? nunca : q.get('entrada') === 'falla' ? Promise.reject() : Promise.resolve();
export const entrarConGoogle = () => nunca;
export const cerrarSesion = () => Promise.resolve();
export const borrarCuenta = () => Promise.resolve();
export const sesionDelSitio = () => nunca;
