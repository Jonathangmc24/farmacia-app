import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';

import { SharedModule } from '../../shared/shared.module';
import { SincronizacionPage } from './sincronizacion.page';

const routes: Routes = [{ path: '', component: SincronizacionPage }];

@NgModule({
  declarations: [SincronizacionPage],
  imports: [SharedModule, RouterModule.forChild(routes)],
})
export class SincronizacionPageModule {}
