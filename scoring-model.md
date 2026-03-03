import { WebSocketServer, WebSocket } from 'ws'
import http from 'http'

let wss: WebSocketServer

export function initWebSocket(server: http.Server) {
  wss = new WebSocketServer({ server, path: '/ws' })
  wss.on('connection', (socket) => {
    socket.send(JSON.stringify({ type: 'connected', service: 'ChainCred' }))
    socket.on('error', (e) => console.error('[WS]', e.message))
  })
  // Simulate live score updates every 20s
  setInterval(() => {
    const fakeAddrs = [
      '0xA1B2C3D4E5F6A1B2C3D4E5F6A1B2C3D4E5F6A1B2',
      '0xB2C3D4E5F6A1B2C3D4E5F6A1B2C3D4E5F6A1B2C3',
    ]
    broadcast({
      type: 'score_tick',
      data: {
        agent: fakeAddrs[Math.floor(Math.random() * fakeAddrs.length)],
        delta: Math.random() > 0.5 ? 1 : -1,
        ts: Date.now(),
      },
    })
  }, 20000)
}

export function broadcast(data: object) {
  if (!wss) return
  const msg = JSON.stringify(data)
  wss.clients.forEach((c) => { if (c.readyState === WebSocket.OPEN) c.send(msg) })
}
