/**
 * Puntos repartidos a igual distancia sobre una elipse de semiejes `a` y `b`, empezando arriba
 * y en sentido horario. Con ángulos iguales las fichas de los lados se enciman.
 */
export function repartir(n: number, a: number, b: number): { x: number; y: number }[] {
  const PASOS = 720;
  const punto = (i: number) => {
    const angulo = (i / PASOS) * 2 * Math.PI - Math.PI / 2;
    return { x: a * Math.cos(angulo), y: b * Math.sin(angulo) };
  };
  const recorrido = [0];
  for (let i = 1; i <= PASOS; i++) {
    const [p, q] = [punto(i - 1), punto(i)];
    recorrido.push(recorrido[i - 1]! + Math.hypot(q.x - p.x, q.y - p.y));
  }
  let i = 0;
  return Array.from({ length: n }, (_, k) => {
    while (recorrido[i]! < (k / n) * recorrido[PASOS]!) i++;
    return punto(i);
  });
}
