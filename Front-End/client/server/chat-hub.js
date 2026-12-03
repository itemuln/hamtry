export class ChatHub {
  constructor(ctx) { this.ctx = ctx }

  fetch(request) {
    if (new URL(request.url).pathname === '/notify' && request.method === 'POST') {
      for (const socket of this.ctx.getWebSockets()) {
        try { socket.send('changed') } catch { socket.close() }
      }
      return new Response(null, { status: 204 })
    }
    if (request.headers.get('Upgrade') !== 'websocket') return new Response('WebSocket required', { status: 426 })
    const [client, server] = Object.values(new globalThis.WebSocketPair())
    this.ctx.acceptWebSocket(server)
    return new Response(null, { status: 101, webSocket: client })
  }
}
