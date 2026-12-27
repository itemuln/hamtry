const chatIdPattern = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i
const inboundKinds = ['typing', 'read', 'presence']

export class ChatHub {
  constructor(ctx, env) { this.ctx = ctx; this.db = env.DB; this.hubs = env.CHAT_HUB }

  async active({ id, account }) {
    try {
      return await this.db.prepare(`
        SELECT 1 FROM session s JOIN user u ON u.id=s.userId
        WHERE s.id=? AND s.userId=? AND julianday(s.expiresAt)>julianday('now')
        AND u.suspended_at IS NULL
      `).bind(id, account).first()
    } catch { return null }
  }

  async visitSockets(signal) {
    const active = new Map()
    const sockets = this.ctx.getWebSockets()
    const results = await Promise.all(sockets.map(async socket => {
      const session = socket.deserializeAttachment()
      if (session && !active.has(session.id)) active.set(session.id, this.active(session))
      try {
        if (session && await active.get(session.id)) {
          if (signal) socket.send(signal)
          return true
        }
        socket.close(1008, 'Session expired')
      } catch { /* Socket closed while the session was being checked. */ }
      return false
    }))
    return results.includes(true)
  }

  async fetch(request) {
    const path = new URL(request.url).pathname
    if (request.method === 'POST') {
      if (path === '/notify') {
        await this.visitSockets('changed')
        return new Response(null, { status: 204 })
      }
      if (path === '/presence') return Response.json({ online: await this.visitSockets() })
      if (path === '/typing') {
        const chatId = request.headers.get('X-Chat-Id')
        if (!chatIdPattern.test(chatId || '')) return new Response(null, { status: 400 })
        await this.visitSockets(JSON.stringify({ kind: 'typing', chatId }))
        return new Response(null, { status: 204 })
      }
    }
    const id = request.headers.get('X-Session-Id'), account = request.headers.get('X-Account-Id')
    if (path !== '/connect' || request.headers.get('Upgrade')?.toLowerCase() !== 'websocket' || !id || !account)
      return new Response('WebSocket required', { status: 426 })
    if (this.ctx.getWebSockets().length >= 12) return new Response('Too many connections', { status: 429 })
    const [client, server] = Object.values(new globalThis.WebSocketPair())
    this.ctx.acceptWebSocket(server)
    server.serializeAttachment({ id, account, window: 0, count: 0, lastTyping: 0 })
    return new Response(null, { status: 101, webSocket: client })
  }

  async webSocketMessage(socket, message) {
    if (typeof message !== 'string' || message.length > 300) { socket.close(1008, 'Invalid message'); return }
    let event
    try { event = JSON.parse(message) } catch { socket.close(1008, 'Invalid message'); return }
    if (!inboundKinds.includes(event?.kind) || !chatIdPattern.test(event.chatId || '')) {
      socket.close(1008, 'Invalid message')
      return
    }
    const session = socket.deserializeAttachment()
    if (!session) { socket.close(1008, 'Session expired'); return }
    const now = Date.now(), window = Math.floor(now / 60000)
    if (session.window !== window) { session.window = window; session.count = 0 }
    if (++session.count > 45) { socket.close(1008, 'Rate limit'); return }
    if (event.kind === 'typing' && now - session.lastTyping < 2000) return
    if (event.kind === 'typing') session.lastTyping = now
    socket.serializeAttachment(session)
    if (!await this.active(session)) { socket.close(1008, 'Session expired'); return }
    const chat = await this.db.prepare(`SELECT id,owner_id,seeker_id FROM chats WHERE id=? AND (owner_id=? OR seeker_id=?)
      AND NOT EXISTS (SELECT 1 FROM blocked_chats WHERE id=chats.id)`)
      .bind(event.chatId, session.account, session.account).first()
    if (!chat || !this.hubs) return
    const peer = this.hubs.getByName(chat.owner_id === session.account ? chat.seeker_id : chat.owner_id)
    if (event.kind === 'typing') {
      await peer.fetch('https://chat-hub/typing', { method: 'POST', headers: { 'X-Chat-Id': chat.id } })
    } else if (event.kind === 'presence') {
      const response = await peer.fetch('https://chat-hub/presence', { method: 'POST' })
      if (!response.ok) return
      const { online } = await response.json()
      socket.send(JSON.stringify({ kind: 'presence', chatId: chat.id, online }))
    } else if (chatIdPattern.test(event.messageId || '')) {
      const result = await this.db.prepare(`
        INSERT INTO chat_read_receipts(chat_id,user_id,message_at)
        SELECT chat_id,?,created_at FROM chat_messages WHERE chat_id=? AND id=? AND sender_id<>?
        ON CONFLICT(chat_id,user_id) DO UPDATE SET message_at=excluded.message_at
        WHERE excluded.message_at>chat_read_receipts.message_at
      `).bind(session.account, chat.id, event.messageId, session.account).run()
      if (result.meta.changes) await peer.fetch('https://chat-hub/notify', { method: 'POST' })
    }
  }
}
