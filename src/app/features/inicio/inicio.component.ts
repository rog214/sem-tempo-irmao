import { Component, HostListener, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormBuilder,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { Router } from '@angular/router';
import { ConfiguracoesService } from '../../core/services/configuracoes.service';
import { ProvedorIa } from '../../core/models/resumo.model';
import { ehUrlHttpValida, extrairIdYoutube } from '../../shared/utils/video.util';

const URL_VIDEO_DEMO = 'https://www.youtube.com/watch?v=aircAruvnKk';

function validarUrlVideo(controle: AbstractControl): ValidationErrors | null {
  const valor = String(controle.value ?? '').trim();
  if (!valor) return null;
  return ehUrlHttpValida(valor) ? null : { urlInvalida: true };
}

function validarLinkOuTranscricao(grupo: AbstractControl): ValidationErrors | null {
  const modoDemo = !!grupo.get('modoDemo')?.value;
  if (modoDemo) return null;

  const url = String(grupo.get('urlVideo')?.value ?? '').trim();
  const transcricao = String(grupo.get('transcricaoManual')?.value ?? '').trim();

  return url.length > 0 || transcricao.length > 0 ? null : { origemObrigatoria: true };
}

interface OpcaoProvedor {
  id: ProvedorIa;
  rotulo: string;
}

@Component({
  selector: 'app-inicio',
  imports: [ReactiveFormsModule],
  templateUrl: './inicio.component.html',
  styleUrl: './inicio.component.scss',
})
export class InicioComponent implements OnInit, OnDestroy {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly configuracoesService = inject(ConfiguracoesService);

  readonly provedores: readonly OpcaoProvedor[] = [
    { id: 'gemini', rotulo: 'Gemini' },
    { id: 'openai', rotulo: 'GPT' },
    { id: 'claude', rotulo: 'Claude' },
  ];

  readonly secoesEstrutura = [
    { numero: '01', titulo: 'Visão Geral' },
    { numero: '02', titulo: 'Tópicos & Timestamps' },
    { numero: '03', titulo: 'Detalhes Importantes' },
    { numero: '04', titulo: 'Conclusão' },
  ] as const;

  readonly formulario: FormGroup;
  readonly mostrarChave = signal(false);
  readonly mostrarTranscricaoOpcional = signal(false);
  readonly modoDemoAtivo = signal(false);
  readonly provedorAtual = signal<ProvedorIa>('gemini');
  readonly idYoutubeDetectado = signal<string | null>(null);
  readonly podeEnviar = signal(false);
  readonly temUrlPreenchida = signal(false);
  readonly urlDetectadaAutomaticamente = signal(false);
  readonly animacaoColado = signal(false);

  readonly provedorUsaTranscricao = computed(() => this.provedorAtual() !== 'gemini');

  readonly exibirCampoTranscricao = computed(
    () =>
      !this.modoDemoAtivo() &&
      (this.provedorUsaTranscricao() || this.mostrarTranscricaoOpcional())
  );

  readonly miniaturaPrevia = computed(() => {
    const id = this.idYoutubeDetectado();
    return id ? `https://i.ytimg.com/vi/${id}/mqdefault.jpg` : null;
  });

  private urlAnteriorAntesDemo = '';
  private ultimoLinkLimpo = '';
  private timerAnimacaoColado: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    const configAtual = this.configuracoesService.obterConfigAtual();
    const urlInicial = configAtual.urlVideo === URL_VIDEO_DEMO ? '' : configAtual.urlVideo;
    this.urlAnteriorAntesDemo = urlInicial;

    this.formulario = this.fb.group(
      {
        modoDemo: [configAtual.modoDemo],
        provedor: [configAtual.provedor, Validators.required],
        chaveApi: [configAtual.chaveApi, Validators.required],
        urlVideo: [urlInicial, [validarUrlVideo]],
        transcricaoManual: [configAtual.transcricaoManual],
      },
      { validators: validarLinkOuTranscricao }
    );

    if (configAtual.transcricaoManual.trim().length > 0) {
      this.mostrarTranscricaoOpcional.set(true);
    }

    this.aplicarEstadoDemo(configAtual.modoDemo);
    this.sincronizarSinais();

    this.formulario
      .get('modoDemo')
      ?.valueChanges.pipe(takeUntilDestroyed())
      .subscribe((ativo: boolean) => {
        this.aplicarEstadoDemo(!!ativo);
        this.sincronizarSinais();
      });

    this.formulario.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => {
      this.sincronizarSinais();
    });

    this.formulario.statusChanges.pipe(takeUntilDestroyed()).subscribe(() => {
      this.sincronizarSinais();
    });
  }

  ngOnInit(): void {
    void this.tentarPreencherUrlDaAreaTransferencia();
  }

  ngOnDestroy(): void {
    if (this.timerAnimacaoColado) {
      clearTimeout(this.timerAnimacaoColado);
    }
  }

  @HostListener('window:focus')
  aoFocarJanela(): void {
    void this.tentarPreencherUrlDaAreaTransferencia();
  }

  get dicaProvedor(): string {
    if (this.modoDemoAtivo()) {
      return 'Modo demonstração ativo — nenhuma chamada externa será feita.';
    }
    if (this.urlDetectadaAutomaticamente()) {
      return 'Link detectado automaticamente da área de transferência.';
    }
    if (this.provedorAtual() === 'gemini') {
      return 'Analisa links públicos do YouTube diretamente, sem depender de legendas.';
    }
    return 'Opcional se colar a transcrição abaixo. Mantém título e timestamps clicáveis.';
  }

  get erroUrlVisivel(): boolean {
    const controle = this.formulario.get('urlVideo');
    return (
      !this.modoDemoAtivo() && !!controle && controle.touched && !!controle.errors?.['urlInvalida']
    );
  }

  selecionarProvedor(provedor: ProvedorIa): void {
    this.formulario.get('provedor')?.setValue(provedor);
    this.sincronizarSinais();
  }

  alternarVisibilidadeChave(): void {
    this.mostrarChave.update((visivel) => !visivel);
  }

  alternarTranscricaoManual(): void {
    this.mostrarTranscricaoOpcional.update((visivel) => !visivel);
  }

  limparUrlVideo(): void {
    const urlCtrl = this.formulario.get('urlVideo');
    if (!urlCtrl || this.modoDemoAtivo()) return;

    const valorAtual = String(urlCtrl.value ?? '').trim();
    if (valorAtual) {
      this.ultimoLinkLimpo = valorAtual;
    }

    this.urlAnteriorAntesDemo = '';
    this.urlDetectadaAutomaticamente.set(false);
    this.animacaoColado.set(false);
    urlCtrl.setValue('');
    urlCtrl.markAsUntouched();
    this.sincronizarSinais();
  }

  aoDigitarUrl(): void {
    if (this.urlDetectadaAutomaticamente()) {
      this.urlDetectadaAutomaticamente.set(false);
    }
    if (this.animacaoColado()) {
      this.animacaoColado.set(false);
    }
  }

  resumirVideo(): void {
    this.formulario.markAllAsTouched();
    this.sincronizarSinais();

    if (this.formulario.invalid) return;

    const valores = this.formulario.getRawValue();
    const modoDemo = !!valores.modoDemo;

    this.configuracoesService.atualizarConfig({
      modoDemo,
      provedor: valores.provedor as ProvedorIa,
      chaveApi: String(valores.chaveApi ?? '').trim(),
      urlVideo: modoDemo ? this.urlAnteriorAntesDemo : String(valores.urlVideo ?? '').trim(),
      transcricaoManual: String(valores.transcricaoManual ?? '').trim(),
    });

    this.router.navigate(['/resumo']);
  }

  private aplicarEstadoDemo(ativo: boolean): void {
    const chaveCtrl = this.formulario.get('chaveApi');
    const urlCtrl = this.formulario.get('urlVideo');
    const transcricaoCtrl = this.formulario.get('transcricaoManual');

    this.modoDemoAtivo.set(ativo);

    if (ativo) {
      const valorAtual = String(urlCtrl?.value ?? '').trim();
      if (valorAtual && valorAtual !== URL_VIDEO_DEMO) {
        this.urlAnteriorAntesDemo = valorAtual;
      }

      chaveCtrl?.clearValidators();
      chaveCtrl?.updateValueAndValidity({ emitEvent: false });

      urlCtrl?.clearValidators();
      urlCtrl?.setValue(URL_VIDEO_DEMO, { emitEvent: false });
      urlCtrl?.disable({ emitEvent: false });
      urlCtrl?.updateValueAndValidity({ emitEvent: false });

      transcricaoCtrl?.disable({ emitEvent: false });
    } else {
      chaveCtrl?.setValidators(Validators.required);
      chaveCtrl?.updateValueAndValidity({ emitEvent: false });

      urlCtrl?.enable({ emitEvent: false });
      urlCtrl?.setValidators([validarUrlVideo]);
      urlCtrl?.setValue(this.urlAnteriorAntesDemo, { emitEvent: false });
      urlCtrl?.updateValueAndValidity({ emitEvent: false });

      transcricaoCtrl?.enable({ emitEvent: false });
    }

    this.formulario.updateValueAndValidity({ emitEvent: false });
  }

  private async tentarPreencherUrlDaAreaTransferencia(): Promise<void> {
    if (this.modoDemoAtivo()) return;
    if (typeof navigator === 'undefined' || !navigator.clipboard?.readText) return;
    if (typeof document !== 'undefined' && !document.hasFocus()) return;

    const urlCtrl = this.formulario.get('urlVideo');
    if (!urlCtrl || urlCtrl.disabled) return;
    if (String(urlCtrl.value ?? '').trim().length > 0) return;

    try {
      if (navigator.permissions?.query) {
        const permissao = await navigator.permissions.query({
          name: 'clipboard-read' as PermissionName,
        });
        if (permissao.state === 'denied') return;
      }

      const texto = (await navigator.clipboard.readText()).trim();
      if (!texto || texto === this.ultimoLinkLimpo) return;
      if (!ehUrlHttpValida(texto)) return;

      urlCtrl.setValue(texto);
      urlCtrl.markAsDirty();
      this.urlDetectadaAutomaticamente.set(true);
      this.dispararAnimacaoColado();
      this.sincronizarSinais();
    } catch {
      return;
    }
  }

  private dispararAnimacaoColado(): void {
    if (this.timerAnimacaoColado) {
      clearTimeout(this.timerAnimacaoColado);
    }
    this.animacaoColado.set(true);
    this.timerAnimacaoColado = setTimeout(() => {
      this.animacaoColado.set(false);
      this.timerAnimacaoColado = null;
    }, 2200);
  }

  private sincronizarSinais(): void {
    const valores = this.formulario.getRawValue();
    const urlAtual = String(valores.urlVideo ?? '').trim();
    this.provedorAtual.set((valores.provedor as ProvedorIa) || 'gemini');
    this.idYoutubeDetectado.set(extrairIdYoutube(urlAtual));
    this.temUrlPreenchida.set(urlAtual.length > 0);
    this.podeEnviar.set(this.formulario.valid);
  }
}
