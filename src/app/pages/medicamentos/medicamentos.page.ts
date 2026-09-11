import { Component, computed, inject, signal } from '@angular/core';

import { STOCK_MINIMO } from '../../core/constantes';
import { Medicamento } from '../../core/models/medicamento.model';
import { PaginaLista } from '../../core/pagina-lista';
import { MedicamentosService } from '../../core/services/medicamentos.service';

@Component({
  selector: 'app-medicamentos',
  templateUrl: './medicamentos.page.html',
  standalone: false,
})
export class MedicamentosPage extends PaginaLista<Medicamento> {
  private readonly medicamentosService = inject(MedicamentosService);

  protected readonly stockMinimo = STOCK_MINIMO;
  protected readonly soloStockBajo = signal(false);
  protected readonly visibles = computed(() =>
    this.soloStockBajo() ? this.filtrados().filter((medicamento) => medicamento.stock <= STOCK_MINIMO) : this.filtrados(),
  );

  protected listar(): Promise<Medicamento[]> {
    return this.medicamentosService.listar();
  }

  protected textoBusqueda(medicamento: Medicamento): string {
    return `${medicamento.nombre} ${medicamento.proveedor}`;
  }

  protected async ajustarStock(medicamento: Medicamento): Promise<void> {
    const valor = await this.ui.pedirValor({
      titulo: `Stock de ${medicamento.nombre}`,
      etiqueta: 'Nuevo stock',
      valor: medicamento.stock,
      tipo: 'number',
    });
    if (valor === null) {
      return;
    }

    const stock = Number(valor);
    if (valor === '' || !Number.isInteger(stock) || stock < 0) {
      void this.ui.aviso('El stock debe ser un número entero mayor o igual a 0.', 'warning');
      return;
    }

    try {
      // PATCH: solo se envía el campo "stock"
      const actualizado = await this.medicamentosService.modificar(medicamento.id_medicamento, { stock });
      this.registros.update((lista) => lista.map((m) => (m.id_medicamento === medicamento.id_medicamento ? actualizado : m)));
      void this.ui.aviso(`Stock de ${medicamento.nombre} actualizado a ${stock}.`);
    } catch (error) {
      void this.ui.error(error);
    }
  }

  protected async eliminar(medicamento: Medicamento): Promise<void> {
    if (!(await this.ui.confirmar('Eliminar medicamento', `¿Eliminar "${medicamento.nombre}"?`))) {
      return;
    }
    try {
      await this.medicamentosService.eliminar(medicamento.id_medicamento);
      this.registros.update((lista) => lista.filter((m) => m.id_medicamento !== medicamento.id_medicamento));
      void this.ui.aviso('Medicamento eliminado.');
    } catch (error) {
      void this.ui.error(error);
    }
  }
}
