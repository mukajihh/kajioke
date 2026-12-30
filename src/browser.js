// Reconhece o navegador e se a extensão opcional está ativa nele (spec 020). Usado na página /extensao e na TV.
const KNOWN = [
  { id: 'edge', name: 'Microsoft Edge', scheme: 'edge', test: /\bEdg\// },
  { id: 'opera', name: 'Opera', scheme: 'opera', test: /\bOPR\// },
  { id: 'vivaldi', name: 'Vivaldi', scheme: 'vivaldi', test: /\bVivaldi\// },
  { id: 'chrome', name: 'Google Chrome', scheme: 'chrome', test: /\bChrom(e|ium)\// },
];

/**
 * Navegador da página, ou null se não há como esconder os cards nele (Firefox, celulares).
 * O Safari não aceita a extensão e usa uma folha de estilo no lugar. Arc e Vivaldi se apresentam como Chrome; chrome://extensions funciona neles também.
 */
export function browserOf(userAgent = '', { brave = false } = {}) {
  if (/\b(Android|iPhone|iPad)\b/.test(userAgent)) return null; // sem extensões
  const found = KNOWN.find((b) => b.test.test(userAgent));
  if (!found) return /\bMacintosh\b.*\bVersion\/.*\bSafari\//.test(userAgent) ? { id: 'safari', name: 'Safari', extensionsUrl: null } : null;
  const { id, name, scheme } = brave ? { id: 'brave', name: 'Brave', scheme: 'brave' } : found;
  return { id, name, extensionsUrl: `${scheme}://extensions` };
}

/** Identificador da extensão, definido pela "key" do manifesto: é o mesmo em qualquer computador. */
export const EXTENSION_ID = 'ljbmggjlnbgikgompchmdjbfloheebaf';

/** A extensão, ou a folha de estilo no Safari, está ativa neste navegador? */
export function extensionActive(browser) {
  if (browser?.id === 'safari') {
    const probe = document.createElement('div');
    probe.className = 'kajioke-sem-cards';
    document.body.append(probe);
    const active = getComputedStyle(probe).display === 'none';
    probe.remove();
    return Promise.resolve(active);
  }
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(true);
    img.onerror = () => resolve(false);
    img.src = `chrome-extension://${EXTENSION_ID}/icone.png?${Date.now()}`;
  });
}
