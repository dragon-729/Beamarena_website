import { Peer, type DataConnection } from 'peerjs';
import { Match, type View } from '../game/Match';
import { parse, type Action } from './MessageProtocol';
export interface Room { send(a: Action): void; host?: Match; ping?(): number }
export interface Events { state(s: View, me: number): void; note(text: string): void }
const PREFIX = 'beamarena-v1-';
export const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), n => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[n % 31]).join('');

export function hostRoom(code: string, ev: Events): Room {
  const match = new Match(), me = match.join()!;
  const links = new Map<number, { c: DataConnection; seen: number }>(), ids = new Map<string, number>(), seqs = new Map<number, number>();
  const peer = new Peer(PREFIX + code);
  peer.on('error', (e: Error) => ev.note(`Network: ${e.message}`));
  peer.on('disconnected', () => peer.reconnect());
  peer.on('connection', (c: DataConnection) => {
    let id = -1;
    c.on('data', (raw: unknown) => {
      const m = parse(raw); if (!m) return;
      if (m.t === 'hello') {
        const old = ids.get(m.pid);
        const known = old !== undefined && match.players.find(p => p.id === old);
        const p = known || match.join();
        if (!p) { c.send({ t: 'error', text: 'Room is full or the match has started.' }); setTimeout(() => c.close(), 500); return; }
        id = p.id; p.on = true; ids.set(m.pid, id); seqs.set(id, m.seq); links.set(id, { c, seen: Date.now() });
        c.send({ t: 'welcome', id }); return;
      }
      const link = links.get(id);
      if (!link || link.c !== c || m.seq <= seqs.get(id)!) return; // duplicate or stale
      seqs.set(id, m.seq); link.seen = Date.now();
      if (m.t === 'ping') c.send({ t: 'pong' });
      const err = match.act(id, m); if (err) c.send({ t: 'error', text: err });
    });
    c.on('close', () => { if (links.get(id)?.c === c) { links.delete(id); match.leave(id); } });
  });
  let last = performance.now();
  setInterval(() => {
    const now = performance.now(); match.update(Math.min((now - last) / 1000, 1)); last = now;
    for (const [id, l] of links) {
      if (Date.now() - l.seen > 8000) { links.delete(id); match.leave(id); l.c.close(); }
      else if (l.c.open) l.c.send({ t: 'state', s: match.view(id) });
    }
    ev.state(match.view(me.id), me.id);
  }, 66);
  return { host: match, send: a => { const err = match.act(me.id, a); if (err) ev.note(err); } };
}

export function joinRoom(code: string, ev: Events): Room {
  let pid = crypto.randomUUID(), seq = Date.now(), me = -1, tries = 0, heard = Date.now(), c: DataConnection | undefined, sent = 0, rtt = 0;
  try { pid = (sessionStorage.getItem('beamarena.pid') as typeof pid) || pid; sessionStorage.setItem('beamarena.pid', pid); } catch { /* rejoin unavailable after reload */ }
  const peer = new Peer();
  const connect = () => {
    heard = Date.now(); c?.close();
    const link = c = peer.connect(PREFIX + code, { reliable: true });
    link.on('open', () => link.send({ v: 1, seq: ++seq, t: 'hello', pid }));
    link.on('data', (m: any) => {
      heard = Date.now(); if (m?.t !== 'error') tries = 0;
      if (m?.t === 'pong') rtt = Math.round(performance.now() - sent);
      else if (m?.t === 'welcome') me = m.id;
      else if (m?.t === 'state' && me >= 0) ev.state(m.s, me);
      else if (m?.t === 'error') ev.note(String(m.text));
    });
  };
  peer.on('open', connect);
  peer.on('error', (e: Error) => ev.note(`Network: ${e.message}`));
  setInterval(() => {
    if (c?.open) { sent = performance.now(); c.send({ v: 1, seq: ++seq, t: 'ping' }); }
    if (peer.open && Date.now() - heard > 6000) {
      if (++tries > 5) ev.note('Lost the host. Return to the menu.');
      else { ev.note(`Reconnecting (${tries}/5)`); connect(); }
    }
  }, 2000);
  return { ping: () => rtt, send: a => { if (c?.open) c.send({ v: 1, seq: ++seq, ...a }); } };
}
