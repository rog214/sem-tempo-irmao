import { ResultadoResumo } from '../models/resumo.model';

export const RESUMO_DEMO: ResultadoResumo = {
  modoDemo: true,
  provedor: 'gemini',
  geradoEm: new Date().toISOString(),
  video: {
    videoId: 'aircAruvnKk',
    urlOriginal: 'https://www.youtube.com/watch?v=aircAruvnKk',
    urlCanonica: 'https://www.youtube.com/watch?v=aircAruvnKk',
    titulo: 'But what is a neural network? | Deep learning chapter 1',
    canal: '3Blue1Brown',
    duracaoSegundos: 1120,
    thumbnailUrl: 'https://i.ytimg.com/vi/aircAruvnKk/hqdefault.jpg',
    idiomaLegenda: 'pt-BR',
  },
  resumo: {
    tipoConteudo: 'Aula',
    visaoGeral:
      'A aula desmistifica o funcionamento interno de uma rede neural clássica (multilayer perceptron) usando o reconhecimento de dígitos manuscritos como fio condutor. O foco é construir intuição visual sobre camadas, pesos, vieses e ativações antes de entrar na matemática de treinamento.',
    topicosPrincipais: [
      {
        titulo: 'O problema do reconhecimento de dígitos',
        timestamp: '00:04',
        pontos: [
          'Uma grade simples de 28×28 pixels gera 784 valores de escala de cinza entre 0 e 1, formando a camada de entrada.',
          'O cérebro reconhece um "3" mal desenhado instantaneamente, mas escrever regras fixas em código tradicional para cobrir todas as variações é inviável.',
        ],
      },
      {
        titulo: 'Arquitetura em camadas e neurônios',
        timestamp: '02:45',
        pontos: [
          'Um neurônio é simplesmente um número (ativação) entre 0 e 1.',
          'A rede de exemplo tem 784 neurônios de entrada, duas camadas ocultas com 16 neurônios cada e 10 neurônios de saída representando os dígitos de 0 a 9.',
          'As ativações de uma camada determinam diretamente as ativações da próxima, propagando padrões simples até a decisão final.',
        ],
      },
      {
        titulo: 'Como camadas ocultas decompõem padrões',
        timestamp: '05:30',
        pontos: [
          'A intuição central é hierárquica: a primeira camada oculta detecta pequenas bordas e traços locais.',
          'A segunda camada oculta combina essas bordas em subcomponentes maiores, como loops superiores e hastes retas.',
          'A camada final combina esses subcomponentes para pontuar qual dígito está presente na imagem.',
        ],
      },
      {
        titulo: 'Pesos, vieses e a função de ativação',
        timestamp: '08:15',
        pontos: [
          'Cada conexão entre neurônios possui um peso numérico: pesos positivos buscam pixels acesos e pesos negativos penalizam pixels onde não deveria haver traço.',
          'A soma ponderada recebe um viés (bias), que controla quão alta a soma precisa ser para o neurônio realmente "disparar".',
          'Uma função não-linear (como sigmoide ou ReLU) comprime o resultado para a faixa de ativação esperada.',
        ],
      },
      {
        titulo: 'Notação matricial e o que significa "aprender"',
        timestamp: '13:30',
        pontos: [
          'A rede de exemplo possui exatamente 13.002 parâmetros ajustáveis (pesos e vieses).',
          'Todo o cálculo de uma camada para a próxima pode ser expresso de forma compacta como multiplicação de matriz por vetor mais vetor de viés: σ(Wa + b).',
          'Aprender, na prática, significa encontrar automaticamente os valores ideais desses 13.002 parâmetros com base em dados de treino.',
        ],
      },
    ],
    detalhesImportantes: [
      'Dataset clássico MNIST: imagens de 28×28 pixels (784 entradas por imagem).',
      'Arquitetura demonstrada: 784 → 16 → 16 → 10 neurônios, totalizando 13.002 pesos e vieses.',
      'Fórmula compacta por camada: a⁽¹⁾ = σ(W · a⁽⁰⁾ + b).',
      'Sigmoide é usada na explicação histórica, mas redes modernas costumam preferir ReLU (Rectified Linear Unit) por facilitar o treinamento em redes profundas.',
      'Alerta importante: na prática, camadas ocultas raramente aprendem padrões tão limpos e interpretáveis quanto "loops" e "bordas" perfeitas.',
    ],
    conclusao:
      'Uma rede neural não é mágica: é uma função matemática composta por milhares de pesos e vieses encadeados em camadas. O vídeo conclui preparando o terreno para o próximo capítulo, que explica como o algoritmo de backpropagation e o gradiente descendente ajustam automaticamente esses 13.002 números.',
  },
};
