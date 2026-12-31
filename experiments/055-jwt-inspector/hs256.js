// HS256 in plain JavaScript, so signing finishes within one frame. test.mjs checks it against Node's own crypto.
const K = [], H0 = [];
for (let n = 2; K.length < 64; n++) { let prime = true; for (let d = 2; d * d <= n; d++) if (n % d === 0) prime = false; if (!prime) continue; const frac = (x) => ((x - Math.floor(x)) * 2 ** 32) | 0; if (H0.length < 8) H0.push(frac(Math.sqrt(n))); K.push(frac(Math.cbrt(n))); }
const turn = (x, n) => (x >>> n) | (x << (32 - n));
export function sha256(bytes) {
  const size = ((bytes.length + 8) >> 6) * 64 + 64, m = new Uint8Array(size), view = new DataView(m.buffer), h = [...H0], w = new Int32Array(64);
  m.set(bytes); m[bytes.length] = 128; view.setUint32(size - 4, bytes.length * 8);
  for (let at = 0; at < size; at += 64) {
    for (let i = 0; i < 64; i++) w[i] = i < 16 ? view.getInt32(at + i * 4) : ((turn(w[i - 2], 17) ^ turn(w[i - 2], 19) ^ (w[i - 2] >>> 10)) + w[i - 7] + (turn(w[i - 15], 7) ^ turn(w[i - 15], 18) ^ (w[i - 15] >>> 3)) + w[i - 16]) | 0;
    let [a, b, c, d, e, f, g, z] = h;
    for (let i = 0; i < 64; i++) {
      const p = (z + (turn(e, 6) ^ turn(e, 11) ^ turn(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0, r = ((turn(a, 2) ^ turn(a, 13) ^ turn(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
      z = g; g = f; f = e; e = (d + p) | 0; d = c; c = b; b = a; a = (p + r) | 0;
    }
    [a, b, c, d, e, f, g, z].forEach((v, i) => { h[i] = (h[i] + v) | 0; });
  }
  const out = new Uint8Array(32), o = new DataView(out.buffer); h.forEach((v, i) => o.setInt32(i * 4, v)); return out;
}
const utf8 = new TextEncoder(), join = (a, b) => { const o = new Uint8Array(a.length + b.length); o.set(a); o.set(b, a.length); return o; };
export function hmac(secret, text) { // for secrets up to 64 bytes
  const key = new Uint8Array(64); key.set(utf8.encode(secret));
  return sha256(join(key.map((b) => b ^ 0x5c), sha256(join(key.map((b) => b ^ 0x36), utf8.encode(text)))));
}
export const base64url = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
export const encode = (text) => base64url(utf8.encode(text));
