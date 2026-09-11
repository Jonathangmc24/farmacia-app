import { NgModule } from '@angular/core';

import { SharedModule } from '../../shared/shared.module';
import { MedicamentoFormPage } from './medicamento-form/medicamento-form.page';
import { MedicamentosPageRoutingModule } from './medicamentos-routing.module';
import { MedicamentosPage } from './medicamentos.page';

@NgModule({
  declarations: [MedicamentosPage, MedicamentoFormPage],
  imports: [SharedModule, MedicamentosPageRoutingModule],
})
export class MedicamentosPageModule {}
