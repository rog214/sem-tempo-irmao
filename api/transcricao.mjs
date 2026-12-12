import { extrairDadosYoutube } from '../server/transcricao.mjs';

export default async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'GET') {
    res.status(405).json({ erro: 'Método não permitido.' });
    return;
  }

  const url = typeof req.query?.url === 'string' ? req.query.url : '';
  const metadataOnly = req.query?.metadataOnly === '1' || req.query?.metadataOnly === 'true';

  if (!url) {
    res.status(400).json({ erro: 'Informe o parâmetro "url" do vídeo.' });
    return;
  }

  try {
    const dados = await extrairDadosYoutube(url, { metadataOnly });
    res.status(200).json(dados);
  } catch (err) {
    const status = err?.statusCode || 500;
    res.status(status).json({
      erro: err?.message || 'Não foi possível extrair os dados do vídeo.',
    });
  }
}
