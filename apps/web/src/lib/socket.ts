import { io, Socket } from 'socket.io-client';

let socket: Socket | null = null;
let activeToken: string | null = null;

/**
 * Connects an authenticated Socket.IO client using the user's real Bearer token.
 * Never opens anonymous/unauthenticated connections.
 */
export function connectSocket(token: string): Socket {
  const cleanToken = token.trim();
  if (!cleanToken) {
    throw new Error('Cannot connect Socket.IO without an authentication token.');
  }

  if (socket && activeToken === cleanToken) {
    if (!socket.connected) {
      socket.connect();
    }
    return socket;
  }

  if (socket) {
    socket.removeAllListeners();
    socket.disconnect();
    socket = null;
  }

  activeToken = cleanToken;
  const origin = typeof window !== 'undefined' ? window.location.origin : undefined;

  socket = io(origin, {
    path: '/socket.io',
    auth: { token: cleanToken },
    transports: ['websocket', 'polling'],
    autoConnect: true,
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 8000,
    timeout: 5000,
  });

  return socket;
}

/**
 * Returns the active authenticated socket, or null if not signed in.
 */
export function getSocket(): Socket | null {
  return socket;
}

export function disconnectSocket() {
  activeToken = null;
  if (socket) {
    socket.removeAllListeners();
    socket.disconnect();
    socket = null;
  }
}
