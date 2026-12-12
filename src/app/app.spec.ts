import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';
import {
  converterTimestampParaSegundos,
  criarLinkTimestampYoutube,
  extrairIdYoutube,
  formatarDuracao,
  gerarMarkdownResumo,
  obterNomeProvedor,
} from './shared/utils/video.util';
import { RESUMO_DEMO } from './core/constants/demo-resumo.constants';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter([])],
    }).compileComponents();
  });

  it('deve criar a aplicacao', () => {
    const fixture = TestBed.createComponent(App);
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('deve renderizar o botao de alternar tema e o rodape centralizado', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.alternador-tema')).toBeTruthy();
    expect(compiled.querySelector('footer')?.textContent).toContain('Roger');
  });
});

describe('video.util', () => {
  it('extrai ID de diferentes formatos de URL do YouTube', () => {
    expect(extrairIdYoutube('https://www.youtube.com/watch?v=aircAruvnKk')).toBe('aircAruvnKk');
    expect(extrairIdYoutube('https://youtu.be/aircAruvnKk?si=abc')).toBe('aircAruvnKk');
    expect(extrairIdYoutube('https://www.youtube.com/shorts/aircAruvnKk')).toBe('aircAruvnKk');
    expect(extrairIdYoutube('https://vimeo.com/123456')).toBeNull();
  });

  it('converte timestamps em segundos e cria links clicaveis do YouTube', () => {
    expect(converterTimestampParaSegundos('02:45')).toBe(165);
    expect(converterTimestampParaSegundos('1:05:10')).toBe(3910);
    expect(criarLinkTimestampYoutube('aircAruvnKk', '02:45')).toBe(
      'https://www.youtube.com/watch?v=aircAruvnKk&t=165s'
    );
  });

  it('retorna nomes amigaveis dos provedores e gera Markdown com as 4 secoes', () => {
    expect(obterNomeProvedor('gemini')).toBe('Google Gemini');
    expect(obterNomeProvedor('openai')).toBe('OpenAI (GPT)');
    expect(obterNomeProvedor('claude')).toBe('Anthropic (Claude)');
    expect(formatarDuracao(1120)).toBe('18min 40s');

    const markdown = gerarMarkdownResumo(RESUMO_DEMO);
    expect(markdown).toContain('## 1. Visão Geral');
    expect(markdown).toContain('## 2. Tópicos Principais');
    expect(markdown).toContain('## 3. Detalhes Importantes');
    expect(markdown).toContain('## 4. Conclusão');
  });
});
