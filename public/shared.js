// Utilidades compartilhadas entre a TV e o celular.
window.K = {
  $(sel, root = document) { return root.querySelector(sel); },
  esc(s) {
    return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  },
  /** Ícone de /icons.svg (spec 012). */
  icon(name) { return `<svg class="icon" aria-hidden="true"><use href="/icons.svg#${name}"/></svg>`; },
  /** Troca o conteúdo só se mudou: redesenhar à toa engole toques e tira o foco. */
  setHtml(el, html) { if (el._html !== html) { el._html = html; el.innerHTML = html; } },
  /** Pinta de amarelo a parte já tocada do texto (0 a 1). */
  paint(el, part) { el.style.setProperty('--p', `${(Math.max(0, Math.min(1, part || 0)) * 100).toFixed(1)}%`); },
  /** Miniatura do vídeo com a duração no canto, quando ela é conhecida (spec 018). */
  thumb(video) {
    const time = video.duration ? `<small>${K.fmtTime(video.duration)}</small>` : '';
    return `<span class="thumb"><img src="${K.esc(video.thumbnail)}" alt="" loading="lazy">${time}</span>`;
  },
  /** "há 12 min" */
  timeAgo(ts) {
    if (!ts) return '';
    const min = Math.round((Date.now() - ts) / 60000);
    if (min < 1) return 'agora há pouco';
    if (min < 60) return `há ${min} min`;
    return `há ${Math.floor(min / 60)}h${String(min % 60).padStart(2, '0')}`;
  },
  fmtOffset(v) {
    const n = Number(v) || 0;
    return `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n).toFixed(1).replace('.', ',')} s`;
  },
  /** Índice da linha atual da letra no tempo t (segundos). */
  lineAt(lines, t) {
    let lo = 0, hi = lines.length - 1, ans = -1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (lines[mid].t <= t) { ans = mid; lo = mid + 1; } else hi = mid - 1;
    }
    return ans;
  },
  /** A letra deve aparecer na TV agora? Num karaokê, vale a escolha daquela música (spec 019). */
  lyricsOn(player) { return player?.current?.showLyrics ?? player?.showLyrics; },
  lyricsLabel(item) {
    switch (item?.lyricsStatus) {
      case 'found': return 'sincronizada';
      case 'plain': return 'sem tempo';
      case 'pending': case 'retry': return 'buscando…';
      case 'error': return 'erro';
      default: return 'não encontrada';
    }
  },
  /** Semitons mostrados em tons (spec 009): 0 → "Normal", 1 → "+0,5", -2 → "−1". */
  fmtTone(v) {
    const n = Number(v) || 0;
    return n === 0 ? 'Normal' : `${n > 0 ? '+' : '−'}${String(Math.abs(n) / 2).replace('.', ',')}`;
  },
  /** Segundos em "m:ss" ou "h:mm:ss" (spec 011). */
  fmtTime(v) {
    const s = Math.max(0, Math.floor(Number(v) || 0));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    return `${h ? `${h}:${String(m).padStart(2, '0')}` : m}:${String(s % 60).padStart(2, '0')}`;
  },
  /**
   * Barra de progresso arrastável (spec 011). Enquanto a pessoa arrasta, os avisos de tempo não mexem na barra.
   * @param {{input: HTMLInputElement, now: Element, total: Element, onSeek: (id: string, to: number) => void, onDrag?: (pos: number|null) => void}} o
   *   onDrag recebe o ponto durante o arraste e null ao soltar
   * @returns {{update: (t: {id: string|null, position: number, duration: number, enabled: boolean}) => void}}
   */
  seekBar({ input, now, total, onSeek, onDrag = () => {} }) {
    let cur = { id: null, position: 0, duration: 0, enabled: false };
    let draggingId = null; // música que estava tocando quando o arraste começou
    const paint = (pos) => {
      now.textContent = K.fmtTime(pos);
      input.setAttribute('aria-valuetext', `${K.fmtTime(pos)} de ${K.fmtTime(cur.duration)}`);
      input.style.setProperty('--p', `${cur.duration ? Math.min(100, (pos / cur.duration) * 100) : 0}%`);
    };
    const draw = () => {
      input.disabled = !cur.enabled;
      input.max = Math.max(1, Math.floor(cur.duration));
      total.textContent = cur.duration ? K.fmtTime(cur.duration) : '-:--';
      input.value = cur.position;
      paint(cur.position);
    };
    const release = () => { if (draggingId) { draggingId = null; onDrag(null); draw(); } };
    input.addEventListener('input', () => { draggingId ||= cur.id; paint(Number(input.value)); onDrag(Number(input.value)); });
    input.addEventListener('change', () => {
      const id = draggingId || cur.id;
      const to = Number(input.value);
      draggingId = null;
      onDrag(null);
      if (id && id === cur.id && cur.enabled) { cur.position = to; onSeek(id, to); }
      draw();
    });
    // Soltar no mesmo ponto não gera "change": sem isto a barra ficaria presa.
    for (const ev of ['pointerup', 'pointercancel', 'blur']) input.addEventListener(ev, () => setTimeout(release));
    return {
      update(t) {
        if (draggingId && (t.id !== draggingId || !t.enabled)) { draggingId = null; onDrag(null); }
        cur = { ...t };
        if (!draggingId) draw();
      },
    };
  },
  pct(v) { return `${Math.round((Number(v) || 0) * 100)}%`; },
  /** Pasta das faixas do som pedido (spec 023), a mesma regra de src/stem-models.js; null = música original. */
  stemKey(item) {
    if (!item || !['band', 'choir'].includes(item.sound)) return null;
    return item.video.videoId + (item.sound === 'choir' ? '~coro' : '');
  },
  /** A música deve esperar a separação antes de começar? (spec 007, RF-010) */
  waitingStems(state, item) {
    const s = state?.stems;
    const key = K.stemKey(item);
    if (!s?.enabled || !key) return false;
    const st = s.items?.[key]?.status;
    return st !== 'ready' && st !== 'error';
  },
  /** Tom em que a música está tocando, já com a mudança em semitons (spec 013); '' se não foi identificado. */
  keyName(info, tone) { return info?.keys?.[((Number(tone) || 0) + 12) % 12] || ''; },
  /** Status da separação de voz e banda de um item (spec 007): { ready, failed, progress (0 a 100), label, keys? }. */
  stemInfo(state, item) {
    const s = state?.stems;
    if (!s?.enabled) return { ready: false, failed: false, progress: 0, label: '' };
    const st = s.items?.[K.stemKey(item)];
    const p = st?.progress || 0;
    const info = (label, progress = 0, extra = {}) => ({ ready: false, failed: false, progress, label, ...extra });
    switch (st?.status) {
      case 'ready': return info(item.sound === 'choir' ? 'banda com coro pronta' : 'banda pronta', 100, { ready: true, keys: st.keys });
      // baixar leva uns 15% do tempo; separar, 85%
      case 'downloading': return info('baixando a música', Math.round(0.15 * p));
      case 'separating': return info('tirando a voz do artista', Math.round(15 + 0.85 * p));
      case 'error': return info('não deu para separar', 0, { failed: true });
      default: return info('esperando a vez de preparar');
    }
  },
};
