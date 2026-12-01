import { Component, computed, inject } from '@angular/core';

import { UMBRAL_BATERIA_BAJA, AhorroService, ModoAhorro } from '../../core/services/ahorro.service';
import { SensoresService, TipoVibracion } from '../../core/services/sensores.service';

/** Aceleración (m/s²) que corresponde al extremo de las barras */
const ESCALA_BARRA = 12;
/** Cuánto se desplaza la burbuja del nivel (en %) para la inclinación máxima */
const ALCANCE_BURBUJA = 40;

@Component({
  selector: 'app-sensores',
  templateUrl: './sensores.page.html',
  styleUrls: ['./sensores.page.scss'],
  standalone: false,
})
export class SensoresPage {
  protected readonly sensores = inject(SensoresService);
  protected readonly ahorro = inject(AhorroService);
  protected readonly umbralBateria = UMBRAL_BATERIA_BAJA;

  /** Barras de los tres ejes: el valor va de -ESCALA a +ESCALA y se dibuja desde el centro */
  protected readonly ejes = computed(() => {
    const a = this.sensores.aceleracion();
    return (['x', 'y', 'z'] as const).map((eje) => {
      const valor = a ? a[eje] : 0;
      const porcentaje = Math.min(100, (Math.abs(valor) / ESCALA_BARRA) * 50);
      return { eje: eje.toUpperCase(), valor, ancho: porcentaje, izquierda: valor >= 0 ? 50 : 50 - porcentaje };
    });
  });

  /** Posición de la burbuja de nivel según la inclinación del teléfono (ejes X e Y) */
  protected readonly burbuja = computed(() => {
    const a = this.sensores.aceleracion();
    const limitar = (v: number) => Math.max(-1, Math.min(1, v / 9.8)) * ALCANCE_BURBUJA;
    return a ? { x: 50 + limitar(-a.x), y: 50 + limitar(a.y) } : { x: 50, y: 50 };
  });

  protected readonly nivelNivelado = computed(() => {
    const a = this.sensores.aceleracion();
    return !!a && Math.abs(a.x) < 0.5 && Math.abs(a.y) < 0.5;
  });

  protected readonly colorBateria = computed(() => {
    const nivel = this.ahorro.nivel();
    return nivel === null ? 'medium' : nivel <= this.umbralBateria ? 'danger' : nivel <= 50 ? 'warning' : 'success';
  });

  protected alternarLectura(): Promise<void> {
    return this.sensores.leyendo() ? this.sensores.detener() : this.sensores.iniciar();
  }

  protected cambiarModo(valor: unknown): void {
    if (valor === 'auto' || valor === 'encendido' || valor === 'apagado') {
      void this.ahorro.cambiarModo(valor as ModoAhorro);
    }
  }

  protected vibrar(tipo: TipoVibracion): void {
    void this.sensores.vibrar(tipo);
  }

  protected ionViewWillEnter(): void {
    void this.ahorro.actualizar();
  }

  /** Los sensores gastan batería: se apagan al salir de la pantalla */
  protected ionViewWillLeave(): void {
    void this.sensores.detener();
  }
}
