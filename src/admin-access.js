// Quem pode o quê (spec 024): PIN do admin, códigos de acesso dos celulares e permissão de cada pedido.
import { createHash, randomBytes, randomInt, scryptSync, timingSafeEqual } from 'node:crypto';
import { sameSinger } from './away.js';
import { readJson, writeJson } from './json-file.js';

const TRIES = 5;
const WAIT_MS = 60 * 1000;

/**
 * Tipo de cada pedido do Socket.IO. Um teste falha se algum do servidor não estiver aqui.
 * free: qualquer um · skip, order, adjust: conforme a configuração · admin · local: só no computador do Kajiokê
 * mine-order, mine-adjust: também quem pediu a música, enquanto ela espera na fila
 */
export const EVENTS = {
  hello: 'free',
  'queue:add': 'free', 'queue:readd': 'free', 'singer:away': 'free',
  'player:play': 'free', 'player:pause': 'free',
  // Avançar até o fim é o mesmo que pular.
  'player:skip': 'skip', 'player:seek': 'skip', 'player:restart': 'skip',
  'queue:move': 'order', 'queue:remove': 'mine-order',
  'lyrics:offset': 'adjust', 'lyrics:style': 'adjust', 'lyrics:toggle': 'adjust', 'mix:set': 'adjust',
  'queuePanel:set': 'adjust', 'queuePanel:cycle': 'adjust',
  'tone:set': 'mine-adjust', 'queue:audio': 'mine-adjust', 'lyrics:captions': 'mine-adjust', 'lyrics:set': 'mine-adjust',
  // Avisos da TV: o servidor só aceita os da principal.
  'tv:captions': 'free', 'tv:ended': 'free', 'tv:error': 'free', 'tv:tone-error': 'free', 'tv:extension': 'free', 'tv:progress': 'free',
  'admin:hello': 'free', 'admin:enter': 'free',
  'admin:set': 'admin', 'admin:lyrics': 'admin', 'admin:newParty': 'admin', 'admin:clearStems': 'admin',
  'admin:checkUpdate': 'local', 'admin:update': 'admin',
  'admin:pin': 'local', 'address:rename': 'local',
};
const DENIED = {
  skip: 'Só o admin pode pular ou mudar o ponto da música',
  order: 'Só o admin pode mudar a fila',
  adjust: 'Só o admin pode mexer no som, na letra e na tela',
  admin: 'Entre no admin para fazer isso',
  local: 'Isto só muda no computador do Kajiokê',
};

/**
 * Motivo da recusa, ou '' se pode.
 * @param {string} event
 * @param {{local?: boolean, admin?: boolean}} access admin inclui quem está no computador do Kajiokê
 * @param {object} settings
 * @param {{singer?: string, item?: object|null}} [song] nome que o celular diz ter e a música da fila (não a que está tocando)
 */
export function denied(event, access, settings, { singer, item } = {}) {
  const [, mine, kind] = /^(mine-)?(.+)$/.exec(EVENTS[event] || 'admin');
  if (kind === 'free' || access.local) return '';
  if (kind === 'local') return DENIED.local;
  if (access.admin) return '';
  if (kind === 'admin') return DENIED.admin;
  if (settings[kind] === 'all' || (mine && item && sameSinger(item.singer, singer))) return '';
  return DENIED[kind];
}

/**
 * O pedido veio de uma página do Kajiokê aberta neste computador? O endereço de rede não basta: outro site aberto aqui
 * também chega por localhost, com outra origem, e um domínio pode apontar para 127.0.0.1.
 * @param {{address: string, headers: object}} request
 * @param {{ips: string[], names?: string[]}} here endereços deste computador e nomes em que o Kajiokê responde
 */
export function isLocalRequest({ address, headers = {} }, { ips, names = [] }) {
  const from = String(address || '').replace(/^::ffff:/, '');
  if (from !== '::1' && !/^127\./.test(from) && !ips.includes(from)) return false;
  const host = String(headers.host || '').toLowerCase();
  const name = host.replace(/:\d+$/, '');
  if (!['localhost', '127.0.0.1', '[::1]', ...ips, ...names].includes(name)) return false;
  if (headers.origin && headers.origin !== `http://${host}`) return false;
  return !headers['sec-fetch-site'] || ['same-origin', 'none'].includes(headers['sec-fetch-site']);
}

const hashPin = (pin, salt) => scryptSync(pin, salt, 32);
const digest = (s) => createHash('sha256').update(s).digest();
const isPin = (pin) => /^\d{4}$/.test(pin);

export class AdminAccess {
  /**
   * @param {{file?: string, now?: () => number, draw?: () => number, access?: {pin: string|null, tokens: string[]}|null}} [o]
   *   file: data/admin.json, só com o PIN definido por alguém · access: o que valia antes de uma atualização pelo admin (spec 025)
   */
  constructor({ file, now = Date.now, draw = () => randomInt(10000), access } = {}) {
    this.file = file;
    this.now = now;
    this.tokens = new Set(access?.tokens);
    this.tries = new Map(); // IP -> { n, until }
    const saved = file ? readJson(file) : null;
    this.pin = typeof saved?.salt === 'string' && typeof saved?.hash === 'string' ? saved : null;
    this.drawn = this.pin ? null : isPin(access?.pin) ? access.pin : String(draw()).padStart(4, '0'); // sorteado a cada abertura, só na memória
  }

  /** Para o PIN e os celulares do admin continuarem valendo na versão nova. */
  access() { return { pin: this.drawn, tokens: [...this.tokens] }; }

  has(token) { return typeof token === 'string' && this.tokens.has(token); }

  /** Confere o PIN e devolve um código de acesso. Lança com o motivo se não der. */
  enter(pin, ip) {
    const t = this.tries.get(ip) || { n: 0, until: 0 };
    const wait = t.until - this.now();
    if (wait > 0) throw new Error(`Muitas tentativas. Espere ${Math.ceil(wait / 1000)} s e tente de novo`);
    if (!this._matches(String(pin ?? ''))) {
      t.n += 1;
      if (t.n >= TRIES) { t.n = 0; t.until = this.now() + WAIT_MS; }
      this.tries.set(ip, t);
      throw new Error(t.until > this.now() ? 'PIN errado. Espere 1 minuto para tentar de novo' : 'PIN errado');
    }
    this.tries.delete(ip);
    const token = randomBytes(24).toString('base64url');
    this.tokens.add(token);
    return token;
  }

  _matches(pin) {
    if (!isPin(pin)) return false;
    if (this.drawn) return timingSafeEqual(digest(pin), digest(this.drawn));
    const hash = Buffer.from(this.pin.hash, 'hex');
    return hash.length === 32 && timingSafeEqual(hashPin(pin, this.pin.salt), hash);
  }

  /** PIN definido por alguém: vale nas próximas aberturas, e quem usava o antigo precisa digitar o novo. */
  setPin(pin) {
    if (!isPin(String(pin ?? ''))) throw new Error('O PIN precisa ter 4 números');
    const salt = randomBytes(16).toString('hex');
    const saved = { salt, hash: hashPin(String(pin), salt).toString('hex') };
    if (this.file) writeJson(this.file, saved);
    this.pin = saved;
    this.drawn = null;
    this.revoke();
  }

  revoke() { this.tokens.clear(); this.tries.clear(); }
}
