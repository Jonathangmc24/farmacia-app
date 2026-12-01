import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';

import { SharedModule } from '../../shared/shared.module';
import { ContextoPage } from './contexto.page';

const routes: Routes = [{ path: '', component: ContextoPage }];

@NgModule({
  declarations: [ContextoPage],
  imports: [SharedModule, RouterModule.forChild(routes)],
})
export class ContextoPageModule {}
