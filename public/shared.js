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
};
