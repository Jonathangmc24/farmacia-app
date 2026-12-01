import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';

import { SharedModule } from '../../shared/shared.module';
import { UbicacionPage } from './ubicacion.page';

const routes: Routes = [{ path: '', component: UbicacionPage }];

@NgModule({
  declarations: [UbicacionPage],
  imports: [SharedModule, RouterModule.forChild(routes)],
})
export class UbicacionPageModule {}
