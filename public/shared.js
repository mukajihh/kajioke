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
