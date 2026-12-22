// Real-time multiplayer client with Host Room Creation (choose map/type)
// and Locked Guest Joining (always joins exact same map/type/seed/laps).
// Uses WebSocket server when available, with BroadcastChannel cross-tab fallback!

export class NetworkClient {
  constructor() {
    this.ws = null;
    this.bc = null;
    this.connected = false;
    this.transport = 'offline'; // 'ws' | 'local' | 'offline'
    this.myId = `tab_${Math.random().toString(36).slice(2, 9)}`;
    this.room = null;
    this.roomMeta = null; // { code, hostName, count, config: { gameType, trackId, trackSeed, laps } }
    this.isHost = false;
    this.peers = new Map();
    this.onPeerJoin = null;
    this.onPeerLeave = null;
    this.onPeerState = null;
    this.onStatus = null;
    this.onRoomUpdated = null;
    this.sendTimer = 0;
  }

  async fetchRooms() {
    try {
      const res = await fetch('/api/rooms', { cache: 'no-store' });
      if (!res.ok) return [];
      const data = await res.json();
      return data.rooms || [];
    } catch {
      return [];
    }
  }

  async lookupRoom(code) {
    const clean = String(code || '').toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 12);
    if (!clean) return { ok: false, error: 'Enter a room code.' };
    try {
      const res = await fetch(`/api/room/${encodeURIComponent(clean)}`, { cache: 'no-store' });
      if (!res.ok) return { ok: false, error: `Room "${clean}" not found.` };
      const room = await res.json();
      return { ok: true, room };
    } catch {
      return { ok: false, error: 'Server unreachable (try local tab room).' };
    }
  }

  _openWS() {
    return new Promise((resolve, reject) => {
      if (this.ws && this.ws.readyState === 1) return resolve(this.ws);
      const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${proto}//${location.host}/ws`);
      const timer = setTimeout(() => {
        try { ws.close(); } catch {}
        reject(new Error('WS timeout'));
      }, 1500);
      ws.onopen = () => {
        clearTimeout(timer);
        this.ws = ws;
        this.transport = 'ws';
        this.connected = true;
        ws.onmessage = (evt) => {
          let msg;
          try { msg = JSON.parse(evt.data); } catch { return; }
          this._handleMessage(msg);
        };
        ws.onclose = () => {
          if (this.transport === 'ws') {
            this.connected = false;
            this.transport = 'offline';
            this._emitStatus();
          }
        };
        resolve(ws);
      };
      ws.onerror = () => {
        clearTimeout(timer);
        reject(new Error('WS error'));
      };
    });
  }

  createRoom(code, playerInfo, config) {
    this.disconnect();
    this.room = String(code || `R${Math.floor(1000 + Math.random() * 8999)}`).toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 12);
    this.isHost = true;
    this.playerInfo = playerInfo;
    this.roomMeta = {
      code: this.room,
      hostName: playerInfo.name,
      count: 1,
      config
    };

    return this._openWS()
      .then((ws) => {
        ws.send(JSON.stringify({
          type: 'create_room',
          room: this.room,
          name: playerInfo.name,
          carId: playerInfo.carId,
          custom: playerInfo.custom,
          config
        }));
        this._emitStatus();
        return { ok: true, room: this.roomMeta, transport: 'ws' };
      })
      .catch(() => {
        this._startLocalRoom(true, config);
        return { ok: true, room: this.roomMeta, transport: 'local' };
      });
  }

  joinRoom(code, playerInfo) {
    this.disconnect();
    const clean = String(code || '').toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 12);
    if (!clean) return Promise.resolve({ ok: false, error: 'Enter a valid room code.' });
    this.room = clean;
    this.isHost = false;
    this.playerInfo = playerInfo;

    return this._openWS()
      .then((ws) => new Promise((resolve) => {
        const prev = this._pendingJoinResolve;
        if (prev) prev({ ok: false, error: 'Cancelled' });
        this._pendingJoinResolve = resolve;
        ws.send(JSON.stringify({
          type: 'join_room',
          room: clean,
          name: playerInfo.name,
          carId: playerInfo.carId,
          custom: playerInfo.custom
        }));
        setTimeout(() => {
          if (this._pendingJoinResolve === resolve) {
            this._pendingJoinResolve = null;
            resolve({ ok: false, error: 'Timed out joining room.' });
          }
        }, 2500);
      }))
      .catch(() => {
        // Fallback: local BroadcastChannel room lookup across tabs
        return new Promise((resolve) => {
          if (typeof BroadcastChannel === 'undefined') {
            return resolve({ ok: false, error: 'Could not connect to server.' });
          }
          const bc = new BroadcastChannel(`mrracer_${clean}`);
          this.bc = bc;
          this.transport = 'local';
          this.connected = true;
          let resolved = false;
          bc.onmessage = (evt) => {
            const msg = evt.data;
            if (!msg || msg.from === this.myId) return;
            if (msg.type === 'room_meta_reply' && !resolved) {
              resolved = true;
              this.roomMeta = msg.room;
              this._emitStatus();
              resolve({ ok: true, room: msg.room, transport: 'local' });
            } else {
              this._handleLocalMessage(msg);
            }
          };
          bc.postMessage({ type: 'room_meta_req', from: this.myId, player: { id: this.myId, ...playerInfo } });
          setTimeout(() => {
            if (!resolved) {
              bc.close();
              this.bc = null;
              this.connected = false;
              this.transport = 'offline';
              resolve({ ok: false, error: `Room "${clean}" not found.` });
            }
          }, 900);
        });
      });
  }

  _startLocalRoom(isHost, config) {
    if (typeof BroadcastChannel === 'undefined') return;
    this.bc = new BroadcastChannel(`mrracer_${this.room}`);
    this.transport = 'local';
    this.connected = true;
    this.bc.onmessage = (evt) => this._handleLocalMessage(evt.data);
    this._emitStatus();
  }

  _handleLocalMessage(msg) {
    if (!msg || msg.from === this.myId) return;
    if (msg.type === 'room_meta_req' && this.isHost && this.roomMeta) {
      this.bc?.postMessage({ type: 'room_meta_reply', from: this.myId, room: this.roomMeta });
      if (msg.player) this._handleMessage({ type: 'peer_join', player: msg.player });
    } else if (msg.type === 'hello') {
      this._handleMessage({ type: 'peer_join', player: msg.player });
      this.bc?.postMessage({ type: 'hello_ack', from: this.myId, player: { id: this.myId, ...this.playerInfo } });
    } else if (msg.type === 'hello_ack') {
      this._handleMessage({ type: 'peer_join', player: msg.player });
    } else {
      this._handleMessage(msg);
    }
  }

  announceInGame() {
    if (this.transport === 'local' && this.bc) {
      this.bc.postMessage({ type: 'hello', from: this.myId, player: { id: this.myId, ...this.playerInfo } });
    }
  }

  updateRoomConfig(config) {
    if (!this.isHost) return;
    if (this.roomMeta) this.roomMeta.config = config;
    if (this.transport === 'ws' && this.ws && this.ws.readyState === 1) {
      this.ws.send(JSON.stringify({ type: 'update_room', config }));
    } else if (this.transport === 'local' && this.bc) {
      this.bc.postMessage({ type: 'room_updated', from: this.myId, room: this.roomMeta });
    }
  }

  _handleMessage(msg) {
    if (msg.type === 'room_created') {
      this.myId = msg.id;
      this.roomMeta = msg.room;
      this._emitStatus();
    } else if (msg.type === 'welcome') {
      this.myId = msg.id;
      this.roomMeta = msg.room;
      (msg.peers || []).forEach((p) => {
        this.peers.set(p.id, p);
        this.onPeerJoin?.(p);
      });
      if (this._pendingJoinResolve) {
        const res = this._pendingJoinResolve;
        this._pendingJoinResolve = null;
        res({ ok: true, room: msg.room, transport: 'ws' });
      }
      this._emitStatus();
    } else if (msg.type === 'error') {
      if (this._pendingJoinResolve) {
        const res = this._pendingJoinResolve;
        this._pendingJoinResolve = null;
        res({ ok: false, error: msg.message || 'Room error' });
      }
    } else if (msg.type === 'room_updated') {
      this.roomMeta = msg.room;
      this.onRoomUpdated?.(msg.room);
      this._emitStatus();
    } else if (msg.type === 'peer_join' && msg.player) {
      if (msg.player.id === this.myId) return;
      this.peers.set(msg.player.id, msg.player);
      this.onPeerJoin?.(msg.player);
      this._emitStatus();
    } else if (msg.type === 'peer_state') {
      if (msg.id === this.myId) return;
      const existing = this.peers.get(msg.id);
      if (existing) Object.assign(existing, msg);
      this.onPeerState?.(msg);
    } else if (msg.type === 'leave') {
      this.peers.delete(msg.id);
      this.onPeerLeave?.(msg.id);
      this._emitStatus();
    }
  }

  sendState(state, dt) {
    if (!this.connected) return;
    this.sendTimer += dt;
    if (this.sendTimer < 0.05) return;
    this.sendTimer = 0;

    const payload = {
      type: 'state',
      id: this.myId,
      from: this.myId,
      x: Math.round(state.x * 100) / 100,
      y: Math.round(state.y * 100) / 100,
      z: Math.round(state.z * 100) / 100,
      heading: Math.round(state.heading * 1000) / 1000,
      speed: Math.round(state.speed * 10) / 10,
      boosting: !!state.boosting,
      drifting: !!state.drifting,
      lap: state.lap || 1,
      raceProgress: state.raceProgress || 0
    };

    if (this.transport === 'ws' && this.ws && this.ws.readyState === 1) {
      this.ws.send(JSON.stringify(payload));
    } else if (this.transport === 'local' && this.bc) {
      this.bc.postMessage({ ...payload, type: 'peer_state' });
    }
  }

  disconnect() {
    if (this.ws) {
      try { this.ws.close(); } catch {}
      this.ws = null;
    }
    if (this.bc) {
      try {
        this.bc.postMessage({ type: 'leave', id: this.myId, from: this.myId });
        this.bc.close();
      } catch {}
      this.bc = null;
    }
    this.peers.clear();
    this.connected = false;
    this.transport = 'offline';
    this.room = null;
    this.roomMeta = null;
    this.isHost = false;
    this._emitStatus();
  }

  getPeerCount() {
    return this.peers.size + 1;
  }

  _emitStatus() {
    this.onStatus?.({
      connected: this.connected,
      transport: this.transport,
      room: this.room,
      count: this.getPeerCount(),
      isHost: this.isHost,
      config: this.roomMeta?.config || null
    });
  }
}
