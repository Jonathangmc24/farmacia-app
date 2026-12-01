import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';

import {
  Contexto,
  Decisiones,
  RADIO_ZONA_PREDETERMINADO_M,
  VIGENCIA_UBICACION_MS,
  Zona,
  calcularZona,
  decidir,
  esDeNoche,
} from '../contexto';
import { AhorroService } from './ahorro.service';
import { AlmacenService } from './almacen.service';
import { ConexionService } from './conexion.service';
import { SesionService } from './sesion.service';
import { SincronizacionService } from './sincronizacion.service';
import { UbicacionService } from './ubicacion.service';
import { UiService } from './ui.service';

/** Valores falsos para probar las reglas; null o ausente = usar el valor real del dispositivo */
export interface Simulacion {
  enLinea?: boolean | null;
  zona?: Zona | null;
  bateria?: number | null;
  hora?: number | null;
  rol?: string | null;
}

export interface EventoContexto {
  /** ISO 8601 */
  fecha: string;
  regla: 'R1' | 'R2' | 'R3' | 'R4';
  texto: string;
}

interface ConfigContexto {
  reglasActivas: boolean;
  radioZonaM: number;
}

const MAX_EVENTOS = 40;

/**
 * Reúne las variables de contexto (conexión, ubicación, batería, hora y rol), aplica las reglas de decisión
 * y hace que la app se comporte distinto según el resultado. Ver `core/contexto.ts` para las reglas.
 */
@Injectable({ providedIn: 'root' })
export class ContextoService {
  private readonly conexion = inject(ConexionService);
  private readonly ubicacion = inject(UbicacionService);
  private readonly ahorro = inject(AhorroService);
  private readonly sesion = inject(SesionService);
  private readonly sync = inject(SincronizacionService);
  private readonly ui = inject(UiService);
  private readonly almacen = inject(AlmacenService);

  readonly reglasActivas = signal(true);
  readonly radioZonaM = signal(RADIO_ZONA_PREDETERMINADO_M);
  /** null = sin simulación (se usan los valores reales) */
  readonly simulacion = signal<Simulacion | null>(null);
  readonly eventos = signal<EventoContexto[]>([]);

  /** Se actualiza cada minuto para que la hora y la vigencia de la ubicación se reevalúen */
  private readonly ahora = signal(Date.now());

  readonly contexto = computed<Contexto>(() => {
    const sim = this.simulacion();
    const posicion = this.ubicacion.posicion();
    const vigente = !!posicion && this.ahora() - posicion.marcaTiempo <= VIGENCIA_UBICACION_MS;
    const distanciaM = vigente ? this.ubicacion.distanciaM() : null;
    const zonaReal = calcularZona(!!this.ubicacion.sucursal(), vigente, distanciaM, this.radioZonaM());
    return {
      enLinea: sim?.enLinea ?? this.conexion.enLinea(),
      zona: sim?.zona ?? zonaReal,
      distanciaM: sim?.zona ? null : distanciaM,
      radioZonaM: this.radioZonaM(),
      bateria: this.ahorro.nivel(), // si se simula, AhorroService ya devuelve la batería simulada
      cargando: this.ahorro.cargando(),
      hora: sim?.hora ?? new Date(this.ahora()).getHours(),
      rol: sim?.rol ?? this.sesion.usuario()?.rol ?? null,
    };
  });

  readonly decisiones = computed<Decisiones>(() => decidir(this.contexto()));

  /** Decisión de R1 que realmente se aplica (si las reglas están apagadas, no se restringe nada) */
  readonly ventas = computed(() =>
    this.reglasActivas() ? this.decisiones().r1Ventas : { permitido: true, motivo: 'Las reglas de contexto están desactivadas.' },
  );

  private previas?: { ventas: boolean; ahorro: boolean; tema: string; llegada: boolean };

  constructor() {
    void this.cargarConfig();
    setInterval(() => this.ahora.set(Date.now()), 60000);

    // La batería simulada también debe afectar a quien realmente apaga los efectos
    effect(() => {
      const bateria = this.simulacion()?.bateria;
      untracked(() => this.ahorro.simular(bateria === undefined || bateria === null ? null : { nivel: bateria, cargando: false }));
    });
    // Cada cambio de contexto vuelve a aplicar las reglas
    effect(() => {
      this.decisiones();
      this.reglasActivas();
      untracked(() => this.aplicarCambios());
    });
  }

  /** Lee la ubicación actual (pide permiso si hace falta) para verificar la zona */
  actualizarUbicacion(): Promise<void> {
    return this.ubicacion.obtener();
  }

  async alternarReglas(activas: boolean): Promise<void> {
    this.reglasActivas.set(activas);
    await this.guardarConfig();
  }

  async cambiarRadio(valor: unknown): Promise<void> {
    const metros = Number(valor);
    if (Number.isFinite(metros) && metros >= 20 && metros <= 5000) {
      this.radioZonaM.set(Math.round(metros));
      await this.guardarConfig();
    }
  }

  simular(cambios: Simulacion | null): void {
    this.simulacion.set(cambios === null ? null : { ...(this.simulacion() ?? {}), ...cambios });
  }

  /**
   * Aplica las decisiones: cambia el tema (R3), registra en la bitácora cada cambio de decisión y
   * ejecuta la acción de R4 al llegar a la farmacia. Se llama cada vez que cambia el contexto.
   */
  aplicarCambios(): void {
    const activas = this.reglasActivas();
    const d = this.decisiones();
    this.aplicarTema(activas ? d.r3Tema.tema === 'oscuro' : this.prefiereOscuroElSistema());

    const actuales = { ventas: d.r1Ventas.permitido, ahorro: d.r2Ahorro.activo, tema: d.r3Tema.tema, llegada: d.r4Llegada.sincronizar };
    const antes = this.previas;
    this.previas = actuales;
    if (!antes || !activas) {
      return;
    }
    if (antes.ventas !== actuales.ventas) {
      this.registrar('R1', `${actuales.ventas ? 'Ventas habilitadas' : 'Ventas bloqueadas'}. ${d.r1Ventas.motivo}`);
    }
    if (antes.ahorro !== actuales.ahorro) {
      this.registrar('R2', `${actuales.ahorro ? 'Modo ahorro activado' : 'Modo ahorro desactivado'}. ${d.r2Ahorro.motivo}`);
    }
    if (antes.tema !== actuales.tema) {
      this.registrar('R3', `Tema ${actuales.tema}. ${d.r3Tema.motivo}`);
    }
    if (!antes.llegada && actuales.llegada) {
      this.registrar('R4', 'Llegaste a la farmacia con conexión: se sincronizan los cambios pendientes.');
      const pendientes = this.sync.pendientes().length;
      void this.ui.aviso(pendientes ? 'Llegaste a la farmacia: sincronizando los cambios pendientes…' : 'Llegaste a la farmacia. No hay cambios pendientes.');
      void this.sync.sincronizar();
    }
  }

  private registrar(regla: EventoContexto['regla'], texto: string): void {
    this.eventos.update((lista) => [{ fecha: new Date().toISOString(), regla, texto }, ...lista].slice(0, MAX_EVENTOS));
  }

  private aplicarTema(oscuro: boolean): void {
    // `ion-palette-dark` activa la paleta oscura de Ionic (dark.class.css)
    document.documentElement.classList.toggle('ion-palette-dark', oscuro);
  }

  private prefiereOscuroElSistema(): boolean {
    return typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches;
  }

  private async cargarConfig(): Promise<void> {
    const config = await this.almacen.leer<ConfigContexto>('contexto_config');
    if (config) {
      this.reglasActivas.set(config.reglasActivas !== false);
      this.radioZonaM.set(config.radioZonaM || RADIO_ZONA_PREDETERMINADO_M);
    }
  }

  private async guardarConfig(): Promise<void> {
    await this.almacen.guardar('contexto_config', { reglasActivas: this.reglasActivas(), radioZonaM: this.radioZonaM() } satisfies ConfigContexto);
  }
}

export { esDeNoche };
