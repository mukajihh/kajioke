import os from 'node:os';
import QRCode from 'qrcode';

/** Endereços IPv4 da rede local ({ name, address }),, os mais prováveis (Wi-Fi/Ethernet doméstica) primeiro. */
export function localAddresses() {
  const list = [];
  for (const [name, addrs] of Object.entries(os.networkInterfaces())) {
    for (const a of addrs || []) {
      if (a.family !== 'IPv4' && a.family !== 4) continue;
      if (a.internal) continue;
      list.push({ name, address: a.address });
    }
  }
  const rank = ({ name, address }) => {
    let r = 0;
    if (/^192\.168\./.test(address)) r -= 3;
    else if (/^10\./.test(address)) r -= 2;
    else if (/^172\.(1[6-9]|2\d|3[01])\./.test(address)) r -= 1;
    if (/vbox|vmnet|virtual|docker|veth|br-|utun|tailscale|zerotier|wsl|hyper-v/i.test(name)) r += 10;
    return r;
  };
  return list.sort((a, b) => rank(a) - rank(b));
}

/** Só os IPs, em ordem de preferência. */
export function localIps() {
  return localAddresses().map((x) => x.address);
}

export function urlsFor(port) {
  const ips = localIps();
  return (ips.length ? ips : ['localhost']).map((ip) => `http://${ip}:${port}`);
}

export function qrDataUrl(text) {
  return QRCode.toDataURL(text, { margin: 1, width: 400, color: { dark: '#000000', light: '#ffffff' } });
}

export function qrTerminal(text) {
  return QRCode.toString(text, { type: 'terminal', small: true });
}
