import { Component, inject, input } from '@angular/core';
import { Router } from '@angular/router';

@Component({
  selector: 'app-carregando',
  templateUrl: './carregando.component.html',
  styleUrl: './carregando.component.scss',
})
export class CarregandoComponent {
  private readonly router = inject(Router);

  readonly etapa = input('Analisando o vídeo e cortando a enrolação...');

  cancelar(): void {
    this.router.navigate(['/']);
  }
}
