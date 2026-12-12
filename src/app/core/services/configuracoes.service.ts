import { Injectable, signal } from '@angular/core';
import { ConfiguracoesResumo } from '../models/resumo.model';

@Injectable({
  providedIn: 'root',
})
export class ConfiguracoesService {
  private readonly configSignal = signal<ConfiguracoesResumo>({
    provedor: 'gemini',
    chaveApi: '',
    urlVideo: '',
    transcricaoManual: '',
    modoDemo: false,
  });

  readonly config = this.configSignal.asReadonly();

  atualizarConfig(novaConfig: Partial<ConfiguracoesResumo>): void {
    this.configSignal.update((atual) => ({ ...atual, ...novaConfig }));
  }

  obterConfigAtual(): ConfiguracoesResumo {
    return this.configSignal();
  }
}
