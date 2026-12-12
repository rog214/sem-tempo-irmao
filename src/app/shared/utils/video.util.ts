import { ProvedorIa, ResultadoResumo } from '../../core/models/resumo.model';

const REGEX_ID_YOUTUBE = /^[a-zA-Z0-9_-]{11}$/;
const CAMINHOS_VIDEO_YOUTUBE = new Set(['shorts', 'embed', 'live', 'v']);

const NOMES_PROVEDORES: Record<ProvedorIa, string> = {
  gemini: 'Google Gemini',
  openai: 'OpenAI (GPT)',
  claude: 'Anthropic (Claude)',
};

export function extrairIdYoutube(urlBruta: string): string | null {
  if (!urlBruta || typeof urlBruta !== 'string') return null;

  const urlLimpa = urlBruta.trim();
  if (REGEX_ID_YOUTUBE.test(urlLimpa)) return urlLimpa;

  try {
    const url = new URL(urlLimpa);
    const dominio = url.hostname.replace(/^www\./, '').replace(/^m\./, '');

    if (dominio === 'youtu.be') {
      const id = url.pathname.split('/').filter(Boolean)[0];
      return id && REGEX_ID_YOUTUBE.test(id) ? id : null;
    }

    if (dominio === 'youtube.com' || dominio === 'youtube-nocookie.com') {
      const parametroV = url.searchParams.get('v');
      if (parametroV && REGEX_ID_YOUTUBE.test(parametroV)) return parametroV;

      const segmentos = url.pathname.split('/').filter(Boolean);
      if (segmentos.length >= 2 && CAMINHOS_VIDEO_YOUTUBE.has(segmentos[0])) {
        return REGEX_ID_YOUTUBE.test(segmentos[1]) ? segmentos[1] : null;
      }
    }
  } catch {
    return null;
  }

  return null;
}

export function normalizarUrlYoutube(urlBruta: string): string | null {
  const id = extrairIdYoutube(urlBruta);
  return id ? `https://www.youtube.com/watch?v=${id}` : null;
}

export function ehUrlHttpValida(urlBruta: string): boolean {
  if (!urlBruta || typeof urlBruta !== 'string') return false;
  try {
    const url = new URL(urlBruta.trim());
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

export function formatarDuracao(segundos: number | null | undefined): string {
  if (!segundos || segundos <= 0) return '';

  const total = Math.floor(segundos);
  const horas = Math.floor(total / 3600);
  const minutos = Math.floor((total % 3600) / 60);
  const segs = total % 60;

  if (horas > 0) {
    return `${horas}h ${String(minutos).padStart(2, '0')}min`;
  }
  if (minutos > 0) {
    return `${minutos}min ${segs > 0 ? `${String(segs).padStart(2, '0')}s` : ''}`.trim();
  }
  return `${segs}s`;
}

export function converterTimestampParaSegundos(timestamp?: string | null): number | null {
  if (!timestamp) return null;

  const correspondencia = timestamp.match(/(\d{1,2}):(\d{2})(?::(\d{2}))?/);
  if (!correspondencia) return null;

  if (correspondencia[3] !== undefined) {
    const horas = Number(correspondencia[1]);
    const minutos = Number(correspondencia[2]);
    const segundos = Number(correspondencia[3]);
    return horas * 3600 + minutos * 60 + segundos;
  }

  const minutos = Number(correspondencia[1]);
  const segundos = Number(correspondencia[2]);
  return minutos * 60 + segundos;
}

export function criarLinkTimestampYoutube(
  videoId: string | null,
  timestamp?: string | null
): string | null {
  if (!videoId) return null;
  const segundos = converterTimestampParaSegundos(timestamp);
  if (segundos === null) return null;
  return `https://www.youtube.com/watch?v=${videoId}&t=${segundos}s`;
}

export function obterNomeProvedor(provedor: ProvedorIa): string {
  return NOMES_PROVEDORES[provedor] ?? provedor;
}

export function gerarMarkdownResumo(resultado: ResultadoResumo): string {
  const { resumo, video } = resultado;
  const linhas: string[] = [];

  linhas.push(`# ${video.titulo || 'Resumo do Vídeo'}`);
  if (video.canal || video.urlCanonica) {
    const metadados = [video.canal, video.urlCanonica].filter(Boolean).join(' · ');
    linhas.push(`> ${metadados}`);
  }
  linhas.push('');

  linhas.push('## 1. Visão Geral');
  linhas.push(resumo.visaoGeral);
  linhas.push('');

  linhas.push('## 2. Tópicos Principais');
  for (const topico of resumo.topicosPrincipais) {
    const marcadorTempo = topico.timestamp ? ` (${topico.timestamp})` : '';
    linhas.push(`### ${topico.titulo}${marcadorTempo}`);
    for (const ponto of topico.pontos) {
      linhas.push(`- ${ponto}`);
    }
    linhas.push('');
  }

  linhas.push('## 3. Detalhes Importantes');
  for (const detalhe of resumo.detalhesImportantes) {
    linhas.push(`- ${detalhe}`);
  }
  linhas.push('');

  linhas.push('## 4. Conclusão');
  linhas.push(resumo.conclusao);

  return linhas.join('\n').trim();
}
