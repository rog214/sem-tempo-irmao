export type ProvedorIa = 'gemini' | 'openai' | 'claude';

export interface ConfiguracoesResumo {
  provedor: ProvedorIa;
  chaveApi: string;
  urlVideo: string;
  transcricaoManual: string;
  modoDemo: boolean;
}

export interface MetadadosVideo {
  videoId: string | null;
  urlOriginal: string;
  urlCanonica: string;
  titulo: string;
  canal: string;
  duracaoSegundos: number | null;
  thumbnailUrl: string | null;
  idiomaLegenda: string | null;
}

export interface RespostaTranscricao extends MetadadosVideo {
  transcricao: string;
  temTranscricao: boolean;
}

export interface TopicoPrincipal {
  titulo: string;
  timestamp?: string | null;
  pontos: string[];
}

export interface ResumoVideo {
  tipoConteudo: string;
  visaoGeral: string;
  topicosPrincipais: TopicoPrincipal[];
  detalhesImportantes: string[];
  conclusao: string;
}

export interface ResultadoResumo {
  resumo: ResumoVideo;
  video: MetadadosVideo;
  provedor: ProvedorIa;
  modoDemo: boolean;
  geradoEm: string;
}
