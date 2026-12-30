// El logo con su movimiento.
import estilos from './Logo.module.css';
import { LogoDibujo, type PropsDeLogo } from './LogoDibujo';

export const Logo = (props: PropsDeLogo) => <LogoDibujo {...props} clases={estilos} />;
