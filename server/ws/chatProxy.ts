import WebSocket, { WebSocketServer } from 'ws'
import { IncomingMessage } from 'http'
import { v4 as uuid } from 'uuid'
import { verifyToken, JwtPayload } from '../utils/jwt.js'
import { parse as parseUrl } from 'url'

interface GatewayConfig {
  url: string
  token?: string
}

interface ClientConnection {
  ws: WebSocket
  gatewayWs?: WebSocket
  connected: boolean
  user: JwtPayload
}

const clients = new Map<string, ClientConnection>()

// Default gateway config - can be overridden per connection
const defaultGatewayConfig: GatewayConfig = {
  url: process.env.CLAWDBOT_GATEWAY_URL || 'ws://127.0.0.1:18789',
  token: process.env.CLAWDBOT_GATEWAY_TOKEN,
}

/**
 * Extract and verify JWT from WebSocket connection request
 * Supports: ?token=xxx query param or Authorization header
 */
function authenticateConnection(req: IncomingMessage): JwtPayload | null {
  // Try query param first
  const { query } = parseUrl(req.url || '', true)
  const tokenFromQuery = query.token as string | undefined
  
  if (tokenFromQuery) {
    return verifyToken(tokenFromQuery)
  }
  
  // Try Authorization header
  const authHeader = req.headers.authorization
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.substring(7)
    return verifyToken(token)
  }
  
  // Try Sec-WebSocket-Protocol header (browser-friendly auth)
  const protocols = req.headers['sec-websocket-protocol']
  if (protocols) {
    const protocolList = protocols.split(',').map(p => p.trim())
    const authProtocol = protocolList.find(p => p.startsWith('auth.'))
    if (authProtocol) {
      const token = authProtocol.substring(5)
      return verifyToken(token)
    }
  }
  
  return null
}

export function createChatWebSocketServer(): WebSocketServer {
  const wss = new WebSocketServer({ noServer: true })

  wss.on('connection', (ws: WebSocket, req: IncomingMessage, user: JwtPayload) => {
    const clientId = uuid()
    const client: ClientConnection = { ws, connected: false, user }
    clients.set(clientId, client)

    console.log(`[WS] Client ${clientId} connected (user: ${user.email})`)

    ws.on('message', async (data: Buffer) => {
      try {
        const message = JSON.parse(data.toString())
        await handleClientMessage(clientId, message)
      } catch (e) {
        console.error(`[WS] Failed to parse message from ${clientId}:`, e)
        ws.send(JSON.stringify({ type: 'error', error: 'Invalid JSON' }))
      }
    })

    ws.on('close', () => {
      console.log(`[WS] Client ${clientId} disconnected`)
      const client = clients.get(clientId)
      if (client?.gatewayWs) {
        client.gatewayWs.close()
      }
      clients.delete(clientId)
    })

    ws.on('error', (error) => {
      console.error(`[WS] Client ${clientId} error:`, error)
    })

    // Send welcome message
    ws.send(JSON.stringify({
      type: 'welcome',
      clientId,
      user: { email: user.email, role: user.role },
      gatewayUrl: defaultGatewayConfig.url,
      hasToken: !!defaultGatewayConfig.token,
    }))
  })

  return wss
}

/**
 * Handle WebSocket upgrade with authentication
 * Call this from server.on('upgrade') handler
 */
export function handleChatUpgrade(
  wss: WebSocketServer,
  request: IncomingMessage,
  socket: any,
  head: Buffer
): boolean {
  const user = authenticateConnection(request)
  
  if (!user) {
    console.log('[WS] Rejecting unauthenticated WebSocket connection')
    socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n')
    socket.destroy()
    return false
  }
  
  wss.handleUpgrade(request, socket, head, (ws) => {
    wss.emit('connection', ws, request, user)
  })
  
  return true
}

async function handleClientMessage(clientId: string, message: any) {
  const client = clients.get(clientId)
  if (!client) return

  switch (message.type) {
    case 'connect':
      await connectToGateway(clientId, message.config)
      break

    case 'disconnect':
      disconnectFromGateway(clientId)
      break

    case 'send':
      sendToGateway(clientId, message.payload)
      break

    default:
      // Forward other messages directly to gateway
      if (client.gatewayWs && client.gatewayWs.readyState === WebSocket.OPEN) {
        client.gatewayWs.send(JSON.stringify(message.payload || message))
      }
  }
}

async function connectToGateway(clientId: string, config?: Partial<GatewayConfig>) {
  const client = clients.get(clientId)
  if (!client) return

  // Close existing gateway connection if any
  if (client.gatewayWs) {
    client.gatewayWs.close()
  }

  const gatewayConfig = { ...defaultGatewayConfig, ...config }

  console.log(`[WS] Connecting client ${clientId} (${client.user.email}) to gateway at ${gatewayConfig.url}`)

  try {
    const gatewayWs = new WebSocket(gatewayConfig.url)

    gatewayWs.on('open', () => {
      console.log(`[WS] Gateway connection opened for client ${clientId}`)
    })

    gatewayWs.on('message', (data: Buffer) => {
      try {
        const message = JSON.parse(data.toString())
        
        // Handle connect challenge - send connect request
        // Using clawdbot-control-ui allows skipping device identity when allowInsecureAuth is enabled
        if (message.type === 'event' && message.event === 'connect.challenge') {
          const connectReq = {
            type: 'req',
            id: uuid(),
            method: 'connect',
            params: {
              minProtocol: 3,
              maxProtocol: 3,
              client: {
                id: 'clawdbot-control-ui',
                version: '1.0.0',
                platform: 'linux',
                mode: 'ui',
              },
              role: 'operator',
              scopes: ['operator.read', 'operator.write'],
              auth: gatewayConfig.token ? { token: gatewayConfig.token } : undefined,
              locale: 'en-US',
              userAgent: `mission-control/1.0.0 (user:${client.user.email})`,
            },
          }
          console.log(`[WS] Sending connect request for ${clientId}`)
          gatewayWs.send(JSON.stringify(connectReq))
        }

        // Handle hello-ok - connection successful
        if (message.type === 'res' && message.ok && message.payload?.type === 'hello-ok') {
          client.connected = true
          client.ws.send(JSON.stringify({
            type: 'connected',
            protocol: message.payload.protocol,
          }))
        }

        // Handle connection error
        if (message.type === 'res' && !message.ok) {
          client.ws.send(JSON.stringify({
            type: 'error',
            error: message.error?.message || 'Gateway connection failed',
          }))
        }

        // Forward all gateway messages to client
        client.ws.send(JSON.stringify({
          type: 'gateway',
          payload: message,
        }))
      } catch (e) {
        console.error(`[WS] Failed to parse gateway message for ${clientId}:`, e)
      }
    })

    gatewayWs.on('close', () => {
      console.log(`[WS] Gateway connection closed for client ${clientId}`)
      client.connected = false
      client.ws.send(JSON.stringify({
        type: 'disconnected',
        reason: 'Gateway connection closed',
      }))
    })

    gatewayWs.on('error', (error) => {
      console.error(`[WS] Gateway error for client ${clientId}:`, error)
      client.ws.send(JSON.stringify({
        type: 'error',
        error: error.message,
      }))
    })

    client.gatewayWs = gatewayWs
  } catch (error: any) {
    console.error(`[WS] Failed to connect to gateway for ${clientId}:`, error)
    client.ws.send(JSON.stringify({
      type: 'error',
      error: error.message || 'Failed to connect to gateway',
    }))
  }
}

function disconnectFromGateway(clientId: string) {
  const client = clients.get(clientId)
  if (!client || !client.gatewayWs) return

  client.gatewayWs.close()
  client.gatewayWs = undefined
  client.connected = false
}

function sendToGateway(clientId: string, payload: any) {
  const client = clients.get(clientId)
  if (!client || !client.gatewayWs) {
    client?.ws.send(JSON.stringify({
      type: 'error',
      error: 'Not connected to gateway',
    }))
    return
  }

  if (client.gatewayWs.readyState !== WebSocket.OPEN) {
    client.ws.send(JSON.stringify({
      type: 'error',
      error: 'Gateway connection not ready',
    }))
    return
  }

  client.gatewayWs.send(JSON.stringify(payload))
}

// Cleanup on shutdown
process.on('SIGINT', () => {
  for (const [clientId, client] of clients) {
    if (client.gatewayWs) {
      client.gatewayWs.close()
    }
    client.ws.close()
  }
  clients.clear()
})
