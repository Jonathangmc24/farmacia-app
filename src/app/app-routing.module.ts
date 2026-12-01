import { NgModule } from '@angular/core';
import { PreloadAllModules, RouterModule, Routes } from '@angular/router';

import { authGuard, invitadoGuard } from './core/guards/auth.guard';

// data.recurso: sección protegida; el guard verifica que el puesto del usuario pueda "leer" ese recurso
const routes: Routes = [
  { path: '', redirectTo: 'inicio', pathMatch: 'full' },
  {
    path: 'login',
    canActivate: [invitadoGuard],
    loadChildren: () => import('./pages/login/login.module').then((m) => m.LoginPageModule),
  },
  {
    path: 'inicio',
    canActivate: [authGuard],
    loadChildren: () => import('./pages/inicio/inicio.module').then((m) => m.InicioPageModule),
  },
  {
    path: 'usuarios',
    canActivate: [authGuard],
    data: { recurso: 'usuarios' },
    loadChildren: () => import('./pages/usuarios/usuarios.module').then((m) => m.UsuariosPageModule),
  },
  {
    path: 'roles',
    canActivate: [authGuard],
    data: { recurso: 'roles' },
    loadChildren: () => import('./pages/roles/roles.module').then((m) => m.RolesPageModule),
  },
  {
    path: 'clientes',
    canActivate: [authGuard],
    data: { recurso: 'clientes' },
    loadChildren: () => import('./pages/clientes/clientes.module').then((m) => m.ClientesPageModule),
  },
  {
    path: 'proveedores',
    canActivate: [authGuard],
    data: { recurso: 'proveedores' },
    loadChildren: () => import('./pages/proveedores/proveedores.module').then((m) => m.ProveedoresPageModule),
  },
  {
    path: 'medicamentos',
    canActivate: [authGuard],
    data: { recurso: 'medicamentos' },
    loadChildren: () => import('./pages/medicamentos/medicamentos.module').then((m) => m.MedicamentosPageModule),
  },
  {
    path: 'ventas',
    canActivate: [authGuard],
    data: { recurso: 'ventas' },
    loadChildren: () => import('./pages/ventas/ventas.module').then((m) => m.VentasPageModule),
  },
  {
    path: 'cotizaciones',
    canActivate: [authGuard],
    data: { recurso: 'cotizaciones' },
    loadChildren: () => import('./pages/cotizaciones/cotizaciones.module').then((m) => m.CotizacionesPageModule),
  },
  {
    path: 'finanzas',
    canActivate: [authGuard],
    data: { recurso: 'finanzas' },
    loadChildren: () => import('./pages/finanzas/finanzas.module').then((m) => m.FinanzasPageModule),
  },
  {
    path: 'sincronizacion',
    canActivate: [authGuard],
    loadChildren: () => import('./pages/sincronizacion/sincronizacion.module').then((m) => m.SincronizacionPageModule),
  },
  {
    path: 'ubicacion',
    canActivate: [authGuard],
    loadChildren: () => import('./pages/ubicacion/ubicacion.module').then((m) => m.UbicacionPageModule),
  },
  {
    path: 'sensores',
    canActivate: [authGuard],
    loadChildren: () => import('./pages/sensores/sensores.module').then((m) => m.SensoresPageModule),
  },
  {
    path: 'contexto',
    canActivate: [authGuard],
    loadChildren: () => import('./pages/contexto/contexto.module').then((m) => m.ContextoPageModule),
  },
  { path: '**', redirectTo: 'inicio' },
];

@NgModule({
  imports: [RouterModule.forRoot(routes, { preloadingStrategy: PreloadAllModules })],
  exports: [RouterModule],
})
export class AppRoutingModule {}
