// Porta do karaokê (spec 010): 80 deixa o endereço sem ":porta"; se não der, usa a 3000.
export const DEFAULT_PORTS = [80, 3000];

/** Portas a tentar, em ordem. Com PORT definida, só ela. */
export function portsToTry(env = process.env) {
  const fixed = Number(env.PORT);
  return fixed ? [fixed] : DEFAULT_PORTS;
}

/** Porta em que já existe um Karaokê Central aberto neste computador, ou null. */
export async function findRunning(ports) {
  for (const port of ports) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/api/info`, { signal: AbortSignal.timeout(1500) });
      if (res.ok && Array.isArray((await res.json()).urls)) return port;
    } catch { /* ninguém nessa porta, ou outro programa */ }
  }
  return null;
}

/** Abre o servidor na primeira porta disponível e devolve qual foi. */
export async function listenOnFirst(server, ports, host = '0.0.0.0') {
  for (const [i, port] of ports.entries()) {
    try {
      await new Promise((resolve, reject) => {
        server.once('error', reject);
        server.listen(port, host, () => { server.off('error', reject); resolve(); });
      });
      return server.address().port;
    } catch (err) {
      const unavailable = err.code === 'EADDRINUSE' || err.code === 'EACCES'; // EACCES: Linux sem permissão para a 80
      if (!unavailable) throw err;
      if (i === ports.length - 1) throw new Error(`a porta ${port} está em uso por outro programa ou bloqueada pelo sistema`, { cause: err });
    }
  }
}
