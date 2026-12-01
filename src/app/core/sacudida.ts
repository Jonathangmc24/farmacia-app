/**
 * Detecta una sacudida del teléfono a partir de la magnitud de la aceleración (m/s², sin contar la gravedad).
 *
 * Una sacudida es una serie de golpes de aceleración fuertes en poco tiempo: se cuentan los "picos" que superan
 * el umbral (separados al menos `separacionMs`, para no contar dos veces el mismo golpe) y, si hay
 * `picosNecesarios` dentro de `ventanaMs`, se declara una sacudida. Después hay un tiempo de enfriamiento.
 */
export class DetectorSacudida {
  private picos: number[] = [];
  private ultimoPico = -Infinity;
  private ultimaSacudida = -Infinity;

  constructor(
    private readonly umbral = 12,
    private readonly picosNecesarios = 3,
    private readonly ventanaMs = 1000,
    private readonly separacionMs = 120,
    private readonly enfriamientoMs = 1500,
  ) {}

  /** Procesa una lectura; devuelve true cuando se detecta una sacudida */
  procesar(magnitud: number, ahoraMs: number): boolean {
    if (ahoraMs - this.ultimaSacudida < this.enfriamientoMs) {
      return false;
    }
    if (magnitud > this.umbral && ahoraMs - this.ultimoPico >= this.separacionMs) {
      this.picos.push(ahoraMs);
      this.ultimoPico = ahoraMs;
    }
    this.picos = this.picos.filter((t) => ahoraMs - t <= this.ventanaMs);
    if (this.picos.length >= this.picosNecesarios) {
      this.picos = [];
      this.ultimaSacudida = ahoraMs;
      return true;
    }
    return false;
  }
}

export const GRAVEDAD = 9.80665;

/** Magnitud de un vector de aceleración */
export const magnitud = (x: number, y: number, z: number): number => Math.sqrt(x * x + y * y + z * z);
