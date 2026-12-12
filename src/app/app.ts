import { Component, effect, inject, signal } from '@angular/core';
import { Router, RouterOutlet } from '@angular/router';

const CHAVE_TEMA_STORAGE = 'semtempo-theme';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  private readonly router = inject(Router);
  readonly modoEscuro = signal<boolean>(this.carregarTemaSalvo());

  constructor() {
    effect(() => {
      const tema = this.modoEscuro() ? 'dark' : 'light';
      document.documentElement.setAttribute('data-theme', tema);
      this.salvarTema(tema);
    });
  }

  alternarTema(): void {
    this.modoEscuro.update((atual) => !atual);
  }

  irParaInicio(): void {
    this.router.navigate(['/']);
  }

  private carregarTemaSalvo(): boolean {
    try {
      return localStorage.getItem(CHAVE_TEMA_STORAGE) === 'dark';
    } catch {
      return false;
    }
  }

  private salvarTema(tema: 'dark' | 'light'): void {
    try {
      localStorage.setItem(CHAVE_TEMA_STORAGE, tema);
    } catch {
      // Ignora indisponibilidade de localStorage
    }
  }
}
