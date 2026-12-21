
const http = require("http");
const fs = require("fs");
const path = require("path");
const { WebSocketServer, WebSocket } = require("ws");
const { randomUUID } = require("crypto");

const PORT = Number(process.env.PORT || 10000);
const MAX_PLAYERS_PER_ROOM = 12;
const MOVE_INTERVAL_MS = 40;
const GAME_FILE = path.join(__dirname, "index.html");

const server = http.createServer((req, res) => {
  const pathname = new URL(req.url, `http://${req.headers.host || "localhost"}`).pathname;

  if (req.method !== "GET" && req.method !== "HEAD") {
    res.writeHead(405);
    return res.end("Method Not Allowed");
  }

  if (pathname === "/health") {
    res.writeHead(200, { "Content-Type": "text/plain" });
    return res.end("The Hollow Shift is online.");
  }

  if (pathname === "/" || pathname === "/index.html") {
    fs.readFile(GAME_FILE, (err, data) => {
      if (err) {
        res.writeHead(500);
        return res.end("index.html is missing!");
      }
      res.writeHead(200, {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-cache"
      });
      if (req.method === "HEAD") return res.end();
      res.end(data);
    });
    return;
  }

  res.writeHead(404);
  res.end("Not Found");
});

const wss = new WebSocketServer({ server });
const clients = new Map();
const rooms = new Map();

function cleanRoom(value) {
  return String(value || "MAIN").toUpperCase()
    .replace(/[^A-Z0-9_-]/g, "").slice(0, 20) || "MAIN";
}

function cleanName(value) {
  return String(value || "Player")
    .replace(/[<>]/g, "").replace(/\s+/g, " ")
    .trim().slice(0, 18) || "Player";
}

function send(ws, data) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(data));
  }
}

function roomPlayers(room) {
  return [...(rooms.get(room) || [])]
    .map(ws => clients.get(ws)).filter(Boolean);
}

function broadcast(room) {
  const players = roomPlayers(room).map(p => ({
    id: p.id,
    name: p.name,
    x: p.x,
    y: p.y,
    z: p.z,
    yaw: p.yaw
  }));

  const packet = JSON.stringify({ type: "state", players });

  for (const ws of rooms.get(room) || []) {
    if (ws.readyState === WebSocket.OPEN) ws.send(packet);
  }
}

function leave(ws) {
  const p = clients.get(ws);
  if (!p || !p.room) return;

  const room = p.room;
  p.room = null;
  const members = rooms.get(room);

  if (members) {
    members.delete(ws);
    if (members.size === 0) rooms.delete(room);
    else broadcast(room);
  }
}

wss.on("connection", ws => {
  const p = {
    id: randomUUID(),
    name: "Player",
    room: null,
    x: 0, y: 1.68, z: 0, yaw: 0,
    lastMove: 0
  };

  clients.set(ws, p);
  ws.isAlive = true;
  send(ws, { type: "welcome", id: p.id });

  ws.on("pong", () => { ws.isAlive = true; });

  ws.on("message", raw => {
    let data;
    try {
      data = JSON.parse(raw.toString());
    } catch {
      return;
    }

    if (data.type === "join") {
      const room = cleanRoom(data.room);
      leave(ws);

      const members = rooms.get(room) || new Set();

      if (members.size >= MAX_PLAYERS_PER_ROOM) {
        send(ws, { type: "error", message: "Room is full." });
        return;
      }

      p.room = room;
      p.name = cleanName(data.name);
      members.add(ws);
      rooms.set(room, members);

      send(ws, {
        type: "joined",
        room,
        id: p.id,
        count: members.size
      });

      broadcast(room);
      return;
    }

    if (data.type === "move" && p.room) {
      if (Date.now() - p.lastMove < MOVE_INTERVAL_MS) return;
      p.lastMove = Date.now();

      for (const key of ["x", "y", "z", "yaw"]) {
        const value = Number(data[key]);
        if (Number.isFinite(value)) {
          p[key] = Math.max(-100000, Math.min(100000, value));
        }
      }

      broadcast(p.room);
    }
  });

  ws.on("close", () => {
    leave(ws);
    clients.delete(ws);
  });

  ws.on("error", () => {
    leave(ws);
    clients.delete(ws);
  });
});

const heartbeat = setInterval(() => {
  for (const ws of wss.clients) {
    if (!ws.isAlive) {
      ws.terminate();
      continue;
    }
    ws.isAlive = false;
    ws.ping();
  }
}, 30000);

server.listen(PORT, "0.0.0.0", () => {
  console.log(
    `The Hollow Shift website + multiplayer listening on port ${PORT}`
  );
});

server.on("close", () => clearInterval(heartbeat));
