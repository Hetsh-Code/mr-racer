const http = require('http');
const fs = require('fs');
const path = require('path');
const { WebSocketServer } = require('ws');

const PORT = process.env.PORT || 3000;
const DIST_DIR = path.join(__dirname, 'dist');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
};

// Room store: roomCode -> { code, hostId, hostName, config: { gameType, trackId, trackSeed, laps }, members: Map<id, { ws, player }> }
const rooms = new Map();

function serializeRoom(room) {
  return {
    code: room.code,
    hostName: room.hostName,
    count: room.members.size,
    config: room.config
  };
}

const server = http.createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];

  // REST API: list active rooms
  if (urlPath === '/api/rooms') {
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    const list = [];
    for (const room of rooms.values()) {
      list.push(serializeRoom(room));
    }
    res.end(JSON.stringify({ rooms: list }));
    return;
  }

  // REST API: lookup single room config
  if (urlPath.startsWith('/api/room/')) {
    const code = decodeURIComponent(urlPath.slice('/api/room/'.length)).toUpperCase();
    const room = rooms.get(code);
    if (!room) {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Room not found' }));
      return;
    }
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(serializeRoom(room)));
    return;
  }

  let filePath = path.join(DIST_DIR, urlPath === '/' ? 'index.html' : urlPath);
  if (!filePath.startsWith(DIST_DIR)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(DIST_DIR, 'index.html');
  }
  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
  fs.createReadStream(filePath).pipe(res);
});

const wss = new WebSocketServer({ server, path: '/ws' });
let nextId = 1;

function broadcast(roomCode, msg, excludeId = null) {
  const room = rooms.get(roomCode);
  if (!room) return;
  const raw = JSON.stringify(msg);
  for (const [id, entry] of room.members.entries()) {
    if (id !== excludeId && entry.ws.readyState === 1) {
      entry.ws.send(raw);
    }
  }
}

function leaveCurrentRoom(id, roomCode) {
  if (!roomCode || !rooms.has(roomCode)) return;
  const room = rooms.get(roomCode);
  room.members.delete(id);
  broadcast(roomCode, { type: 'leave', id });
  if (room.members.size === 0) {
    rooms.delete(roomCode);
  }
}

wss.on('connection', (ws) => {
  const id = `p_${nextId++}`;
  let currentRoom = null;

  ws.on('message', (raw) => {
    let data;
    try { data = JSON.parse(raw.toString()); } catch { return; }

    // Host creates (or configures) a room with locked map/type/seed/laps
    if (data.type === 'create_room') {
      const code = String(data.room || `R${Math.floor(1000 + Math.random() * 8999)}`).toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 12);
      if (currentRoom) leaveCurrentRoom(id, currentRoom);
      currentRoom = code;
      const room = {
        code,
        hostId: id,
        hostName: String(data.name || 'Host').slice(0, 16),
        config: {
          gameType: data.config?.gameType === 'track' ? 'track' : 'openworld',
          trackId: data.config?.trackId || 'coastal_drift',
          trackSeed: Number(data.config?.trackSeed) || 12345,
          laps: Number(data.config?.laps) || 3
        },
        members: new Map()
      };
      const player = {
        id,
        name: room.hostName,
        carId: data.carId || 'viper',
        custom: data.custom || null,
        isHost: true,
        x: 0, y: 0, z: 0, heading: 0, speed: 0, lap: 1, raceProgress: 0
      };
      room.members.set(id, { ws, player });
      rooms.set(code, room);

      ws.send(JSON.stringify({
        type: 'room_created',
        id,
        room: serializeRoom(room),
        peers: []
      }));
      return;
    }

    // Host updates room config while waiting/choosing map
    if (data.type === 'update_room' && currentRoom && rooms.has(currentRoom)) {
      const room = rooms.get(currentRoom);
      if (room.hostId !== id) return;
      if (data.config) {
        room.config = {
          gameType: data.config.gameType === 'track' ? 'track' : 'openworld',
          trackId: data.config.trackId || room.config.trackId,
          trackSeed: Number(data.config.trackSeed) || room.config.trackSeed,
          laps: Number(data.config.laps) || room.config.laps
        };
      }
      broadcast(currentRoom, { type: 'room_updated', room: serializeRoom(room) });
      return;
    }

    // Guest joins an existing room — locked strictly to host's room.config!
    if (data.type === 'join_room' || data.type === 'join') {
      const code = String(data.room || '').toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 12);
      let room = rooms.get(code);
      if (!room) {
        if (data.type === 'join_room') {
          ws.send(JSON.stringify({ type: 'error', message: `Room "${code}" does not exist.` }));
          return;
        }
        // Legacy auto-create for plain 'join'
        room = {
          code,
          hostId: id,
          hostName: String(data.name || 'Host').slice(0, 16),
          config: {
            gameType: data.gameType === 'track' ? 'track' : 'openworld',
            trackId: data.trackId || 'coastal_drift',
            trackSeed: Number(data.trackSeed) || 12345,
            laps: Number(data.laps) || 3
          },
          members: new Map()
        };
        rooms.set(code, room);
      }
      if (currentRoom && currentRoom !== code) leaveCurrentRoom(id, currentRoom);
      currentRoom = code;

      const player = {
        id,
        name: String(data.name || 'Racer').slice(0, 16),
        carId: data.carId || 'viper',
        custom: data.custom || null,
        isHost: room.hostId === id,
        x: 0, y: 0, z: 0, heading: 0, speed: 0, lap: 1, raceProgress: 0
      };
      const peers = [];
      for (const [pid, entry] of room.members.entries()) {
        if (pid !== id) peers.push(entry.player);
      }
      room.members.set(id, { ws, player });

      ws.send(JSON.stringify({
        type: 'welcome',
        id,
        room: serializeRoom(room),
        peers
      }));
      broadcast(code, { type: 'peer_join', player }, id);
      return;
    }

    if (data.type === 'list_rooms') {
      const list = [];
      for (const r of rooms.values()) list.push(serializeRoom(r));
      ws.send(JSON.stringify({ type: 'rooms_list', rooms: list }));
      return;
    }

    if (data.type === 'state' && currentRoom && rooms.has(currentRoom)) {
      const room = rooms.get(currentRoom);
      const entry = room.members.get(id);
      if (!entry) return;
      Object.assign(entry.player, {
        x: data.x, y: data.y, z: data.z,
        heading: data.heading,
        speed: data.speed,
        boosting: data.boosting,
        drifting: data.drifting,
        lap: data.lap,
        raceProgress: data.raceProgress
      });
      broadcast(currentRoom, { ...data, type: 'peer_state', id }, id);
    }
  });

  ws.on('close', () => {
    leaveCurrentRoom(id, currentRoom);
  });
});

server.listen(PORT, () => {
  console.log(`MR. RACER 3D server running at http://localhost:${PORT}`);
});
