/* node pack.mjs: /tmp/ch/raw -> assets/chars/chars.bin. Quantise, order, cheap index list, meshopt streams.
   file: u32 header length, header JSON, streams (4-byte aligned) */
import fs from 'node:fs'; import { MeshoptEncoder as E, MeshoptSimplifier as S } from 'meshoptimizer'; await E.ready; await S.ready; S.useExperimentalFeatures = true;
const raw = process.env.RAW || '/tmp/ch/raw/', out = new URL('../../assets/chars/', import.meta.url).pathname; fs.mkdirSync(out, { recursive: true });
const T = { float32: Float32Array, uint8: Uint8Array, uint32: Uint32Array }, head = { chars: {}, props: {} }, parts = []; let off = 0;
const put = (d, count, stride, kind) => { const b = kind === 'i' ? E.encodeIndexBuffer(d, count, stride) : E.encodeVertexBuffer(d, count, stride); const r = [off, b.length, count, stride]; parts.push(b, new Uint8Array(-b.length & 3)); off += b.length + (-b.length & 3); return r; };
for (const f of fs.readdirSync(raw).filter(f => f.endsWith('.json')).sort()) {
  const id = f.slice(0, -5), h = JSON.parse(fs.readFileSync(raw + f)), buf = fs.readFileSync(raw + id + '.bin'), g = k => { const [o, n, t] = h.arrays[k]; return new T[t](buf.buffer.slice(buf.byteOffset + o, buf.byteOffset + o + n * T[t].BYTES_PER_ELEMENT)); };
  let idx = g('idx'), pos = g('pos'), nor = g('nor'), n = pos.length / 3, q = { pos: new Int16Array(n * 4), nor: new Int8Array(n * 4), col: g('col'), mat: g('mat'), uv: new Uint16Array(n * 2), ji: g('ji'), jw: g('jw') }, uv = g('uv');
  /* cheap version: same vertices, fewer triangles */
  const at = new Float32Array(n * 8); for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) { at[i * 8 + k] = nor[i * 3 + k]; at[i * 8 + 3 + k] = q.col[i * 4 + k] / 255; } const hair = q.mat[i * 4 + 3] > 127 ? .02 : 1; at[i * 8 + 6] = uv[i * 2] * hair; at[i * 8 + 7] = uv[i * 2 + 1] * hair; }
  const full = idx.length / 3, most = 12800 * 3; if (idx.length > most) idx = S.simplifyWithAttributes(idx, pos, 3, at, 8, [.4, .4, .4, .5, .5, .5, 3, 3], g('lock').map(v => v ? 1 : 0), most, .01, [])[0];
  let lod = null; const want = 3200 * 3; if (idx.length > want * 1.2) { let r = S.simplifyWithAttributes(idx, pos, 3, at, 8, [.25, .25, .25, .6, .6, .6, 1.5, 1.5], null, want, .2, ['Prune', 'Permissive']); lod = r[0]; if (lod.length > want * 1.08) lod = S.simplifySloppy(lod, pos, 3, null, want, .3)[0]; }
  for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) { q.pos[i * 4 + k] = Math.round(pos[i * 3 + k] / 2 * 32767); q.nor[i * 4 + k] = Math.round(nor[i * 3 + k] * 127); } for (let k = 0; k < 2; k++) q.uv[i * 2 + k] = Math.round(Math.max(0, Math.min(1, uv[i * 2 + k])) * 65535); }
  const n0 = idx.length, all = new Uint32Array(n0 + (lod ? lod.length : 0)); all.set(idx); if (lod) all.set(lod, n0);
  const [remap, uniq] = E.reorderMesh(idx, true, true); const re = (a, s) => { const o = new a.constructor(uniq * s); for (let i = 0; i < n; i++) if (remap[i] !== 0xffffffff) for (let k = 0; k < s; k++) o[remap[i] * s + k] = a[i * s + k]; return o; };
  if (lod) { for (let i = 0; i < lod.length; i++) lod[i] = remap[lod[i]]; }
  const u8 = a => new Uint8Array(a.buffer, a.byteOffset, a.byteLength), e = { n: uniq, s: {} };
  for (const [k, s] of [['pos', 4], ['nor', 4], ['col', 4], ['mat', 4], ['uv', 2], ['ji', 4], ['jw', 4]]) { if (id.startsWith('prop_') && k[0] === 'j') continue; const a = re(q[k], s); e.s[k] = put(u8(a), uniq, a.BYTES_PER_ELEMENT * s); }
  e.i = [put(u8(idx), idx.length, 4, 'i')]; if (lod) e.i.push(put(u8(lod), lod.length, 4, 'i')); delete h.arrays; Object.assign(e, h); if (id.startsWith('prop_')) head.props[id.slice(5)] = e; else head.chars[id] = e;
  console.log(id, 'tris', full, '->', idx.length / 3, 'far', lod ? lod.length / 3 : '-', 'verts', uniq);
}
let j = Buffer.from(JSON.stringify(head)); j = Buffer.concat([j, Buffer.alloc(-j.length & 3, 32)]); const l = Buffer.alloc(4); l.writeUInt32LE(j.length); const all = Buffer.concat([l, j, ...parts]); fs.writeFileSync(out + 'chars.bin', all); console.log('chars.bin', (all.length / 1e6).toFixed(3) + ' MB');
