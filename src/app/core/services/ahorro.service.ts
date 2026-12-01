import { Injectable, computed, inject, signal } from '@angular/core';
import { Device } from '@capacitor/device';

import { BATERIA_BAJA, bateriaBaja } from '../contexto';
import { AlmacenService } from './almacen.service';

export type ModoAhorro = 'auto' | 'encendido' | 'apagado';

/** Con este nivel de batería (o menos) y sin cargar, el modo automático activa el ahorro (regla R2 del contexto) */
export const UMBRAL_BATERIA_BAJA = BATERIA_BAJA;
const INTERVALO_MS = 30000;

/**
 * Lee la batería del dispositivo (Capacitor Device) y decide si activar el «modo ahorro», que apaga los efectos
 * visuales, el quitafondo de video y los sonidos al teclear (los que más procesador y batería consumen).
 */
@Injectable({ providedIn: 'root' })
export class AhorroService {
  private readonly almacen = inject(AlmacenService);

  private readonly nivelReal = signal<number | null>(null);
  private readonly cargandoReal = signal<boolean | null>(null);
  /** Valores falsos para probar las reglas de contexto sin gastar la batería (null = usar los reales) */
  private readonly simulado = signal<{ nivel: number | null; cargando: boolean | null } | null>(null);

  /** Nivel de batería 0–100 (null si el dispositivo no lo informa) */
  readonly nivel = computed(() => (this.simulado() ? this.simulado()!.nivel : this.nivelReal()));
  readonly cargando = computed(() => (this.simulado() ? this.simulado()!.cargando : this.cargandoReal()));
  readonly modo = signal<ModoAhorro>('auto');

  readonly disponible = computed(() => this.nivel() !== null);
  readonly bateriaBaja = computed(() => bateriaBaja(this.nivel(), this.cargando()));
  readonly activo = computed(() => this.modo() === 'encendido' || (this.modo() === 'auto' && this.bateriaBaja()));

  constructor() {
    void this.cargarModo();
    void this.actualizar();
    setInterval(() => void this.actualizar(), INTERVALO_MS);
  }

  async actualizar(): Promise<void> {
    try {
      const info = await Device.getBatteryInfo();
      const nivel = info.batteryLevel;
      this.nivelReal.set(typeof nivel === 'number' && nivel >= 0 ? Math.round(nivel * 100) : null);
      this.cargandoReal.set(typeof info.isCharging === 'boolean' ? info.isCharging : null);
    } catch {
      // El navegador o el dispositivo no informan la batería
      this.nivelReal.set(null);
      this.cargandoReal.set(null);
    }
  }

  /** Usa una batería simulada (o null para volver a la real) */
  simular(valores: { nivel: number | null; cargando: boolean | null } | null): void {
    this.simulado.set(valores);
  }

  async cambiarModo(modo: ModoAhorro): Promise<void> {
    this.modo.set(modo);
    await this.almacen.guardar('modo_ahorro', modo);
  }

  private async cargarModo(): Promise<void> {
    const modo = await this.almacen.leer<ModoAhorro>('modo_ahorro');
    if (modo === 'auto' || modo === 'encendido' || modo === 'apagado') {
      this.modo.set(modo);
    }
  }
}
