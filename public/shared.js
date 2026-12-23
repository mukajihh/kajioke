// Utilidades compartilhadas entre a TV e o celular.
window.K = {
  $(sel, root = document) { return root.querySelector(sel); },
  esc(s) {
    return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  },
  fmtOffset(v) {
    const n = Number(v) || 0;
    return `${n > 0 ? '+' : ''}${n.toFixed(1).replace('.', ',')}s`;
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
   * @param {{input: HTMLInputElement, now: Element, total: Element, onSeek: (id: string, to: number) => void}} o
   * @returns {{update: (t: {id: string|null, position: number, duration: number, enabled: boolean}) => void}}
   */
  seekBar({ input, now, total, onSeek }) {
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
    const release = () => { if (draggingId) { draggingId = null; draw(); } };
    input.addEventListener('input', () => { draggingId ||= cur.id; paint(Number(input.value)); });
    input.addEventListener('change', () => {
      const id = draggingId || cur.id;
      const to = Number(input.value);
      draggingId = null;
      if (id && id === cur.id && cur.enabled) { cur.position = to; onSeek(id, to); }
      draw();
    });
    // Soltar no mesmo ponto não gera "change": sem isto a barra ficaria presa.
    for (const ev of ['pointerup', 'pointercancel', 'blur']) input.addEventListener(ev, () => setTimeout(release));
    return {
      update(t) {
        if (draggingId && (t.id !== draggingId || !t.enabled)) draggingId = null;
        cur = { ...t };
        if (!draggingId) draw();
      },
    };
  },
  pct(v) { return `${Math.round((Number(v) || 0) * 100)}%`; },
  /** A música deve esperar a separação antes de começar? (spec 007, RF-010) */
  waitingStems(state, item) {
    const s = state?.stems;
    if (!s?.enabled || !item?.separate) return false;
    const st = s.items?.[item.video.videoId]?.status;
    return st !== 'ready' && st !== 'error';
  },
  /** Status da separação de voz e banda de um vídeo (spec 007): { ready, icon, label }. */
  stemInfo(state, videoId) {
    const s = state?.stems;
    if (!s?.enabled) return { ready: false, icon: '', label: s?.reason ? 'separação desligada' : '' };
    const st = s.items?.[videoId];
    const p = st?.progress ? ` ${st.progress}%` : '';
    switch (st?.status) {
      case 'ready': return { ready: true, icon: '🎚', label: 'voz e banda separadas' };
      case 'downloading': return { ready: false, icon: '⏬', label: `baixando áudio${p}` };
      case 'separating': return { ready: false, icon: '⚙', label: `separando voz${p}` };
      case 'error': return { ready: false, icon: '⚠', label: 'não deu para separar' };
      default: return { ready: false, icon: '⏳', label: 'aguardando separação' };
    }
  },
};
