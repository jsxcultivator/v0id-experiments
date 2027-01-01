// Real git object names, worked out in the page. A commit's hash covers its parent's hash, its files, its dates and its message.
const utf8 = new TextEncoder();
const join = (...parts) => { const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let at = 0; for (const p of parts) { out.set(p, at); at += p.length; } return out; };
export function sha1(data) {
  const size = Math.ceil((data.length + 9) / 64) * 64, b = new Uint8Array(size), view = new DataView(b.buffer), h = [0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476, 0xc3d2e1f0], w = new Int32Array(80), roll = (x, n) => (x << n) | (x >>> (32 - n));
  b.set(data); b[data.length] = 128; view.setUint32(size - 4, data.length * 8);
  for (let at = 0; at < size; at += 64) {
    for (let i = 0; i < 80; i++) w[i] = i < 16 ? view.getInt32(at + i * 4) : roll(w[i - 3] ^ w[i - 8] ^ w[i - 14] ^ w[i - 16], 1);
    let [a, c, d, e, f] = h;
    for (let i = 0; i < 80; i++) {
      const [mix, k] = i < 20 ? [(c & d) | (~c & e), 0x5a827999] : i < 40 ? [c ^ d ^ e, 0x6ed9eba1] : i < 60 ? [(c & d) | (c & e) | (d & e), 0x8f1bbcdc] : [c ^ d ^ e, 0xca62c1d6];
      const next = (roll(a, 5) + mix + f + k + w[i]) | 0; f = e; e = d; d = roll(c, 30); c = a; a = next;
    }
    [a, c, d, e, f].forEach((v, i) => { h[i] = (h[i] + v) | 0; });
  }
  return h.map((v) => (v >>> 0).toString(16).padStart(8, '0')).join('');
}
const object = (type, body) => sha1(join(utf8.encode(`${type} ${body.length}\0`), body));
const raw = (hash) => Uint8Array.from(hash.match(/../g), (x) => parseInt(x, 16));
export function commitHash({ files, parent, message, authored, committed }) {
  const tree = object('tree', join(...Object.keys(files).sort().flatMap((name) => [utf8.encode(`100644 ${name}\0`), raw(object('blob', utf8.encode(files[name])))])));
  const who = 'v0id <v0id@example.com>';
  return object('commit', utf8.encode(`tree ${tree}\n${parent ? `parent ${parent}\n` : ''}author ${who} ${authored} +0000\ncommitter ${who} ${committed} +0000\n\n${message}\n`));
}
