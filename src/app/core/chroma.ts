/** Ajustes para quitar el fondo de un video grabado sobre pantalla verde (todos son opcionales) */
export interface AjusteVerde {
  /**
   * Color exacto del fondo [R, G, B]. Si no se indica, se detecta solo mirando las orillas del video.
   * Ejemplo para pantalla azul: [0, 0, 255]
   */
  color?: [number, number, number];
  /** Qué tan parecido al fondo se vuelve 100% transparente (súbelo si queda verde en el fondo). Por defecto 40 */
  similitud?: number;
  /** Suavizado del borde (súbelo si los bordes se ven cortados o dentados). Por defecto 25 */
  suavidad?: number;
  /** Quita el tinte verde que deja el fondo en los bordes. Por defecto true */
  despill?: boolean;
}

export type ColorRgb = [number, number, number];

/** Crominancia (Cb, Cr) de un color RGB: ignora el brillo, así las sombras del fondo también se detectan */
const crominancia = (r: number, g: number, b: number): [number, number] => [
  -0.169 * r - 0.331 * g + 0.5 * b,
  0.5 * r - 0.419 * g - 0.081 * b,
];

const mediana = (valores: number[]): number => [...valores].sort((a, b) => a - b)[Math.floor(valores.length / 2)];

/**
 * Detecta el color del fondo promediando 8 muestras de las orillas (esquinas y mitades de cada lado)
 * y quedándose con la mediana, para que un personaje que toque una orilla no arruine el resultado.
 */
export function detectarFondo(px: Uint8ClampedArray, ancho: number, alto: number): ColorRgb {
  const m = 6;
  const xs = [0, Math.floor((ancho - m) / 2), ancho - m];
  const ys = [0, Math.floor((alto - m) / 2), alto - m];
  const muestras: ColorRgb[] = [];

  for (const y0 of ys) {
    for (const x0 of xs) {
      if (x0 === xs[1] && y0 === ys[1]) {
        continue; // el centro es el personaje, no el fondo
      }
      let r = 0;
      let g = 0;
      let b = 0;
      let n = 0;
      for (let y = y0; y < y0 + m && y < alto; y++) {
        for (let x = x0; x < x0 + m && x < ancho; x++) {
          const i = (y * ancho + x) * 4;
          r += px[i];
          g += px[i + 1];
          b += px[i + 2];
          n++;
        }
      }
      if (n) {
        muestras.push([r / n, g / n, b / n]);
      }
    }
  }
  return [mediana(muestras.map((c) => c[0])), mediana(muestras.map((c) => c[1])), mediana(muestras.map((c) => c[2]))];
}

/** ¿El color detectado parece una pantalla verde? (verde claramente dominante sobre rojo y azul) */
export function esVerde(color: ColorRgb): boolean {
  const [r, g, b] = color;
  return g >= 90 && g > r * 1.3 && g > b * 1.3;
}

/** Vuelve transparente el fondo de un cuadro (datos RGBA de un canvas), modificándolo directamente */
export function quitarVerde(px: Uint8ClampedArray, fondo: ColorRgb, ajuste: AjusteVerde = {}): void {
  const similitud = ajuste.similitud ?? 40;
  const suavidad = Math.max(ajuste.suavidad ?? 25, 1);
  const despill = ajuste.despill ?? true;
  const [kcb, kcr] = crominancia(fondo[0], fondo[1], fondo[2]);

  for (let i = 0; i < px.length; i += 4) {
    const r = px[i];
    const g = px[i + 1];
    const b = px[i + 2];
    const [cb, cr] = crominancia(r, g, b);
    const distancia = Math.hypot(cb - kcb, cr - kcr);

    let alfa = (distancia - similitud) / suavidad;
    alfa = alfa <= 0 ? 0 : alfa >= 1 ? 1 : alfa * alfa * (3 - 2 * alfa);

    if (despill && alfa > 0) {
      // Limita el verde al nivel de rojo/azul para quitar el reflejo del fondo en la piel y el pelo
      const tope = Math.max(r, b);
      if (g > tope) {
        px[i + 1] = tope + (g - tope) * 0.3;
      }
    }
    px[i + 3] = px[i + 3] * alfa;
  }
}
