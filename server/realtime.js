import { Server } from 'socket.io';
import { verifyAdminToken } from './utils/adminToken.js';
import { AdminSession } from './models/AdminSession.js';
import { isDatabaseConnected } from './config/db.js';

let io = null;

/** Socket.IO for live admin updates. Only authenticated admins can connect. */
export function initRealtime(httpServer) {
  io = new Server(httpServer, {
    cors: { origin: true, credentials: true }
  });

  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      const payload = verifyAdminToken(token);
      if (!payload) return next(new Error('unauthorized'));
      if (!isDatabaseConnected()) return next(new Error('database unavailable'));
      const session = await AdminSession.findOne({ jti: payload.jti }).lean();
      if (!session || session.expiresAt.getTime() <= Date.now()) return next(new Error('unauthorized'));
      socket.admin = { id: payload.sub, adminRole: payload.adminRole };
      return next();
    } catch {
      return next(new Error('unauthorized'));
    }
  });

  io.on('connection', socket => {
    socket.join('admins');
  });

  return io;
}

export function emitAdmin(event, payload) {
  try {
    io?.to('admins').emit(event, payload);
  } catch (error) {
    console.error('[socket] emit failed', error.message);
  }
}

export function getIO() {
  return io;
}
