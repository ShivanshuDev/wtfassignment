const { WebSocketServer } = require('ws');

let wss = null;

function initWebSocket(server) {
  wss = new WebSocketServer({ server });

  wss.on('connection', (ws) => {
    console.log('New WebSocket client connected');

    ws.on('close', () => {
      console.log('WebSocket client disconnected');
    });

    // Send a connection confirmation message
    ws.send(JSON.stringify({ type: 'CONNECTED', message: 'Successfully connected to LivePulse WebSocket server' }));
  });
}

function broadcast(event) {
  if (!wss) {
    console.warn('WebSocket server not initialized yet');
    return;
  }

  const payload = JSON.stringify(event);
  wss.clients.forEach((client) => {
    if (client.readyState === 1) { // 1 means OPEN
      client.send(payload);
    }
  });
}

module.exports = {
  initWebSocket,
  broadcast,
};
