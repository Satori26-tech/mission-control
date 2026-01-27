import WebSocket, { WebSocketServer } from 'ws'
import { IncomingMessage } from 'http'
import { v4 as uuid } from 'uuid'
import { verifyToken, JwtPayload } from '../utils/jwt.js'
import { parse as parseUrl } from 'url'

// Gateway configuration
const GATEWAY_URL = process.env.CLAWDBOT_GATEWAY_URL || 'ws://127.0.0.1:18789'
const GATEWAY_TOKEN = process.env.CLAWDBOT_GATEWAY_TOKEN

interface Client {
  id: string
  ws: WebSocket
  gateway?: WebSocket
  user: JwtPayload
  connected: boolean
  pingInterval?: NodeJS.Timeout
  isAlive: boolean
}

const clients = new Map<string, Client>()

// Ping interval for keepalive (25 seconds - under mobile Safari's ~30s timeout)
const PING_INTERVAL_MS = 25000

/**
 * Authenticate WebSocket connection from query param or headers
 */
function authenticate(req: IncomingMessage): JwtPayload | null {
  // Try query param
  const { query } = parseUrl(req.url || '', true)
  if (query.token) {
    return verifyToken(query.token as string)
  }
  
  // Try Authorization header
  const auth = req.headers.authorization
  if (auth?.startsWith('Bearer ')) {
    return verifyToken(auth.substring(7))
  }
  
  return null
}

/**
 * Connect client to the Clawdbot Gateway
 */
async function connectToGateway(client: Client) {
  // Close existing connection
  if (client.gateway) {
    client.gateway.close()
    client.gateway = undefined
  }

  console.log(`[WS] Connecting ${client.id} to gateway`)

  try {
    const gateway = new WebSocket(GATEWAY_URL)
    client.gateway = gateway

    gateway.on('open', () => {
      console.log(`[WS] Gateway opened for ${client.id}`)
    })

    gateway.on('message', (data: Buffer) => {
      try {
        const msg = JSON.parse(data.toString())

        // Handle gateway handshake
        if (msg.type === 'event' && msg.event === 'connect.challenge') {
          gateway.send(JSON.stringify({
            type: 'req',
            id: uuid(),
            method: 'connect',
            params: {
              minProtocol: 3,
              maxProtocol: 3,
              client: {
                // Use 'clawdbot-control-ui' to leverage allowInsecureAuth config
                // This allows token-only auth without device identity
                id: 'clawdbot-control-ui',
                version: '1.0.0',
                platform: 'linux',
                mode: 'ui',
              },
              role: 'operator',
              scopes: ['operator.read', 'operator.write'],
              auth: GATEWAY_TOKEN ? { token: GATEWAY_TOKEN } : undefined,
              userAgent: `mission-control (user:${client.user.email})`,
            },
          }))
          return
        }

        // Handle successful connection
        if (msg.type === 'res' && msg.ok && msg.payload?.type === 'hello-ok') {
          client.connected = true
          client.ws.send(JSON.stringify({ type: 'connected' }))
          return
        }

        // Handle connection error
        if (msg.type === 'res' && !msg.ok) {
          client.ws.send(JSON.stringify({
            type: 'error',
            error: msg.error?.message || 'Gateway error',
          }))
          return
        }

        // Forward all other messages to client
        client.ws.send(JSON.stringify({ type: 'gateway', payload: msg }))
      } catch (e) {
        console.error(`[WS] Parse error for ${client.id}:`, e)
      }
    })

    gateway.on('close', () => {
      console.log(`[WS] Gateway closed for ${client.id}`)
      client.connected = false
      client.gateway = undefined
      
      if (client.ws.readyState === WebSocket.OPEN) {
        client.ws.send(JSON.stringify({ 
          type: 'disconnected', 
          reason: 'Gateway connection closed' 
        }))
      }
    })

    gateway.on('error', (error) => {
      console.error(`[WS] Gateway error for ${client.id}:`, error.message)
      client.ws.send(JSON.stringify({ type: 'error', error: error.message }))
    })

  } catch (error: any) {
    console.error(`[WS] Failed to connect ${client.id} to gateway:`, error)
    client.ws.send(JSON.stringify({ 
      type: 'error', 
      error: error.message || 'Connection failed' 
    }))
  }
}

/**
 * Start ping/pong keepalive for a client connection
 * Critical for mobile Safari which aggressively closes idle connections
 */
function startPingInterval(client: Client): void {
  if (client.pingInterval) {
    clearInterval(client.pingInterval)
  }

  client.isAlive = true

  client.ws.on('pong', () => {
    client.isAlive = true
  })

  client.pingInterval = setInterval(() => {
    if (!client.isAlive) {
      console.log(`[WS] Client ${client.id} failed ping check, terminating`)
      client.ws.terminate()
      return
    }

    client.isAlive = false
    try {
      client.ws.ping()
    } catch (e) {
      console.error(`[WS] Failed to ping ${client.id}:`, e)
    }
  }, PING_INTERVAL_MS)
}

function stopPingInterval(client: Client): void {
  if (client.pingInterval) {
    clearInterval(client.pingInterval)
    client.pingInterval = undefined
  }
}

/**
 * Handle messages from browser client
 */
function handleClientMessage(client: Client, data: Buffer) {
  // Mark as alive on any message
  client.isAlive = true
  try {
    const msg = JSON.parse(data.toString())

    switch (msg.type) {
      case 'ping':
        // Application-level ping from client (for browsers that don't expose WS ping)
        client.ws.send(JSON.stringify({ type: 'pong', timestamp: Date.now() }))
        break

      case 'connect':
        connectToGateway(client)
        break

      case 'disconnect':
        if (client.gateway) {
          client.gateway.close()
          client.gateway = undefined
          client.connected = false
        }
        break

      case 'send':
        if (client.gateway?.readyState === WebSocket.OPEN) {
          client.gateway.send(JSON.stringify(msg.payload))
        } else {
          client.ws.send(JSON.stringify({ 
            type: 'error', 
            error: 'Not connected to gateway' 
          }))
        }
        break

      default:
        // Forward unknown messages to gateway
        if (client.gateway?.readyState === WebSocket.OPEN) {
          client.gateway.send(JSON.stringify(msg.payload || msg))
        }
    }
  } catch (e) {
    console.error(`[WS] Invalid message from ${client.id}:`, e)
    client.ws.send(JSON.stringify({ type: 'error', error: 'Invalid message' }))
  }
}

/**
 * Create the WebSocket server for chat
 */
export function createChatWebSocketServer(): WebSocketServer {
  const wss = new WebSocketServer({ noServer: true })

  wss.on('connection', (ws: WebSocket, req: IncomingMessage, user: JwtPayload) => {
    const client: Client = {
      id: uuid(),
      ws,
      user,
      connected: false,
      isAlive: true,
    }
    clients.set(client.id, client)

    // Log client info for debugging mobile Safari issues
    const userAgent = req.headers['user-agent'] || 'unknown'
    const isMobileSafari = /iPhone|iPad|iPod/.test(userAgent) && /Safari/.test(userAgent)
    console.log(`[WS] Client ${client.id} connected (${user.email}, mobileSafari: ${isMobileSafari})`)

    // Start ping/pong keepalive (critical for mobile Safari)
    startPingInterval(client)

    // Handle client ping frames
    ws.on('ping', () => {
      try { ws.pong() } catch (e) { /* ignore */ }
    })

    ws.on('message', (data: Buffer) => handleClientMessage(client, data))

    ws.on('close', (code, reason) => {
      // Log close code meaning for debugging
      const meanings: Record<number, string> = {
        1000: 'Normal', 1001: 'Going away', 1005: 'No status (abnormal)',
        1006: 'Abnormal (no close frame)', 1011: 'Server error',
      }
      const meaning = meanings[code] || ''
      console.log(`[WS] Client ${client.id} closed: ${code} ${meaning} ${reason?.toString() || ''}`)
      
      stopPingInterval(client)
      if (client.gateway) {
        client.gateway.close()
      }
      clients.delete(client.id)
    })

    ws.on('error', (error) => {
      console.error(`[WS] Client ${client.id} error:`, error)
    })

    // Send welcome with small delay for Safari timing issues
    setImmediate(() => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({
          type: 'welcome',
          clientId: client.id,
          user: { email: user.email, role: user.role },
        }))
      }
    })
  })

  return wss
}

/**
 * Handle WebSocket upgrade with authentication
 */
export function handleChatUpgrade(
  wss: WebSocketServer,
  request: IncomingMessage,
  socket: any,
  head: Buffer
): boolean {
  const user = authenticate(request)
  
  if (!user) {
    console.log('[WS] Rejecting unauthenticated connection')
    socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n')
    socket.destroy()
    return false
  }
  
  wss.handleUpgrade(request, socket, head, (ws) => {
    wss.emit('connection', ws, request, user)
  })
  
  return true
}

// Cleanup on shutdown
process.on('SIGINT', () => {
  for (const client of clients.values()) {
    stopPingInterval(client)
    client.gateway?.close()
    client.ws.close()
  }
  clients.clear()
})
