# Sem Tempo Irmão

![Angular](https://img.shields.io/badge/Angular-DD0031?style=for-the-badge&logo=angular&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![SCSS](https://img.shields.io/badge/SCSS-CC6699?style=for-the-badge&logo=sass&logoColor=white)
![Gemini](https://img.shields.io/badge/Gemini-8E75B2?style=for-the-badge&logo=googlegemini&logoColor=white)
![OpenAI](https://img.shields.io/badge/OpenAI-412991?style=for-the-badge&logo=openai&logoColor=white)
![Claude](https://img.shields.io/badge/Claude-D97757?style=for-the-badge&logo=anthropic&logoColor=white)

O **Sem Tempo Irmão** é uma aplicação web minimalista para resumir vídeos direto ao ponto usando sua própria chave de API dos principais provedores de IA (**Google Gemini**, **OpenAI GPT** e **Anthropic Claude**), com Modo Demo imediato, timestamps clicáveis e cópia em Markdown.

## Como funciona

Cole o link do vídeo, escolha o provedor de IA e informe sua API Key. A resposta é estruturada em 4 seções fixas, adaptando automaticamente o foco ao tipo de vídeo (tutorial, aula, palestra, podcast, entrevista, review ou notícia):

1. **Visão Geral** — ideia central e objetivo em até 3 frases.
2. **Tópicos Principais** — blocos temáticos em ordem cronológica, com timestamps clicáveis (quando disponíveis) e bullet points objetivos.
3. **Detalhes Importantes** — números, datas, ferramentas, conceitos, exemplos práticos e alertas mencionados.
4. **Conclusão** — desfecho, veredito ou recomendação final.

### Como cada provedor lê o vídeo

- **Google Gemini:** analisa links públicos do YouTube nativamente via `file_data.file_uri`, mesmo em vídeos sem legendas.
- **OpenAI (GPT) e Anthropic (Claude):** extraem automaticamente as legendas e timestamps do YouTube via endpoint `/api/transcricao` (embutido no dev server local e pronto como Serverless Function na Vercel).
- **Transcrição manual (opcional):** qualquer provedor também aceita a transcrição colada manualmente para vídeos sem legendas ou de outras plataformas.

## Privacidade da API Key

Sua chave de API permanece apenas na memória da sessão atual do navegador e é enviada diretamente para a API oficial do provedor escolhido.

## Executar localmente

```bash
npm install
npm start
```

Acesse `http://localhost:4200`.

## Build de produção

```bash
npm run build
```
