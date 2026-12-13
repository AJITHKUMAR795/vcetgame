import http from 'node:http';
import { attachMultiplayerServer } from './socketServer.mjs';

const PORT = Number(process.env.PORT || process.env.SOCKET_PORT || 3001);
const HOST = process.env.HOST || '0.0.0.0';

const httpServer = http.createServer((req, res) => {
  if (req.url === '/health') {
    res.writeHead(200, {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
    });
    res.end(
      JSON.stringify({
        ok: true,
        service: 'vcet-campus-arena-multiplayer',
        ...mp.getStats(),
      })
    );
    return;
  }

  res.writeHead(200, { 'Content-Type': 'text/plain' });
  res.end('VCET Campus Arena Multiplayer Server Running\n');
});

const mp = attachMultiplayerServer(httpServer, {
  corsOrigin: process.env.CORS_ORIGIN || '*',
});

httpServer.listen(PORT, HOST, () => {
  console.log(
    `[VCET Multiplayer] Socket.io server listening on http://${HOST}:${PORT} (25Hz tick)`
  );
});
