// Endereço amigável na rede local (spec 010): responde por <nome>.local via mDNS e guarda o nome escolhido.
// Qualquer falha aqui só faz o karaokê voltar a mostrar o IP.
import fs from 'node:fs';
import path from 'node:path';
import multicastDns from 'multicast-dns';
import { localAddresses } from './network.js';
import { DEFAULT_NAME, announcement, answerFor, cleanName, hostFor, isConflict } from './address-name.js';

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export class AddressService {
  /**
   * @param {{file: string, onChange?: () => void, addresses?: typeof localAddresses,
   *   createMdns?: typeof multicastDns, probeMs?: number, checkMs?: number}} opts
   */
  constructor({ file, onChange = () => {}, addresses = localAddresses, createMdns = multicastDns, probeMs = 250, checkMs = 15000 }) {
    Object.assign(this, { file, onChange, addresses, createMdns, probeMs, checkMs });
    this.name = this._load();
    this.active = false; // já respondemos pelo nome?
    this.error = null;
    this.sockets = new Map(); // IP deste computador → { mdns, netmask }
    this.probe = null;        // { host, conflict } durante a checagem de conflito
    this.busy = false;
    this.timer = null;
  }

  /** Endereço amigável, ou null se o nome não está valendo na rede principal. */
  get host() {
    const main = this.addresses()[0]?.address;
    return this.active && this.sockets.has(main) ? hostFor(this.name) : null;
  }

  async start() {
    await this._check();
    this.timer = setInterval(() => this._check(), this.checkMs);
    this.timer.unref?.();
  }

  /** Troca o nome. Lança (e mantém o atual) se for inválido ou se outro aparelho já usar. */
  async rename(input) {
    const name = cleanName(input);
    if (name === this.name && this.active) return name;
    if (this.busy) throw new Error('Ainda estou verificando o endereço. Tente de novo em alguns segundos.');
    this.busy = true;
    try {
      await this._syncSockets();
      if (!this.sockets.size) throw new Error('Este computador não conseguiu usar um nome na rede. Use o IP.');
      if (await this._isTaken(name)) throw new Error(`Outro aparelho da rede já usa ${hostFor(name)}. Escolha outro nome.`);
      this._save(name);
      if (this.active) this._announce(0);
      this.name = name;
      this._activate();
    } finally {
      this.busy = false;
    }
    this.onChange();
    return name;
  }

  async stop() {
    clearInterval(this.timer);
    if (this.active) {
      this._announce(0);
      this.active = false;
      await wait(50); // tempo de a despedida sair
    }
    for (const { mdns } of this.sockets.values()) mdns.destroy();
    this.sockets.clear();
  }

  /** Acompanha mudanças de rede e tenta ativar o nome se ele ainda não estiver valendo. */
  async _check() {
    if (this.busy) return;
    this.busy = true;
    const before = `${this.host}|${this.error}`;
    try {
      const added = await this._syncSockets();
      if (!this.sockets.size) {
        this.active = false;
      } else if (!this.active) {
        if (await this._isTaken(this.name)) this.error = `Outro aparelho da rede já usa ${hostFor(this.name)}. Escolha outro nome no ✎.`;
        else this._activate();
      } else if (added) {
        this._announce();
      }
    } catch (err) {
      console.warn(`Endereço: ${err.message}`);
    } finally {
      this.busy = false;
    }
    if (`${this.host}|${this.error}` !== before) this.onChange();
  }

  _activate() {
    this.active = true;
    this.error = null;
    this._announce();
    setTimeout(() => this.active && this._announce(), 1000).unref?.(); // RFC 6762, 8.3: anunciar duas vezes
  }

  _announce(ttl) {
    for (const [address, { mdns }] of this.sockets) mdns.respond(announcement(hostFor(this.name), address, ttl));
  }

  async _isTaken(name) {
    this.probe = { host: hostFor(name), conflict: false };
    for (let i = 0; i < 3 && !this.probe.conflict; i++) {
      for (const { mdns } of this.sockets.values()) mdns.query(this.probe.host, 'A');
      await wait(this.probeMs);
    }
    const { conflict } = this.probe;
    this.probe = null;
    return conflict;
  }

  /** Um socket por IP deste computador. Devolve true se abriu algum novo. */
  async _syncSockets() {
    const current = this.addresses();
    for (const [address, { mdns }] of this.sockets) {
      if (current.some((a) => a.address === address)) continue;
      mdns.destroy();
      this.sockets.delete(address);
    }
    const missing = current.filter((a) => !this.sockets.has(a.address));
    const opened = await Promise.all(missing.map((a) => this._open(a)));
    return opened.some(Boolean);
  }

  _open({ address, netmask }) {
    return new Promise((resolve) => {
      const mdns = this.createMdns({ interface: address, bind: '0.0.0.0' });
      mdns.on('warning', () => {}); // pacotes malformados de outros aparelhos
      mdns.on('error', () => {
        this.sockets.delete(address);
        mdns.destroy();
        resolve(false);
      });
      mdns.on('ready', () => {
        this.sockets.set(address, { mdns, netmask });
        resolve(true);
      });
      mdns.on('query', (query, from) => {
        if (!this.active) return;
        const answer = answerFor(query, from, { host: hostFor(this.name), address, netmask });
        if (answer) mdns.respond(answer.packet, answer.to);
      });
      mdns.on('response', (response) => {
        const own = this.addresses().map((a) => a.address);
        if (this.probe && isConflict(response, this.probe.host, own)) this.probe.conflict = true;
      });
    });
  }

  _load() {
    try {
      return cleanName(JSON.parse(fs.readFileSync(this.file, 'utf8')).name);
    } catch {
      return DEFAULT_NAME;
    }
  }

  _save(name) {
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    fs.writeFileSync(this.file, JSON.stringify({ name }));
  }
}
