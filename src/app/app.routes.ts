import { Routes } from '@angular/router';
import { InicioComponent } from './features/inicio/inicio.component';
import { ResumoComponent } from './features/resumo/resumo.component';

export const routes: Routes = [
  { path: '', component: InicioComponent },
  { path: 'resumo', component: ResumoComponent },
  { path: '**', redirectTo: '' },
];
