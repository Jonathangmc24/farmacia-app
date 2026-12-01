import { Component, inject } from '@angular/core';

import { ConexionService } from '../../core/services/conexion.service';
import { OperacionPendiente, SincronizacionService } from '../../core/services/sincronizacion.service';
import { UiService } from '../../core/services/ui.service';

@Component({
  selector: 'app-sincronizacion',
  templateUrl: './sincronizacion.page.html',
  standalone: false,
})
export class SincronizacionPage {
  protected readonly sync = inject(SincronizacionService);
  protected readonly conexion = inject(ConexionService);
  private readonly ui = inject(UiService);

  protected readonly iconos = { crear: 'add', reemplazar: 'create-outline', modificar: 'create-outline', eliminar: 'trash-outline' };

  protected async sincronizarAhora(): Promise<void> {
    if (!(await this.conexion.comprobar())) {
      void this.ui.aviso('Todavía no hay conexión con el servidor. Se reintentará automáticamente.', 'warning');
      return;
    }
    await this.sync.sincronizar();
    if (this.sync.pendientes().length === 0) {
      void this.ui.aviso('Todo está sincronizado.');
    }
  }

  protected describir(op: OperacionPendiente): string {
    return this.sync.describir(op);
  }

  protected reintentar(op: OperacionPendiente): Promise<void> {
    return this.sync.reintentar(op.id);
  }

  protected async descartar(op: OperacionPendiente): Promise<void> {
    if (await this.ui.confirmar('Descartar cambio', `Se perderá: ${this.describir(op)}. ¿Continuar?`, 'Descartar')) {
      await this.sync.descartar(op.id);
    }
  }
}
