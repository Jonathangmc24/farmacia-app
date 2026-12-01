import { Injectable, computed, inject, signal } from '@angular/core';
import type { PluginListenerHandle } from '@capacitor/core';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { Motion } from '@capacitor/motion';

import { DetectorSacudida, GRAVEDAD, magnitud } from '../sacudida';
import { SincronizacionService } from './sincronizacion.service';
import { UiService } from './ui.service';

export interface Vector {
  x: number;
  y: number;
  z: number;
}
export interface Orientacion {
  alpha: number;
  beta: number;
  gamma: number;
}
export type TipoVibracion = 'corta' | 'exito' | 'alerta' | 'toque';

/** Cada cuántos milisegundos se actualiza lo que se ve en pantalla (el sensor envía ~60 lecturas por segundo) */
const REFRESCO_PANTALLA_MS = 100;
/** Si en este tiempo no llega ninguna lectura, se avisa que el dispositivo no entrega datos */
const ESPERA_DATOS_MS = 3000;

/**
 * Sensores del dispositivo con Capacitor:
 *  - Motion: acelerómetro (evento `accel`) y orientación (evento `orientation`)
 *  - Haptics: vibración
 * Incluye la detección de «sacudir el teléfono» que dispara la sincronización.
 */
@Injectable({ providedIn: 'root' })
export class SensoresService {
  private readonly sync = inject(SincronizacionService);
  private readonly ui = inject(UiService);

  /** Aceleración con gravedad en m/s² (en reposo, la suma de los ejes da ≈ 9.8) */
  readonly aceleracion = signal<Vector | null>(null);
  readonly orientacion = signal<Orientacion | null>(null);
  readonly leyendo = signal(false);
  readonly sinDatos = signal(false);
  readonly error = signal<string | null>(null);
  readonly lecturas = signal(0);

  readonly agitarParaSincronizar = signal(false);
  readonly sacudidas = signal(0);

  /** Magnitud total de la aceleración (m/s²) */
  readonly fuerzaTotal = computed(() => {
    const a = this.aceleracion();
    return a ? magnitud(a.x, a.y, a.z) : null;
  });

  private escuchas: PluginListenerHandle[] = [];
  private temporizador?: ReturnType<typeof setTimeout>;
  private ultimaActualizacion = 0;
  private readonly detector = new DetectorSacudida();

  async iniciar(): Promise<void> {
    if (this.leyendo()) {
      return;
    }
    this.error.set(null);
    this.sinDatos.set(false);
    this.lecturas.set(0);
    try {
      this.escuchas.push(await Motion.addListener('accel', (evento) => this.alAcelerar(evento)));
      this.escuchas.push(
        await Motion.addListener('orientation', (o) => this.orientacion.set({ alpha: o.alpha, beta: o.beta, gamma: o.gamma })),
      );
      this.leyendo.set(true);
      this.temporizador = setTimeout(() => {
        if (this.lecturas() === 0) {
          this.sinDatos.set(true);
        }
      }, ESPERA_DATOS_MS);
    } catch (error) {
      this.error.set(
        `No se pudo acceder a los sensores de movimiento${error instanceof Error && error.message ? `: ${error.message}` : '.'}`,
      );
      await this.detener();
    }
  }

  async detener(): Promise<void> {
    clearTimeout(this.temporizador);
    await Promise.all(this.escuchas.map((e) => e.remove().catch(() => undefined)));
    this.escuchas = [];
    this.leyendo.set(false);
  }

  async vibrar(tipo: TipoVibracion): Promise<void> {
    try {
      switch (tipo) {
        case 'corta':
          await Haptics.vibrate({ duration: 300 });
          break;
        case 'exito':
          await Haptics.notification({ type: NotificationType.Success });
          break;
        case 'alerta':
          await Haptics.notification({ type: NotificationType.Warning });
          break;
        case 'toque':
          await Haptics.impact({ style: ImpactStyle.Medium });
          break;
      }
    } catch {
      // El dispositivo o el navegador no tienen motor de vibración
    }
  }

  private alAcelerar(evento: { acceleration?: Partial<Vector> | null; accelerationIncludingGravity?: Partial<Vector> | null }): void {
    const conGravedad = evento.accelerationIncludingGravity;
    const lineal = evento.acceleration;
    if (!conGravedad && !lineal) {
      return;
    }
    this.lecturas.update((n) => n + 1);
    this.sinDatos.set(false);

    const g = { x: conGravedad?.x ?? 0, y: conGravedad?.y ?? 0, z: conGravedad?.z ?? 0 };
    // Aceleración «real» del movimiento: la que el sensor ya entrega sin gravedad o, si no, la total menos 1 g
    const fuerza =
      lineal && lineal.x != null ? magnitud(lineal.x, lineal.y ?? 0, lineal.z ?? 0) : Math.abs(magnitud(g.x, g.y, g.z) - GRAVEDAD);

    if (this.agitarParaSincronizar() && this.detector.procesar(fuerza, Date.now())) {
      void this.alSacudir();
    }

    const ahora = Date.now();
    if (ahora - this.ultimaActualizacion >= REFRESCO_PANTALLA_MS) {
      this.ultimaActualizacion = ahora;
      this.aceleracion.set(g);
    }
  }

  private async alSacudir(): Promise<void> {
    this.sacudidas.update((n) => n + 1);
    void this.vibrar('exito');
    if (this.sync.pendientes().length === 0) {
      void this.ui.aviso('Sacudida detectada. No hay cambios pendientes por sincronizar.');
      return;
    }
    void this.ui.aviso('Sacudida detectada: sincronizando los cambios pendientes…');
    await this.sync.sincronizar();
  }
}
