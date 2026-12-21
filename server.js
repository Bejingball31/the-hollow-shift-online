const { WebSocketServer, WebSocket } = require('ws');
const { randomUUID } = require('crypto');

const PORT = Number(process.env.PORT || 2567);
const MAX_PLAYERS_PER_ROOM = 12;
const rooms = new Map();
const wss = new WebSocketServer({ port: PORT, maxPayload: 2048 });

function cleanRoom(value) {
  return String(value || 'MAIN').toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 16) || 'MAIN';
}
function send(ws, data) {
  if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(data));
}
function roomPlayers(room) {
  const members = rooms.get(room);
  if (!members) return [];
  return [...members.values()].map(p => ({ id: p.id, x: p.x, y: p.y, z: p.z, yaw: p.yaw }));
}
function broadcastRoom(room) {
  const members = rooms.get(room);
  if (!members) return;
  const message = JSON.stringify({ type: 'state', players: roomPlayers(room) });
  for (const client of members.keys()) {
    if (client.readyState === WebSocket.OPEN) client.send(message);
  }
}
function leaveRoom(ws) {
  if (!ws.room) return;
  const members = rooms.get(ws.room);
  if (members) {
    members.delete(ws);
    if (members.size === 0) rooms.delete(ws.room);
    else broadcastRoom(ws.room);
  }
  ws.room = null;
}

wss.on('connection', ws => {
  ws.id = randomUUID();
  ws.room = null;
  ws.lastMove = 0;
  ws.player = { id: ws.id, x: 0, y: 1.68, z: 5, yaw: 0 };
  send(ws, { type: 'welcome', id: ws.id });

  ws.on('message', raw => {
    let data;
    try { data = JSON.parse(raw.toString()); } catch { return; }
    if (!data || typeof data !== 'object') return;

    if (data.type === 'join') {
      const room = cleanRoom(data.room);
      leaveRoom(ws);
      if (!rooms.has(room)) rooms.set(room, new Map());
      const members = rooms.get(room);
      if (members.size >= MAX_PLAYERS_PER_ROOM) {
        send(ws, { type: 'error', message: 'That online room is full. Try another room code.' });
        ws.close(1008, 'Room full');
        return;
      }
      ws.room = room;
      members.set(ws, ws.player);
      send(ws, { type: 'joined', room, players: roomPlayers(room) });
      broadcastRoom(room);
      return;
    }

    if (data.type === 'move' && ws.room) {
      const now = Date.now();
      if (now - ws.lastMove < 40) return;
      ws.lastMove = now;
      const values = [data.x, data.y, data.z, data.yaw].map(Number);
      if (!values.every(Number.isFinite)) return;
      const [x, y, z, yaw] = values;
      if (Math.abs(x) > 10000 || Math.abs(y) > 1000 || Math.abs(z) > 10000 || Math.abs(yaw) > 1000) return;
      Object.assign(ws.player, { x, y, z, yaw });
      const members = rooms.get(ws.room);
      if (members) members.set(ws, ws.player);
      broadcastRoom(ws.room);
    }
  });

  ws.on('close', () => leaveRoom(ws));
  ws.on('error', () => leaveRoom(ws));
});

const heartbeat = setInterval(() => {
  for (const ws of wss.clients) {
    if (ws.isAlive === false) { ws.terminate(); continue; }
    ws.isAlive = false;
    ws.ping();
  }
}, 30000);
wss.on('connection', ws => {
  ws.isAlive = true;
  ws.on('pong', () => { ws.isAlive = true; });
});
wss.on('close', () => clearInterval(heartbeat));
console.log(`THE HOLLOW SHIFT online server listening on port ${PORT}`);
