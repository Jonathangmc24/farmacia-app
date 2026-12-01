import { Component, inject, signal } from '@angular/core';
import type { RefresherEventDetail, ViewWillEnter } from '@ionic/angular';

import { ResumenFinanzas } from '../../core/models/finanzas.model';
import { FinanzasService } from '../../core/services/finanzas.service';
import { UiService } from '../../core/services/ui.service';

@Component({
  selector: 'app-finanzas',
  templateUrl: './finanzas.page.html',
  styleUrls: ['./finanzas.page.scss'],
  standalone: false,
})
export class FinanzasPage implements ViewWillEnter {
  private readonly finanzasService = inject(FinanzasService);
  private readonly ui = inject(UiService);

  protected readonly resumen = signal<ResumenFinanzas | null>(null);
  protected readonly cargando = signal(true);
  /** Medicamento resaltado en la gráfica de barras */
  protected readonly seleccionado = signal<number | null>(null);

  protected maximoUnidades(datos: ResumenFinanzas): number {
    return Math.max(1, ...datos.mas_vendidos.map((m) => m.unidades));
  }

  protected porcentaje(valor: number, maximo: number): number {
    return maximo > 0 ? Math.max(3, Math.round((valor / maximo) * 100)) : 0;
  }

  protected seleccionar(id: number): void {
    this.seleccionado.update((actual) => (actual === id ? null : id));
  }

  ionViewWillEnter(): void {
    void this.cargar();
  }

  protected async cargar(evento?: CustomEvent<RefresherEventDetail>): Promise<void> {
    try {
      this.resumen.set(await this.finanzasService.resumen());
    } catch (error) {
      void this.ui.error(error);
    } finally {
      this.cargando.set(false);
      evento?.detail.complete();
    }
  }
}
