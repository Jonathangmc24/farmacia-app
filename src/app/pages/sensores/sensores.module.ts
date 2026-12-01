import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';

import { SharedModule } from '../../shared/shared.module';
import { SensoresPage } from './sensores.page';

const routes: Routes = [{ path: '', component: SensoresPage }];

@NgModule({
  declarations: [SensoresPage],
  imports: [SharedModule, RouterModule.forChild(routes)],
})
export class SensoresPageModule {}
