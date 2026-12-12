const path = require('node:path');
const { pathToFileURL } = require('node:url');

let moduloTranscricaoPromise = null;

function carregarModuloTranscricao() {
  if (!moduloTranscricaoPromise) {
    const caminho = pathToFileURL(path.join(__dirname, 'server', 'transcricao.mjs')).href;
    moduloTranscricaoPromise = import(caminho);
  }
  return moduloTranscricaoPromise;
}

module.exports = {
  '/api/transcricao': {
    target: 'http://localhost:4200',
    secure: false,
    bypass: async (req, res) => {
      if (!req.url || !req.url.startsWith('/api/transcricao')) {
        return req.url;
      }

      try {
        const parsed = new URL(req.url, 'http://localhost');
        const videoUrl = parsed.searchParams.get('url') || '';
        const metadataOnly =
          parsed.searchParams.get('metadataOnly') === '1' ||
          parsed.searchParams.get('metadataOnly') === 'true';

        if (!videoUrl) {
          res.statusCode = 400;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify({ erro: 'Informe o parâmetro "url" do vídeo.' }));
          return false;
        }

        const { extrairDadosYoutube } = await carregarModuloTranscricao();
        const dados = await extrairDadosYoutube(videoUrl, { metadataOnly });

        res.statusCode = 200;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        res.end(JSON.stringify(dados));
        return false;
      } catch (err) {
        res.statusCode = err?.statusCode || 500;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(
          JSON.stringify({
            erro: err?.message || 'Não foi possível extrair os dados do vídeo.',
          })
        );
        return false;
      }
    },
  },
};
