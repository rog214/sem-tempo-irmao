import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Observable, catchError, delay, map, of, switchMap, throwError } from 'rxjs';
import { ConfiguracoesService } from './configuracoes.service';
import { VideoService } from './video.service';
import {
  MetadadosVideo,
  ProvedorIa,
  ResultadoResumo,
  ResumoVideo,
  TopicoPrincipal,
} from '../models/resumo.model';
import {
  construirPromptComTranscricao,
  construirPromptVideoNativo,
} from '../constants/prompts.constants';
import { RESUMO_DEMO } from '../constants/demo-resumo.constants';
import { extrairIdYoutube, obterNomeProvedor } from '../../shared/utils/video.util';

export class ErroTranscricaoIndisponivel extends Error {
  constructor(mensagem: string) {
    super(mensagem);
    this.name = 'ErroTranscricaoIndisponivel';
  }
}

const CONFIG_APIS = {
  gemini: {
    modelo: 'gemini-3.8-flash',
    urlBase: 'https://generativelanguage.googleapis.com/v1beta/models',
  },
  openai: {
    modelo: 'gpt-6-luna',
    url: 'https://api.openai.com/v1/chat/completions',
  },
  claude: {
    modelo: 'claude-sonnet-5-5',
    url: 'https://api.anthropic.com/v1/messages',
    versaoApi: '2023-06-01',
    maxTokens: 4096,
  },
} as const;

type ParteGemini = { text: string } | { file_data: { file_uri: string } };

interface RespostaGemini {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string }>;
    };
  }>;
}

interface RespostaOpenAi {
  choices?: Array<{
    message?: {
      content?: string;
    };
  }>;
}

interface RespostaClaude {
  content?: Array<{
    type?: string;
    text?: string;
  }>;
}

interface TopicoBruto {
  titulo?: unknown;
  timestamp?: unknown;
  pontos?: unknown;
}

interface ResumoBruto {
  tipoConteudo?: unknown;
  visaoGeral?: unknown;
  topicosPrincipais?: unknown;
  detalhesImportantes?: unknown;
  conclusao?: unknown;
}

@Injectable({
  providedIn: 'root',
})
export class IaService {
  private readonly http = inject(HttpClient);
  private readonly configuracoesService = inject(ConfiguracoesService);
  private readonly videoService = inject(VideoService);

  gerarResumo(aoAtualizarEtapa?: (etapa: string) => void): Observable<ResultadoResumo> {
    const config = this.configuracoesService.obterConfigAtual();

    if (config.modoDemo) {
      aoAtualizarEtapa?.('Carregando resumo demonstrativo...');
      return of({ ...RESUMO_DEMO, geradoEm: new Date().toISOString() }).pipe(delay(750));
    }

    const urlLimpa = config.urlVideo.trim();
    const chaveLimpa = config.chaveApi.trim();
    const transcricaoManual = config.transcricaoManual.trim();
    const idYoutube = extrairIdYoutube(urlLimpa);

    if (transcricaoManual.length > 0) {
      return this.gerarResumoComTranscricaoManual(
        config.provedor,
        urlLimpa,
        idYoutube,
        transcricaoManual,
        chaveLimpa,
        aoAtualizarEtapa
      );
    }

    if (config.provedor === 'gemini' && idYoutube) {
      return this.gerarResumoGeminiNativo(urlLimpa, chaveLimpa, aoAtualizarEtapa);
    }

    if (!idYoutube) {
      return throwError(
        () =>
          new ErroTranscricaoIndisponivel(
            'A extração automática funciona apenas com links públicos do YouTube. Cole a transcrição abaixo para gerar o resumo.'
          )
      );
    }

    return this.gerarResumoViaTranscricaoYoutube(
      config.provedor,
      urlLimpa,
      chaveLimpa,
      aoAtualizarEtapa
    );
  }

  private gerarResumoComTranscricaoManual(
    provedor: ProvedorIa,
    urlVideo: string,
    idYoutube: string | null,
    transcricao: string,
    chaveApi: string,
    aoAtualizarEtapa?: (etapa: string) => void
  ): Observable<ResultadoResumo> {
    aoAtualizarEtapa?.(`Estruturando resumo com ${obterNomeProvedor(provedor)}...`);

    const metadados$ = idYoutube
      ? this.videoService.obterDadosVideo(urlVideo, true)
      : of(this.videoService.criarMetadadosBasicos(urlVideo));

    return metadados$.pipe(
      switchMap((metadados) => {
        const prompt = construirPromptComTranscricao(
          {
            urlVideo: metadados.urlCanonica || urlVideo,
            titulo: metadados.titulo,
            canal: metadados.canal,
          },
          transcricao
        );

        return this.chamarProvedorTexto(provedor, prompt, chaveApi).pipe(
          map((resumo) => this.montarResultado(resumo, metadados, provedor))
        );
      }),
      catchError((erro) => this.falharComMensagemTratada(erro, provedor))
    );
  }

  private gerarResumoGeminiNativo(
    urlVideo: string,
    chaveApi: string,
    aoAtualizarEtapa?: (etapa: string) => void
  ): Observable<ResultadoResumo> {
    aoAtualizarEtapa?.('Conectando ao vídeo e analisando com Google Gemini...');

    return this.videoService.obterDadosVideo(urlVideo, true).pipe(
      switchMap((metadados) => {
        const prompt = construirPromptVideoNativo({
          urlVideo: metadados.urlCanonica,
          titulo: metadados.titulo,
          canal: metadados.canal,
        });

        const partes: ParteGemini[] = [
          { file_data: { file_uri: metadados.urlCanonica } },
          { text: prompt },
        ];

        return this.chamarGemini(partes, chaveApi).pipe(
          map((resumo) => this.montarResultado(resumo, metadados, 'gemini'))
        );
      }),
      catchError((erro) => this.falharComMensagemTratada(erro, 'gemini'))
    );
  }

  private gerarResumoViaTranscricaoYoutube(
    provedor: ProvedorIa,
    urlVideo: string,
    chaveApi: string,
    aoAtualizarEtapa?: (etapa: string) => void
  ): Observable<ResultadoResumo> {
    aoAtualizarEtapa?.('Extraindo legendas e timestamps do vídeo...');

    return this.videoService.obterDadosVideo(urlVideo, false).pipe(
      switchMap((dadosVideo) => {
        if (!dadosVideo.temTranscricao || !dadosVideo.transcricao) {
          return throwError(
            () =>
              new ErroTranscricaoIndisponivel(
                `Não foi possível extrair legendas públicas deste vídeo para ${obterNomeProvedor(provedor)} (o vídeo pode não ter legendas ou o YouTube bloqueou a coleta automática).`
              )
          );
        }

        aoAtualizarEtapa?.(`Estruturando resumo com ${obterNomeProvedor(provedor)}...`);

        const prompt = construirPromptComTranscricao(
          {
            urlVideo: dadosVideo.urlCanonica,
            titulo: dadosVideo.titulo,
            canal: dadosVideo.canal,
          },
          dadosVideo.transcricao
        );

        return this.chamarProvedorTexto(provedor, prompt, chaveApi).pipe(
          map((resumo) => this.montarResultado(resumo, dadosVideo, provedor))
        );
      }),
      catchError((erro) => this.falharComMensagemTratada(erro, provedor))
    );
  }

  private chamarProvedorTexto(
    provedor: ProvedorIa,
    prompt: string,
    chaveApi: string
  ): Observable<ResumoVideo> {
    if (provedor === 'gemini') {
      return this.chamarGemini([{ text: prompt }], chaveApi);
    }
    if (provedor === 'claude') {
      return this.chamarClaude(prompt, chaveApi);
    }
    return this.chamarOpenAi(prompt, chaveApi);
  }

  private chamarGemini(partes: ParteGemini[], chaveApi: string): Observable<ResumoVideo> {
    const { urlBase, modelo } = CONFIG_APIS.gemini;
    const url = `${urlBase}/${modelo}:generateContent?key=${encodeURIComponent(chaveApi)}`;
    const corpo = {
      contents: [{ parts: partes }],
      generationConfig: { responseMimeType: 'application/json' },
    };

    return this.http.post<RespostaGemini>(url, corpo).pipe(
      map((resposta) => {
        const texto = resposta.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
        return this.normalizarResumo(this.extrairJson(texto));
      })
    );
  }

  private chamarOpenAi(prompt: string, chaveApi: string): Observable<ResumoVideo> {
    const { url, modelo } = CONFIG_APIS.openai;
    const corpo = {
      model: modelo,
      messages: [{ role: 'user', content: prompt }],
      response_format: { type: 'json_object' },
    };
    const cabecalhos = {
      Authorization: `Bearer ${chaveApi}`,
      'Content-Type': 'application/json',
    };

    return this.http.post<RespostaOpenAi>(url, corpo, { headers: cabecalhos }).pipe(
      map((resposta) => {
        const conteudo = resposta.choices?.[0]?.message?.content ?? '';
        return this.normalizarResumo(this.extrairJson(conteudo));
      })
    );
  }

  private chamarClaude(prompt: string, chaveApi: string): Observable<ResumoVideo> {
    const { url, modelo, versaoApi, maxTokens } = CONFIG_APIS.claude;
    const corpo = {
      model: modelo,
      max_tokens: maxTokens,
      messages: [{ role: 'user', content: prompt }],
    };
    const cabecalhos = {
      'x-api-key': chaveApi,
      'anthropic-version': versaoApi,
      'anthropic-dangerous-direct-browser-access': 'true',
      'Content-Type': 'application/json',
    };

    return this.http.post<RespostaClaude>(url, corpo, { headers: cabecalhos }).pipe(
      map((resposta) => {
        const blocoTexto = resposta.content?.find((item) => item.type === 'text');
        return this.normalizarResumo(this.extrairJson(blocoTexto?.text ?? ''));
      })
    );
  }

  private montarResultado(
    resumo: ResumoVideo,
    video: MetadadosVideo,
    provedor: ProvedorIa
  ): ResultadoResumo {
    return {
      resumo,
      video,
      provedor,
      modoDemo: false,
      geradoEm: new Date().toISOString(),
    };
  }

  private extrairJson(texto: string): ResumoBruto {
    const textoLimpo = texto
      .trim()
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();

    const inicio = textoLimpo.indexOf('{');
    const fim = textoLimpo.lastIndexOf('}');
    const jsonBruto = inicio !== -1 && fim !== -1 ? textoLimpo.slice(inicio, fim + 1) : textoLimpo;

    return JSON.parse(jsonBruto) as ResumoBruto;
  }

  private normalizarResumo(bruto: ResumoBruto): ResumoVideo {
    const topicos: TopicoPrincipal[] = Array.isArray(bruto.topicosPrincipais)
      ? bruto.topicosPrincipais
          .filter((item): item is TopicoBruto => typeof item === 'object' && item !== null)
          .filter((item) => typeof item.titulo === 'string' && item.titulo.trim().length > 0)
          .map((item) => ({
            titulo: String(item.titulo).trim(),
            timestamp: item.timestamp ? String(item.timestamp).trim() : null,
            pontos: Array.isArray(item.pontos)
              ? item.pontos.map((ponto) => String(ponto).trim()).filter(Boolean)
              : [],
          }))
      : [];

    const detalhes: string[] = Array.isArray(bruto.detalhesImportantes)
      ? bruto.detalhesImportantes.map((detalhe) => String(detalhe).trim()).filter(Boolean)
      : [];

    const visaoGeral = String(bruto.visaoGeral ?? '').trim();
    if (!visaoGeral && topicos.length === 0) {
      throw new Error('A IA retornou uma resposta inesperada. Tente gerar novamente.');
    }

    return {
      tipoConteudo: bruto.tipoConteudo ? String(bruto.tipoConteudo).trim() : 'Vídeo',
      visaoGeral,
      topicosPrincipais: topicos,
      detalhesImportantes: detalhes,
      conclusao: String(bruto.conclusao ?? '').trim(),
    };
  }

  private falharComMensagemTratada(erro: unknown, provedor: ProvedorIa): Observable<never> {
    if (erro instanceof ErroTranscricaoIndisponivel) {
      return throwError(() => erro);
    }
    return throwError(() => new Error(this.traduzirErro(erro, provedor)));
  }

  private traduzirErro(erro: unknown, provedor: ProvedorIa): string {
    const nome = obterNomeProvedor(provedor);

    if (erro instanceof HttpErrorResponse) {
      const mensagemApi = this.extrairMensagemApi(erro.error);

      if (erro.status === 401 || erro.status === 403) {
        return `Chave de API inválida ou sem permissão em ${nome}. Verifique sua chave e tente novamente.`;
      }
      if (erro.status === 429) {
        return `Limite de requisições ou créditos atingido em ${nome}. Aguarde um momento ou verifique sua cota.`;
      }
      if (erro.status === 400 && mensagemApi) {
        return `Não foi possível processar a requisição em ${nome}: ${mensagemApi}`;
      }
      if (erro.status === 0) {
        return `Falha de conexão com ${nome}. Verifique sua internet ou se alguma extensão do navegador bloqueou a requisição.`;
      }
      if (mensagemApi) {
        return `Erro em ${nome}: ${mensagemApi}`;
      }
    }

    if (erro instanceof Error && erro.message) {
      return erro.message;
    }

    return 'Não foi possível gerar o resumo agora. Verifique o link do vídeo e sua chave de API.';
  }

  private extrairMensagemApi(corpoErro: unknown): string {
    if (typeof corpoErro === 'string') return corpoErro;
    if (typeof corpoErro === 'object' && corpoErro !== null) {
      const obj = corpoErro as { error?: { message?: string }; erro?: string };
      return obj.error?.message || obj.erro || '';
    }
    return '';
  }
}
