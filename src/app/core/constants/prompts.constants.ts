export const INSTRUCOES_BASE_RESUMO = `Analise o vídeo abaixo e faça um resumo estruturado e direto ao ponto, garantindo que nenhum tópico principal, argumento importante ou detalhe relevante seja omitido.

Ignore introduções longas, patrocinadores, pedidos de inscrição e qualquer enrolação. Adapte o foco automaticamente ao tipo de conteúdo (se for tutorial, destaque o passo a passo; se for aula ou palestra, os conceitos; se for podcast ou entrevista, os principais argumentos; se for review ou notícia, os fatos, prós e contras).

Estruture a resposta exatamente assim:

1. Visão Geral: Resuma a ideia central e o objetivo do vídeo em até 3 frases.
2. Tópicos Principais: Divida o vídeo por blocos temáticos (na ordem em que aparecem). Para cada bloco, coloque um título claro, o timestamp aproximado (se disponível) e explique os pontos essenciais em bullet points objetivos.
3. Detalhes Importantes: Liste números, datas, ferramentas, conceitos, exemplos práticos ou alertas relevantes mencionados.
4. Conclusão: Apresente o desfecho, veredito ou recomendação final do vídeo.`;

const ESQUEMA_JSON = `Responda OBRIGATORIAMENTE em Português do Brasil (pt-BR) e retorne APENAS um objeto JSON válido (sem texto antes ou depois, sem blocos de markdown), seguindo exatamente este formato:

{
  "tipoConteudo": "Tipo detectado em 1 ou 2 palavras (ex: Tutorial, Aula, Palestra, Podcast, Entrevista, Review, Notícia, Análise)",
  "visaoGeral": "Resumo da ideia central e do objetivo do vídeo em até 3 frases diretas.",
  "topicosPrincipais": [
    {
      "titulo": "Título claro do bloco temático",
      "timestamp": "MM:SS ou HH:MM:SS aproximado (ou null se não estiver disponível)",
      "pontos": [
        "Bullet point objetivo explicando um ponto essencial",
        "Outro ponto essencial sem enrolação"
      ]
    }
  ],
  "detalhesImportantes": [
    "Número, data, ferramenta, conceito, exemplo prático ou alerta relevante mencionado"
  ],
  "conclusao": "Desfecho, veredito ou recomendação final do vídeo."
}`;

interface ContextoPromptVideo {
  urlVideo?: string;
  titulo?: string;
  canal?: string;
}

function montarContextoVideo({ urlVideo, titulo, canal }: ContextoPromptVideo): string {
  return [
    urlVideo ? `Link do vídeo: ${urlVideo}` : '',
    titulo ? `Título: ${titulo}` : '',
    canal ? `Canal: ${canal}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

export function construirPromptVideoNativo(contexto: ContextoPromptVideo): string {
  return `${INSTRUCOES_BASE_RESUMO}

---
CONTEXTO DO VÍDEO:
${montarContextoVideo(contexto)}
---

${ESQUEMA_JSON}`;
}

export function construirPromptComTranscricao(
  contexto: ContextoPromptVideo,
  transcricao: string
): string {
  return `${INSTRUCOES_BASE_RESUMO}

---
CONTEXTO DO VÍDEO:
${montarContextoVideo(contexto)}

TRANSCRIÇÃO DO VÍDEO:
${transcricao}
---

${ESQUEMA_JSON}`;
}
