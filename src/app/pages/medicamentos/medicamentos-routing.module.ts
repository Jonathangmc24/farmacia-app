import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';

import { authGuard } from '../../core/guards/auth.guard';
import { MedicamentoFormPage } from './medicamento-form/medicamento-form.page';
import { MedicamentosPage } from './medicamentos.page';

const routes: Routes = [
  { path: '', component: MedicamentosPage },
  {
    path: 'nuevo',
    component: MedicamentoFormPage,
    canActivate: [authGuard],
    data: { recurso: 'medicamentos', accion: 'crear' },
  },
  {
    path: ':id',
    component: MedicamentoFormPage,
    canActivate: [authGuard],
    data: { recurso: 'medicamentos', accion: 'editar' },
  },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class MedicamentosPageRoutingModule {}
