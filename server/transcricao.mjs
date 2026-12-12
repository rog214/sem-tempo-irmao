const YOUTUBE_ID_REGEX = /^[a-zA-Z0-9_-]{11}$/;

export function extrairYoutubeId(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (YOUTUBE_ID_REGEX.test(trimmed)) return trimmed;

  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.replace(/^www\./, '').replace(/^m\./, '');

    if (host === 'youtu.be') {
      const id = parsed.pathname.split('/').filter(Boolean)[0];
      return id && YOUTUBE_ID_REGEX.test(id) ? id : null;
    }

    if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
      const vParam = parsed.searchParams.get('v');
      if (vParam && YOUTUBE_ID_REGEX.test(vParam)) return vParam;

      const parts = parsed.pathname.split('/').filter(Boolean);
      if (parts.length >= 2 && ['shorts', 'embed', 'live', 'v'].includes(parts[0])) {
        return YOUTUBE_ID_REGEX.test(parts[1]) ? parts[1] : null;
      }
    }
  } catch {
    return null;
  }

  return null;
}

function decodificarEntidadesHtml(texto) {
  return texto
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#39;/g, "'")
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)))
    .replace(/\u200B/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function formatarTimestamp(segundosTotais) {
  const total = Math.max(0, Math.floor(segundosTotais));
  const horas = Math.floor(total / 3600);
  const minutos = Math.floor((total % 3600) / 60);
  const segundos = total % 60;

  const pad = (n) => String(n).padStart(2, '0');
  if (horas > 0) {
    return `${pad(horas)}:${pad(minutos)}:${pad(segundos)}`;
  }
  return `${pad(minutos)}:${pad(segundos)}`;
}

function escolherMelhorLegenda(tracks) {
  if (!Array.isArray(tracks) || tracks.length === 0) return null;

  const pontuar = (track) => {
    const lang = (track.languageCode || '').toLowerCase();
    const isAsr = track.kind === 'asr';
    let score = 0;

    if (lang === 'pt-br') score = 100;
    else if (lang === 'pt' || lang.startsWith('pt-')) score = 90;
    else if (lang === 'en' || lang.startsWith('en-')) score = 70;
    else if (lang === 'es' || lang.startsWith('es-')) score = 50;
    else score = 20;

    if (!isAsr) score += 5;
    return score;
  };

  return [...tracks].sort((a, b) => pontuar(b) - pontuar(a))[0];
}

function parsearXmlLegendas(xml) {
  const segmentos = [];

  // Formato 3: <p t="4220" d="1180">texto ou <s>palavras</s></p>
  const regexP = /<p\b[^>]*\bt="(\d+)"[^>]*>([\s\S]*?)<\/p>/g;
  let match;
  while ((match = regexP.exec(xml)) !== null) {
    const inicioSeg = Number(match[1]) / 1000;
    const textoLimpo = decodificarEntidadesHtml(match[2].replace(/<[^>]+>/g, ''));
    if (textoLimpo) {
      segmentos.push({ inicioSeg, texto: textoLimpo });
    }
  }

  // Formato clássico: <text start="4.22" dur="1.18">texto</text>
  if (segmentos.length === 0) {
    const regexText = /<text\b[^>]*\bstart="([\d.]+)"[^>]*>([\s\S]*?)<\/text>/g;
    while ((match = regexText.exec(xml)) !== null) {
      const inicioSeg = Number(match[1]);
      const textoLimpo = decodificarEntidadesHtml(match[2].replace(/<[^>]+>/g, ''));
      if (textoLimpo) {
        segmentos.push({ inicioSeg, texto: textoLimpo });
      }
    }
  }

  return segmentos;
}

function agruparSegmentosComTimestamps(segmentos) {
  if (segmentos.length === 0) return '';

  const blocos = [];
  let blocoInicio = segmentos[0].inicioSeg;
  let partes = [];
  let tamanhoAtual = 0;

  for (const seg of segmentos) {
    const passouTempo = seg.inicioSeg - blocoInicio >= 25;
    const ficouLongo = tamanhoAtual >= 320;

    if (partes.length > 0 && (passouTempo || ficouLongo)) {
      blocos.push(`[${formatarTimestamp(blocoInicio)}] ${partes.join(' ')}`);
      blocoInicio = seg.inicioSeg;
      partes = [];
      tamanhoAtual = 0;
    }

    partes.push(seg.texto);
    tamanhoAtual += seg.texto.length + 1;
  }

  if (partes.length > 0) {
    blocos.push(`[${formatarTimestamp(blocoInicio)}] ${partes.join(' ')}`);
  }

  return blocos.join('\n');
}

async function buscarOEmbed(videoId) {
  try {
    const oembedUrl = `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${videoId}&format=json`;
    const res = await fetch(oembedUrl);
    if (!res.ok) return null;
    const data = await res.json();
    return {
      titulo: data.title || '',
      canal: data.author_name || '',
      thumbnailUrl: data.thumbnail_url || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
    };
  } catch {
    return null;
  }
}

export async function extrairDadosYoutube(rawUrl, options = {}) {
  const { metadataOnly = false } = options;
  const videoId = extrairYoutubeId(rawUrl);

  if (!videoId) {
    const err = new Error('Link do YouTube inválido.');
    err.statusCode = 400;
    throw err;
  }

  const canonicalUrl = `https://www.youtube.com/watch?v=${videoId}`;

  if (metadataOnly) {
    const oembed = await buscarOEmbed(videoId);
    return {
      videoId,
      urlCanonica: canonicalUrl,
      titulo: oembed?.titulo || '',
      canal: oembed?.canal || '',
      duracaoSegundos: null,
      thumbnailUrl: oembed?.thumbnailUrl || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
      idiomaLegenda: null,
      transcricao: '',
      temTranscricao: false,
    };
  }

  let titulo = '';
  let canal = '';
  let duracaoSegundos = null;
  let thumbnailUrl = `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
  let tracks = [];

  try {
    const playerRes = await fetch('https://www.youtube.com/youtubei/v1/player?prettyPrint=false', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'com.google.android.youtube/20.10.38 (Linux; U; Android 14)',
      },
      body: JSON.stringify({
        context: {
          client: {
            clientName: 'ANDROID',
            clientVersion: '20.10.38',
            hl: 'pt',
          },
        },
        videoId,
      }),
    });

    if (playerRes.ok) {
      const data = await playerRes.json();
      const details = data?.videoDetails;
      if (details) {
        titulo = details.title || '';
        canal = details.author || '';
        duracaoSegundos = details.lengthSeconds ? Number(details.lengthSeconds) : null;
        const thumbs = details.thumbnail?.thumbnails;
        if (Array.isArray(thumbs) && thumbs.length > 0) {
          thumbnailUrl = thumbs[thumbs.length - 1].url || thumbnailUrl;
        }
      }
      tracks = data?.captions?.playerCaptionsTracklistRenderer?.captionTracks || [];
    }
  } catch {
    // fallback abaixo via oEmbed
  }

  if (!titulo) {
    const oembed = await buscarOEmbed(videoId);
    if (oembed) {
      titulo = oembed.titulo;
      canal = canal || oembed.canal;
      thumbnailUrl = oembed.thumbnailUrl || thumbnailUrl;
    }
  }

  let transcricao = '';
  let idiomaLegenda = null;
  const melhorTrack = escolherMelhorLegenda(tracks);

  if (melhorTrack?.baseUrl) {
    try {
      const trackRes = await fetch(melhorTrack.baseUrl);
      if (trackRes.ok) {
        const xml = await trackRes.text();
        const segmentos = parsearXmlLegendas(xml);
        transcricao = agruparSegmentosComTimestamps(segmentos);
        idiomaLegenda = melhorTrack.languageCode || null;
      }
    } catch {
      transcricao = '';
    }
  }

  return {
    videoId,
    urlCanonica: canonicalUrl,
    titulo,
    canal,
    duracaoSegundos,
    thumbnailUrl,
    idiomaLegenda,
    transcricao,
    temTranscricao: transcricao.length > 0,
  };
}
