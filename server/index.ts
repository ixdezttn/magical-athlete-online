import express from 'express';
import { createServer } from 'http';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import { Server } from 'socket.io';
import { GameRoom } from './gameRoom.ts';
import { AthleteId, DraftMode, EmotePayload, TrackScheduleMode } from '../shared/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const isDevFlag = process.argv.includes('--dev');
const isProd = !isDevFlag || process.env.NODE_ENV === 'production' || process.env.RENDER === 'true';
const PORT = Number(process.env.PORT) || 3000;

function getLanUrls(port: number): string[] {
  const nets = os.networkInterfaces();
  const urls: string[] = [];
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === 'IPv4' && !net.internal) {
        urls.push(`http://${net.address}:${port}`);
      }
    }
  }
  return urls;
}

function generateRoomCode(existing: Map<string, GameRoom>): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 100; attempt++) {
    let code = '';
    for (let i = 0; i < 4; i++) {
      code += chars[Math.floor(Math.random() * chars.length)];
    }
    if (!existing.has(code)) return code;
  }
  return Math.random().toString(36).slice(2, 6).toUpperCase();
}

async function bootstrap() {
  const app = express();
  app.set('trust proxy', 1);
  const httpServer = createServer(app);
  const io = new Server(httpServer, {
    cors: { origin: '*' },
    pingInterval: 20000,
    pingTimeout: 25000,
  });

  const rooms = new Map<string, GameRoom>();
  const socketToRoom = new Map<string, { roomCode: string; playerId: string }>();

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      mode: isProd ? 'production' : 'development',
      activeRooms: rooms.size,
      lanUrls: isProd ? [] : getLanUrls(PORT),
    });
  });

  io.on('connection', (socket) => {
    socket.on(
      'room:create',
      (
        payload: { playerId: string; playerName: string; aiCount?: number },
        cb?: (res: { ok: boolean; roomCode?: string; error?: string }) => void
      ) => {
        const code = generateRoomCode(rooms);
        const room = new GameRoom(code, io);
        rooms.set(code, room);

        socket.join(code);
        socketToRoom.set(socket.id, { roomCode: code, playerId: payload.playerId });
        const res = room.addOrReconnectPlayer(payload.playerId, payload.playerName, socket.id);
        const aiToCreate = Math.min(5, Math.max(0, Number(payload.aiCount) || 0));
        for (let i = 0; i < aiToCreate; i++) {
          room.addAiPlayer(payload.playerId);
        }
        cb?.({ ok: res.ok, roomCode: code, error: res.error });
      }
    );

    socket.on(
      'room:join',
      (
        payload: { roomCode: string; playerId: string; playerName: string },
        cb?: (res: { ok: boolean; roomCode?: string; error?: string }) => void
      ) => {
        const code = (payload.roomCode || '').trim().toUpperCase();
        const room = rooms.get(code);
        if (!room) {
          cb?.({ ok: false, error: `找不到房間代碼「${code}」，請確認房號是否正確！` });
          return;
        }
        socket.join(code);
        socketToRoom.set(socket.id, { roomCode: code, playerId: payload.playerId });
        const res = room.addOrReconnectPlayer(payload.playerId, payload.playerName, socket.id);
        cb?.({ ok: res.ok, roomCode: code, error: res.error });
      }
    );

    socket.on('room:leave', () => {
      const info = socketToRoom.get(socket.id);
      if (!info) return;
      socket.leave(info.roomCode);
      const room = rooms.get(info.roomCode);
      room?.handleDisconnect(socket.id);
      socketToRoom.delete(socket.id);
    });

    socket.on('room:add_ai', (_payload, cb?: (res: { ok: boolean; error?: string }) => void) => {
      const info = socketToRoom.get(socket.id);
      const room = info ? rooms.get(info.roomCode) : null;
      if (!room || !info) return cb?.({ ok: false, error: '未加入房間' });
      const res = room.addAiPlayer(info.playerId);
      cb?.(res);
    });

    socket.on('room:remove_player', (payload: { targetId: string }, cb?: (res: { ok: boolean; error?: string }) => void) => {
      const info = socketToRoom.get(socket.id);
      const room = info ? rooms.get(info.roomCode) : null;
      if (!room || !info) return cb?.({ ok: false, error: '未加入房間' });
      const res = room.removePlayer(info.playerId, payload.targetId);
      cb?.(res);
    });

    socket.on('room:update_settings', (payload: Partial<{ draftMode: DraftMode; trackSchedule: TrackScheduleMode }>) => {
      const info = socketToRoom.get(socket.id);
      const room = info ? rooms.get(info.roomCode) : null;
      if (!room || !info) return;
      room.updateSettings(info.playerId, payload);
    });

    socket.on('room:start', (_payload, cb?: (res: { ok: boolean; error?: string }) => void) => {
      const info = socketToRoom.get(socket.id);
      const room = info ? rooms.get(info.roomCode) : null;
      if (!room || !info) return cb?.({ ok: false, error: '未加入房間' });
      const res = room.startGame(info.playerId);
      cb?.(res);
    });

    socket.on('room:return_lobby', () => {
      const info = socketToRoom.get(socket.id);
      const room = info ? rooms.get(info.roomCode) : null;
      if (!room || !info) return;
      room.returnToLobby(info.playerId);
    });

    socket.on('draft:pick', (payload: { athleteId: AthleteId }, cb?: (res: { ok: boolean; error?: string }) => void) => {
      const info = socketToRoom.get(socket.id);
      const room = info ? rooms.get(info.roomCode) : null;
      if (!room || !info) return cb?.({ ok: false, error: '未加入房間' });
      const res = room.handleDraftPick(info.playerId, payload.athleteId);
      cb?.(res);
    });

    socket.on('pick:submit', (payload: { picks: AthleteId[] }, cb?: (res: { ok: boolean; error?: string }) => void) => {
      const info = socketToRoom.get(socket.id);
      const room = info ? rooms.get(info.roomCode) : null;
      if (!room || !info) return cb?.({ ok: false, error: '未加入房間' });
      const res = room.submitSecretPicks(info.playerId, payload.picks);
      cb?.(res);
    });

    socket.on('race:roll', (_payload, cb?: (res: { ok: boolean; error?: string }) => void) => {
      const info = socketToRoom.get(socket.id);
      const room = info ? rooms.get(info.roomCode) : null;
      if (!room || !info) return cb?.({ ok: false, error: '未加入房間' });
      const res = room.handleRollClick(info.playerId);
      cb?.(res);
    });

    socket.on(
      'race:choice',
      (payload: { choiceId: string; optionId: string }, cb?: (res: { ok: boolean; error?: string }) => void) => {
        const info = socketToRoom.get(socket.id);
        const room = info ? rooms.get(info.roomCode) : null;
        if (!room || !info) return cb?.({ ok: false, error: '未加入房間' });
        const res = room.submitChoice(info.playerId, payload.choiceId, payload.optionId);
        cb?.(res);
      }
    );

    socket.on('race:next_heat', (_payload, cb?: (res: { ok: boolean; error?: string }) => void) => {
      const info = socketToRoom.get(socket.id);
      const room = info ? rooms.get(info.roomCode) : null;
      if (!room || !info) return cb?.({ ok: false, error: '未加入房間' });
      const res = room.proceedToNextHeat(info.playerId);
      cb?.(res);
    });

    socket.on('room:emote', (payload: { emoji: string; text: string }) => {
      const info = socketToRoom.get(socket.id);
      const room = info ? rooms.get(info.roomCode) : null;
      if (!room || !info) return;
      const state = room.getPublicState();
      const player = state.players.find((p) => p.id === info.playerId);
      if (!player) return;
      const emote: EmotePayload = {
        id: `em_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        playerId: player.id,
        playerName: player.name,
        playerColor: player.color,
        emoji: payload.emoji,
        text: payload.text,
      };
      io.to(info.roomCode).emit('room:emote', emote);
    });

    socket.on('disconnect', () => {
      const info = socketToRoom.get(socket.id);
      if (!info) return;
      const room = rooms.get(info.roomCode);
      room?.handleDisconnect(socket.id);
      socketToRoom.delete(socket.id);
    });
  });

  // Periodic cleanup of inactive empty rooms (every 5 minutes)
  setInterval(() => {
    const now = Date.now();
    for (const [code, room] of rooms.entries()) {
      if (room.isEmptyOfHumans && now - room.lastActivityAt > 15 * 60 * 1000) {
        rooms.delete(code);
      }
    }
  }, 5 * 60 * 1000);

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(rootDir, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    const lanUrls = getLanUrls(PORT);
    console.log(`\n🏁 Magical Athlete Online Server Ready!`);
    console.log(`   ➜ 本機電腦連線: http://localhost:${PORT}`);
    for (const u of lanUrls) {
      console.log(`   ➜ 手機區網連線: ${u}`);
    }
  });
}

void bootstrap();
