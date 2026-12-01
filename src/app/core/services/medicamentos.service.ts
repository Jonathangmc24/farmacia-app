import { Injectable } from '@angular/core';

import { Medicamento, MedicamentoGuardar } from '../models/medicamento.model';
import { CrudService } from './crud.service';

@Injectable({ providedIn: 'root' })
export class MedicamentosService extends CrudService<Medicamento, MedicamentoGuardar> {
  protected readonly archivo = 'medicamentos.php';
  protected readonly campoId = 'id_medicamento';
}
