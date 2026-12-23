// Nome do karaokê na rede, ex.: kajioke.local (spec 010). Lógica pura: nome, sub-rede e pacotes mDNS.

export const DEFAULT_NAME = 'kajioke';
export const NAME_MAX = 24;
export const MDNS_PORT = 5353;
const TTL = 120;
const LEGACY_TTL = 10; // RFC 6762, 6.7: respostas a consultas comuns de DNS ficam pouco tempo em cache

/** "Festa do João" → "festa-do-joao". Aceita também o endereço inteiro colado. Lança se não sobrar nada. */
export function cleanName(input) {
  const name = String(input ?? '')
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/[/:].*$/, '')
    .replace(/\.local\.?$/, '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+/, '')
    .slice(0, NAME_MAX)
    .replace(/-+$/, '');
  if (!name) throw new Error('Digite um nome com letras ou números');
  return name;
}

export const hostFor = (name) => `${name}.local`;

const toInt = (ip) => String(ip).split('.').reduce((n, part) => n * 256 + Number(part), 0);

/** Os dois IPv4 estão na mesma sub-rede? */
export function sameSubnet(a, b, netmask) {
  const mask = toInt(netmask);
  return ((toInt(a) & mask) >>> 0) === ((toInt(b) & mask) >>> 0);
}

/** Registros do nome: o IPv4 e um NSEC dizendo que só existe IPv4 (evita o celular esperar um IPv6). */
function records(host, address, { ttl = TTL, flush = true } = {}) {
  return {
    a: { name: host, type: 'A', ttl, flush, data: address },
    nsec: { name: host, type: 'NSEC', ttl, flush, data: { nextDomain: host, rrtypes: ['A'] } },
  };
}

/** Anúncio do nome para a rede. ttl 0 = despedida (o nome deixou de valer). */
export function announcement(host, address, ttl = TTL) {
  return { answers: [records(host, address, { ttl }).a] };
}

/**
 * Resposta para uma consulta mDNS, ou null se não for conosco.
 * `to` vem preenchido quando a resposta vai direto para quem perguntou (consulta de porta diferente de 5353).
 * @returns {{ packet: object, to: {address: string, port: number} | null } | null}
 */
export function answerFor(query, from, { host, address, netmask }) {
  if (!sameSubnet(from.address, address, netmask)) return null;
  const questions = (query.questions || []).filter((q) => String(q.name).toLowerCase() === host);
  const wantsA = questions.some((q) => q.type === 'A' || q.type === 'ANY');
  if (!wantsA && !questions.some((q) => q.type === 'AAAA')) return null;

  const legacy = from.port !== MDNS_PORT;
  const { a, nsec } = records(host, address, legacy ? { ttl: LEGACY_TTL, flush: false } : {});
  const packet = wantsA ? { answers: [a], additionals: [nsec] } : { answers: [nsec], additionals: [a] };
  if (!legacy) return { packet, to: null };
  return { packet: { ...packet, id: query.id, questions }, to: { address: from.address, port: from.port } };
}

/** Outro aparelho (IP que não é deste computador) respondeu por esse nome? */
export function isConflict(response, host, ownAddresses) {
  return [...(response.answers || []), ...(response.additionals || [])].some((r) =>
    r.type === 'A' && r.ttl > 0 && String(r.name).toLowerCase() === host && !ownAddresses.includes(r.data));
}
