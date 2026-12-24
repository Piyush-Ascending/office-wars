/* Turns the arrays from cabin.py into assets/world/cabin.bin: numbers in small steps, then meshopt. */
import fs from 'node:fs'; import { execFileSync } from 'node:child_process'; import { MeshoptEncoder as E } from 'meshoptimizer'; await E.ready; const two = process.env.STYLE === '2', tmp = two ? '/tmp/owbake2/' : '/tmp/owbake/', dir = new URL(two ? '../../assets/world2/' : '../../assets/world/', import.meta.url).pathname;
execFileSync('python3', ['-c', `
import numpy as np
for k in ('in','out','leaf','leafOut'):
    d=np.load('${tmp}'+k+'.npz'); p=d['pos'];lo=p.min(0);hi=p.max(0);q=np.round((p-lo)/(hi-lo)*65535).astype('<u2');n=d['nor'];n=n/np.abs(n).sum(1,keepdims=True);o=n[:,[0,2]].copy();s=n[:,1]<0;w=np.where(o>=0,1,-1);o[s]=((1-np.abs(o[:,::-1]))*w)[s];e=np.round(o*127).astype('i1');m=d['mat'].astype('u1')
    v=np.zeros(len(p),dtype=[('p','<u2',3),('m','u1'),('z','u1'),('n','i1',2),('uv','<u2',2),('y','u1',2)]);v['p']=q;v['m']=m;v['n']=e;v['uv']=d['uv'];v.tofile('${tmp}'+k+'.v');d['idx'].astype('<u4').tofile('${tmp}'+k+'.i');np.savetxt('${tmp}'+k+'.b',np.concatenate([lo,hi]))
`]);
const head = { info: JSON.parse(fs.readFileSync(tmp + 'info.json')), parts: {} }, blobs = []; let at = 0; const add = b => { const o = at; blobs.push(b); at += b.length; return [o, b.length]; };
for (const k of ['in', 'out', 'leaf', 'leafOut']) {
  const S = 16, v = new Uint8Array(fs.readFileSync(`${tmp}${k}.v`)), i = new Uint32Array(new Uint8Array(fs.readFileSync(`${tmp}${k}.i`)).buffer), n = v.length / S, [remap, uniq] = E.reorderMesh(i, true, true), w = new Uint8Array(uniq * S); for (let a = 0; a < n; a++) if (remap[a] < uniq) w.set(v.subarray(a * S, a * S + S), remap[a] * S);
  head.parts[k] = { n: uniq, ni: i.length, box: fs.readFileSync(`${tmp}${k}.b`, 'utf8').trim().split(/\s+/).map(Number), v: add(E.encodeVertexBuffer(w, uniq, S)), i: add(E.encodeIndexBuffer(new Uint8Array(i.buffer), i.length, 4)) }; console.log(k, uniq, i.length / 3);
}
const h = new TextEncoder().encode(JSON.stringify(head)), out = new Uint8Array(4 + h.length + at); new DataView(out.buffer).setUint32(0, h.length, true); out.set(h, 4); let p = 4 + h.length; for (const b of blobs) { out.set(b, p); p += b.length; } fs.writeFileSync(dir + 'cabin.bin', out); console.log('cabin.bin', (out.length / 1024 | 0) + ' KB');
