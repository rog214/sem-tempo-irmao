import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { ConfiguracoesService } from '../../core/services/configuracoes.service';
import { IaService } from '../../core/services/ia.service';
import { ResultadoResumo } from '../../core/models/resumo.model';
import { CarregandoComponent } from '../carregando/carregando.component';
import {
  criarLinkTimestampYoutube,
  formatarDuracao,
  gerarMarkdownResumo,
  obterNomeProvedor,
} from '../../shared/utils/video.util';

const TEMPO_CONFIRMACAO_COPIA_MS = 2200;

@Component({
  selector: 'app-resumo',
  imports: [CarregandoComponent],
  templateUrl: './resumo.component.html',
  styleUrl: './resumo.component.scss',
})
export class ResumoComponent implements OnInit {
  private readonly iaService = inject(IaService);
  private readonly configuracoesService = inject(ConfiguracoesService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly carregando = signal(true);
  readonly etapa = signal('Preparando análise do vídeo...');
  readonly erro = signal<string | null>(null);
  readonly resultado = signal<ResultadoResumo | null>(null);
  readonly copiado = signal(false);

  readonly formatarDuracao = formatarDuracao;
  readonly obterNomeProvedor = obterNomeProvedor;
  readonly criarLinkTimestampYoutube = criarLinkTimestampYoutube;

  private temporizadorCopia: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    this.destroyRef.onDestroy(() => {
      if (this.temporizadorCopia) {
        clearTimeout(this.temporizadorCopia);
      }
    });
  }

  ngOnInit(): void {
    const config = this.configuracoesService.obterConfigAtual();
    if (!config.modoDemo && (!config.chaveApi.trim() || !config.urlVideo.trim())) {
      this.router.navigate(['/']);
      return;
    }

    this.executarResumo();
  }

  executarResumo(): void {
    this.carregando.set(true);
    this.erro.set(null);
    this.resultado.set(null);
    this.etapa.set('Preparando análise do vídeo...');

    this.iaService
      .gerarResumo((novaEtapa) => this.etapa.set(novaEtapa))
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (resposta) => {
          this.resultado.set(resposta);
          this.carregando.set(false);
        },
        error: (erro: Error) => {
          this.erro.set(
            erro?.message || 'Não foi possível gerar o resumo. Verifique os dados e tente novamente.'
          );
          this.carregando.set(false);
        },
      });
  }

  async copiarMarkdown(): Promise<void> {
    const atual = this.resultado();
    if (!atual) return;

    await this.copiarTexto(gerarMarkdownResumo(atual));

    this.copiado.set(true);
    if (this.temporizadorCopia) {
      clearTimeout(this.temporizadorCopia);
    }
    this.temporizadorCopia = setTimeout(() => this.copiado.set(false), TEMPO_CONFIRMACAO_COPIA_MS);
  }

  voltar(): void {
    this.router.navigate(['/']);
  }

  private async copiarTexto(texto: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(texto);
    } catch {
      const areaTexto = document.createElement('textarea');
      areaTexto.value = texto;
      areaTexto.style.position = 'fixed';
      areaTexto.style.opacity = '0';
      document.body.appendChild(areaTexto);
      areaTexto.select();
      document.execCommand('copy');
      document.body.removeChild(areaTexto);
    }
  }
}
