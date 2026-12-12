import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, catchError, map, of } from 'rxjs';
import { MetadadosVideo, RespostaTranscricao } from '../models/resumo.model';
import { extrairIdYoutube, normalizarUrlYoutube } from '../../shared/utils/video.util';

interface RespostaNoEmbed {
  title?: string;
  author_name?: string;
  thumbnail_url?: string;
}

@Injectable({
  providedIn: 'root',
})
export class VideoService {
  private readonly http = inject(HttpClient);

  obterDadosVideo(urlVideo: string, apenasMetadados = false): Observable<RespostaTranscricao> {
    let parametros = new HttpParams().set('url', urlVideo.trim());
    if (apenasMetadados) {
      parametros = parametros.set('metadataOnly', '1');
    }

    return this.http
      .get<RespostaTranscricao>('/api/transcricao', { params: parametros })
      .pipe(catchError(() => this.obterMetadadosAlternativos(urlVideo)));
  }

  criarMetadadosBasicos(urlVideo: string): MetadadosVideo {
    const urlLimpa = urlVideo.trim();
    const videoId = extrairIdYoutube(urlLimpa);
    const urlCanonica = normalizarUrlYoutube(urlLimpa) ?? urlLimpa;

    return {
      videoId,
      urlOriginal: urlLimpa,
      urlCanonica,
      titulo: '',
      canal: '',
      duracaoSegundos: null,
      thumbnailUrl: videoId ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` : null,
      idiomaLegenda: null,
    };
  }

  private obterMetadadosAlternativos(urlVideo: string): Observable<RespostaTranscricao> {
    const respostaBase: RespostaTranscricao = {
      ...this.criarMetadadosBasicos(urlVideo),
      transcricao: '',
      temTranscricao: false,
    };

    if (!respostaBase.videoId) {
      return of(respostaBase);
    }

    const urlConsulta = `https://noembed.com/embed?url=${encodeURIComponent(respostaBase.urlCanonica)}`;

    return this.http.get<RespostaNoEmbed>(urlConsulta).pipe(
      map((dados) => ({
        ...respostaBase,
        titulo: dados?.title ?? '',
        canal: dados?.author_name ?? '',
        thumbnailUrl: dados?.thumbnail_url ?? respostaBase.thumbnailUrl,
      })),
      catchError(() => of(respostaBase))
    );
  }
}
