// Configurações da festa (spec 024). As regras são puras; a classe só lê e grava data/config.json.
import { PANEL_MODES, TRANSITION } from './queue-eta.js';
import { normalizeMix } from './stems-plan.js';
import { MODEL_IDS } from './stem-models.js';
import { readJson, writeJson } from './json-file.js';

export const LIMIT_MAX = 20;       // músicas por pessoa; depois dele vem "sem limite"
export const COUNTDOWNS = [3, 5, 10, 15, 20, 30, 45, 60];
export const SPACE_GB = [1, 100];

const oneOf = (...list) => (v) => (list.includes(v) ? v : undefined);
const bool = (v) => (typeof v === 'boolean' ? v : undefined);
const int = (min, max) => (v) => (Number.isInteger(v) && v >= min && v <= max ? v : undefined);
const who = oneOf('all', 'admin');

/** Cada configuração: valor inicial (as regras de sempre) e o que é aceito. `undefined` = valor inválido. */
const RULES = {
  limit: [null, (v) => (v === null ? null : int(0, LIMIT_MAX)(v))],  // músicas por pessoa esperando; null = sem limite
  rotate: [false, bool],            // quem ainda não cantou passa na frente
  skip: ['all', who],               // quem pode pular
  order: ['all', who],              // quem pode mudar a ordem da fila
  adjust: ['all', who],             // quem pode mexer no som, na letra e na tela
  sound: ['band', oneOf('band', 'original')], // como a música entra na fila
  mix: [normalizeMix(null), (v) => (v && typeof v === 'object' ? normalizeMix(v) : undefined)], // volumes iniciais
  model: [null, oneOf(null, ...MODEL_IDS)],   // modelo de separação; null = o padrão deste computador
  maxGb: [5, int(...SPACE_GB)],     // espaço das músicas preparadas
  panel: ['hidden', oneOf(...PANEL_MODES)],   // fila na TV
  countdown: [TRANSITION, int(COUNTDOWNS[0], COUNTDOWNS.at(-1))], // segundos antes da música
  openTv: [true, bool],             // o app instalado abre a TV ao iniciar
  autoCaptions: [true, bool],       // legenda do YouTube quando a letra não é encontrada
  hideKaraoke: [true, bool],        // vídeo de karaokê começa com a letra escondida
  phoneAdmin: [true, bool],         // o admin abre também pelo celular, com PIN
  autoUpdate: [true, bool],         // o app instalado se atualiza ao abrir (spec 025)
};
/** Só no computador do Kajiokê: pelo celular, a pessoa poderia se trancar para fora. */
export const LOCAL_ONLY = ['phoneAdmin', 'autoUpdate'];

export const defaultSettings = () => Object.fromEntries(Object.entries(RULES).map(([k, [v]]) => [k, v]));

/** O que veio do disco: valor estranho ou que falta vira o inicial. */
export function normalizeSettings(raw) {
  const out = defaultSettings();
  for (const [k, [, check]] of Object.entries(RULES)) {
    const v = raw && k in raw ? check(raw[k]) : undefined;
    if (v !== undefined) out[k] = v;
  }
  return out;
}

/** Mudança pedida no admin. Lança se o nome ou o valor não existir: nada muda pela metade. */
export function applySettings(settings, change) {
  const out = { ...settings };
  for (const [k, v] of Object.entries(change || {})) {
    if (!Object.hasOwn(RULES, k)) throw new Error(`Configuração desconhecida: ${k}`);
    const ok = RULES[k][1](k === 'mix' && typeof v === 'object' ? { ...settings.mix, ...v } : v);
    if (ok === undefined) throw new Error('Valor inválido para esta configuração');
    out[k] = ok;
  }
  return out;
}

/** Definidas por variável de ambiente: aparecem travadas no admin. */
export function lockedSettings(env = process.env) {
  const out = {};
  const gb = Number(env.KARAOKE_STEMS_MAX_GB);
  if (gb > 0) out.maxGb = { value: gb, by: 'KARAOKE_STEMS_MAX_GB' };
  if (env.KARAOKE_ATUALIZAR === '0') out.autoUpdate = { value: false, by: 'KARAOKE_ATUALIZAR' };
  if (env.KARAOKE_ABRIR_TV === '0') out.openTv = { value: false, by: 'KARAOKE_ABRIR_TV' };
  return out;
}

export class Settings {
  /** @param {{file?: string, env?: object}} [o] sem `file`, fica só na memória */
  constructor({ file, env = {} } = {}) {
    this.file = file;
    this.locked = lockedSettings(env);
    const raw = file ? readJson(file) : null;
    this.isNew = !raw; // primeira vez: o Store traz o que já era guardado em outro lugar
    this.saved = normalizeSettings(raw);
  }

  /** O que vale agora, com o que foi travado pelo ambiente. */
  get all() {
    return { ...this.saved, ...Object.fromEntries(Object.entries(this.locked).map(([k, l]) => [k, l.value])) };
  }

  set(change) {
    for (const k of Object.keys(change || {})) if (Object.hasOwn(this.locked, k)) throw new Error(`Definido por ${this.locked[k].by} neste computador`);
    this.saved = applySettings(this.saved, change);
    if (this.file) writeJson(this.file, this.saved);
    return this.all;
  }
}
