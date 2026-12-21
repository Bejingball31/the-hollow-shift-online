// The Hollow Shift multiplayer server
// WebSocket presence + player position/name sync (not shared enemies/items/doors).
const { WebSocketServer, WebSocket } = require("ws");
const { randomUUID } = require("crypto");

const PORT = Number(process.env.PORT || 2567);
const MAX_PLAYERS_PER_ROOM = 12;
const MOVE_INTERVAL_MS = 40;
const MAX_COORDINATE = 100000;

const wss = new WebSocketServer({ port: PORT });
const clients = new Map(); // ws -> player
const rooms = new Map();   // room code -> Set<ws>

function cleanRoom(value) {
  return String(value || "MAIN").toUpperCase().replace(/[^A-Z0-9_-]/g, "").slice(0, 20) || "MAIN";
}
function cleanName(value) {
  const name = String(value || "Player").replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0, 18);
  return name || "Player";
}
function safeNumber(value, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? Math.max(-MAX_COORDINATE, Math.min(MAX_COORDINATE, n)) : fallback;
}
function send(ws, payload) {
  if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(payload));
}
function getRoomPlayers(room) {
  const members = rooms.get(room);
  if (!members) return [];
  return [...members].map(ws => clients.get(ws)).filter(Boolean);
}
function broadcastRoom(room) {
  const players = getRoomPlayers(room).map(p => ({
    id: p.id, name: p.name, x: p.x, y: p.y, z: p.z, yaw: p.yaw
  }));
  const packet = JSON.stringify({ type: "state", players });
  for (const ws of rooms.get(room) || []) {
    if (ws.readyState === WebSocket.OPEN) ws.send(packet);
  }
}
function leaveRoom(ws) {
  const player = clients.get(ws);
  if (!player || !player.room) return;
  const room = player.room;
  const members = rooms.get(room);
  if (members) {
    members.delete(ws);
    if (members.size === 0) rooms.delete(room);
    else broadcastRoom(room);
  }
  player.room = null;
}

wss.on("connection", ws => {
  const player = {
    id: randomUUID(), name: "Player", room: null,
    x: 0, y: 1.68, z: 0, yaw: 0, lastMoveAt: 0,
    alive: true
  };
  clients.set(ws, player);
  send(ws, { type: "welcome", id: player.id });

  ws.on("message", raw => {
    let data;
    try { data = JSON.parse(raw.toString()); } catch { return; }
    if (!data || typeof data !== "object") return;

    if (data.type === "join") {
      const room = cleanRoom(data.room);
      leaveRoom(ws);
      const members = rooms.get(room) || new Set();
      if (members.size >= MAX_PLAYERS_PER_ROOM) {
        send(ws, { type: "error", message: "That room is full. Try another room code." });
        return;
      }
      player.room = room;
      player.name = cleanName(data.name);
      player.x = 0; player.y = 1.68; player.z = 0; player.yaw = 0;
      members.add(ws);
      rooms.set(room, members);
      send(ws, { type: "joined", room, id: player.id, count: members.size });
      broadcastRoom(room);
      return;
    }

    if (data.type === "move" && player.room) {
      const now = Date.now();
      if (now - player.lastMoveAt < MOVE_INTERVAL_MS) return;
      player.lastMoveAt = now;
      player.x = safeNumber(data.x, player.x);
      player.y = safeNumber(data.y, player.y);
      player.z = safeNumber(data.z, player.z);
      player.yaw = safeNumber(data.yaw, player.yaw);
      broadcastRoom(player.room);
    }
  });

  ws.on("close", () => {
    leaveRoom(ws);
    clients.delete(ws);
  });
  ws.on("error", () => {
    leaveRoom(ws);
    clients.delete(ws);
  });
});

const heartbeat = setInterval(() => {
  for (const ws of wss.clients) {
    if (ws.isAlive === false) {
      ws.terminate();
      continue;
    }
    ws.isAlive = false;
    ws.ping();
  }
}, 30000);

wss.on("connection", ws => {
  ws.isAlive = true;
  ws.on("pong", () => { ws.isAlive = true; });
});
wss.on("close", () => clearInterval(heartbeat));

console.log(`The Hollow Shift server listening on port ${PORT}`);
