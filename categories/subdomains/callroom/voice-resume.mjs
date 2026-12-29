export const shouldReconnect=(room,now=Date.now())=>Boolean(room?.resumable&&room.admitted&&room.expiresAt>now);
