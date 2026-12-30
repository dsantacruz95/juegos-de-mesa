// Qué datos se usan y dónde quedan. Si cambia lo que el código guarda, se cambia aquí.
import { Logo } from '../ui/viti/Logo';
import estilos from './Privacidad.module.css';

const CONTACTO = 'https://github.com/dsantacruz95/juegos-de-mesa/issues';

export function Privacidad() {
  return (
    <main className={estilos.pagina}>
      <a className={estilos.inicio} href="../" aria-label="Volver a los juegos">
        <Logo forma="compacto" />
      </a>
      <h1>Privacidad, sin vueltas</h1>
      <p className={estilos.entrada}>Contamos partidas y visitas, no personas. No hay publicidad y no vendemos nada de nadie.</p>

      <section>
        <h2>Si entras con Google</h2>
        <p>
          Solo lo piden las salas. De Google nos llega tu <strong>nombre, tu foto</strong> y un número que identifica tu cuenta,
          no tu correo. Con eso se crea tu cuenta del juego en Firebase (un servicio de Google), que sigue ahí hasta que la
          borres.
        </p>
        <p>
          Quienes están en tu sala ven tu foto y tu apodo. El apodo sale propuesto con tu primer nombre y lo puedes cambiar.
        </p>
      </section>

      <section>
        <h2>Qué se guarda en Firebase y cuánto dura</h2>
        <ul>
          <li>
            <strong>La lista de salas:</strong> título, país aproximado (por tu zona horaria, sin GPS), cuántos hay, qué juego
            es y si tiene clave. La ve cualquiera que haya entrado con Google. Se quita al cerrar la sala y, si se queda sin
            novedades, deja de mostrarse a los 5 minutos.
          </li>
          <li>
            <strong>Los mensajes de la partida:</strong> pasan por Firebase para ir de un equipo a otro y se borran al llegar.
          </li>
          <li>
            <strong>Una copia de la partida,</strong> para retomarla si se corta: apodos, fotos, identificadores de cuenta y
            cómo va. Se borra al cerrar la sala. Si solo cierras la pestaña, se puede retomar durante una hora, pero la copia
            puede quedar guardada más tiempo: no se borra sola a una hora fija.
          </li>
          <li>
            <strong>Un registro técnico:</strong> el identificador de tu cuenta con la hora y el código de cada sala que
            creaste y de la última a la que entraste, y el número de la última partida que se contó mientras dirigías una
            sala, para frenar abusos. No se borra solo.
          </li>
        </ul>
        <p>
          En la lista de salas, el menú de tu cuenta tiene <strong>Borrar mi cuenta</strong>: se va tu cuenta del juego y la
          sala que tuvieras guardada. Quedan el registro técnico, las partidas contadas y, si jugaste en una sala ajena que nadie cerró, tu apodo y
          tu foto en la copia de esa sala.
        </p>
      </section>

      <section>
        <h2>Qué contamos</h2>
        <p>Para saber qué juegos gustan y si las salas aguantan. Solo lo ve quien lleva la página.</p>
        <ul>
          <li>
            <strong>Las salas abiertas:</strong> su código, qué juego es, cuántos hay, si están jugando y el número de su
            partida. Se borra al cerrar la sala. Si se cortó sin cerrarse, deja de verse a los 5 minutos y se borra después,
            cuando se revisa el conteo.
          </li>
          <li>
            <strong>Cada partida en sala:</strong> qué juego fue, cuándo empezó, cuándo terminó, cuántos jugaron y algunas
            opciones, como jugar en parejas. No lleva nombres, apodos, el código de la sala ni nada de lo que se escribe. Se
            guarda sin fecha de borrado.
          </li>
          <li>
            <strong>Lo que sí une una cuenta con una partida:</strong> el registro técnico de arriba guarda el número de la
            última partida contada a quien dirigía la sala. Solo la última: la siguiente ocupa su lugar, y las anteriores
            quedan sin ninguna cuenta.
          </li>
          <li>
            <strong>Las visitas:</strong> las mide Cloudflare, la empresa que aloja la página: qué página se abre, desde qué
            sitio se llega, el país, el tipo de equipo y navegador, y cuánto tarda en cargar. No usa cookies ni guarda nada
            en tu navegador, y no recibe el código de tu sala. Se pueden consultar los últimos seis meses.
          </li>
        </ul>
        <p>Los juegos de un solo celular no cuentan partidas.</p>
      </section>

      <section>
        <h2>Quien dirige la sala</h2>
        <p>
          La partida vive en el equipo de quien creó la sala. Con conocimientos técnicos podría ver lo que ahí está escondido,
          así que juega en salas de gente en la que confíes.
        </p>
      </section>

      <section>
        <h2>En tu navegador</h2>
        <p>
          Queda tu sesión de Google para no pedirla cada vez, el apodo que usaste en una sala, el país elegido, el sonido y
          otras preferencias y, en los juegos de un solo aparato, los nombres y la partida. Se va al borrar los datos del sitio.
        </p>
      </section>

      <section>
        <h2>Otros que intervienen</h2>
        <p>
          Google (para entrar y para las salas) y la empresa que aloja la página reciben, como en cualquier web, datos como tu
          dirección IP, y los tratan con sus propias reglas.
        </p>
      </section>

      <section>
        <h2>Menores</h2>
        <p>La web es para toda la familia. Los menores, con permiso de una persona adulta.</p>
      </section>

      <section>
        <h2>¿Dudas o quieres que borremos algo?</h2>
        <p>
          <a className={estilos.contacto} href={CONTACTO}>
            Escríbenos en GitHub
          </a>
          . Es un lugar público: no pongas ahí datos personales.
        </p>
      </section>

      <p>
        <a className={estilos.contacto} href="../">
          ← Volver a los juegos
        </a>
      </p>
    </main>
  );
}
