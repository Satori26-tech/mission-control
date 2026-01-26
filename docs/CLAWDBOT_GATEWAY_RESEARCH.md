# Clawdbot Gateway WebSocket API Research

## Overview

The Clawdbot Gateway is the central control plane for the AI assistant. It runs on `ws://127.0.0.1:18789` by default and handles all communication between clients and the agent.

## Connection Details

- **Default Port:** 18789
- **Protocol:** WebSocket with JSON text frames
- **Same port serves:** WebSocket control plane + HTTP (Control UI, hooks, A2UI)

## Authentication

If `gateway.auth.mode=token` is set, clients must include the token in `connect.params.auth.token`.

Check current auth config:
```bash
clawdbot gateway status
```

## Protocol Frames

### Frame Types:
1. **Request:** `{type:"req", id, method, params}`
2. **Response:** `{type:"res", id, ok, payload|error}`
3. **Event:** `{type:"event", event, payload, seq?, stateVersion?}`

## Connection Handshake

### Step 1: Server sends challenge
```json
{
  "type": "event",
  "event": "connect.challenge",
  "payload": { "nonce": "...", "ts": 1737264000000 }
}
```

### Step 2: Client sends connect request
```json
{
  "type": "req",
  "id": "uuid",
  "method": "connect",
  "params": {
    "minProtocol": 3,
    "maxProtocol": 3,
    "client": {
      "id": "mission-control",
      "version": "1.0.0",
      "platform": "web",
      "mode": "operator"
    },
    "role": "operator",
    "scopes": ["operator.read", "operator.write"],
    "caps": [],
    "commands": [],
    "permissions": {},
    "auth": { "token": "..." },
    "locale": "en-US",
    "userAgent": "mission-control/1.0.0"
  }
}
```

### Step 3: Server responds with hello-ok
```json
{
  "type": "res",
  "id": "uuid",
  "ok": true,
  "payload": {
    "type": "hello-ok",
    "protocol": 3,
    "policy": { "tickIntervalMs": 15000 },
    "snapshot": { "presence": {...}, "health": {...} }
  }
}
```

## Key Methods

### `health` - Full health snapshot
```json
{
  "type": "req",
  "id": "uuid",
  "method": "health",
  "params": {}
}
```

### `status` - Short summary
```json
{
  "type": "req",
  "id": "uuid",
  "method": "status",
  "params": {}
}
```

### `agent` - Run an agent turn (KEY for chat integration)
```json
{
  "type": "req",
  "id": "uuid",
  "method": "agent",
  "params": {
    "message": "Hello, how can you help me today?",
    "channel": "...",
    "to": "..."
  }
}
```

**Response flow:**
1. Initial ack: `{runId, status:"accepted"}`
2. Streamed events: `{type:"event", event:"agent", payload:{...}}`
3. Final response: `{runId, status:"ok"|"error", summary}`

### `send` - Send a message
```json
{
  "type": "req",
  "id": "uuid",
  "method": "send",
  "params": {
    "message": "Hello",
    "to": "+1234567890",
    "channel": "signal"
  }
}
```

## Events

- `agent` - Streamed tool/output events from agent run
- `presence` - Presence updates (who's connected)
- `tick` - Periodic keepalive
- `shutdown` - Gateway is exiting

## Implementation Plan for Mission Control

### Phase 1: Backend WebSocket Proxy
1. Create WebSocket client to connect to Gateway at ws://127.0.0.1:18789
2. Handle authentication (get token from config or env)
3. Implement connect handshake
4. Proxy messages between frontend and Gateway

### Phase 2: Frontend Chat UI
1. Create WebSocket connection to Mission Control backend
2. Build chat message input component
3. Display streamed agent responses
4. Show connection status

### Phase 3: Integration
1. Connect chat to agent turns
2. Allow agent to update tasks directly
3. Show real-time task updates in chat

## Code Examples

### Node.js WebSocket Client
```javascript
import WebSocket from 'ws';
import { v4 as uuid } from 'uuid';

const ws = new WebSocket('ws://127.0.0.1:18789');

ws.on('open', () => {
  // Wait for challenge
});

ws.on('message', (data) => {
  const msg = JSON.parse(data.toString());
  
  if (msg.type === 'event' && msg.event === 'connect.challenge') {
    // Send connect request
    ws.send(JSON.stringify({
      type: 'req',
      id: uuid(),
      method: 'connect',
      params: {
        minProtocol: 3,
        maxProtocol: 3,
        client: {
          id: 'mission-control',
          version: '1.0.0',
          platform: 'nodejs',
          mode: 'operator'
        },
        role: 'operator',
        scopes: ['operator.read', 'operator.write'],
        auth: { token: process.env.CLAWDBOT_GATEWAY_TOKEN }
      }
    }));
  }
  
  if (msg.type === 'res' && msg.payload?.type === 'hello-ok') {
    console.log('Connected to Gateway!');
  }
});
```

### Send Agent Message
```javascript
function sendAgentMessage(message) {
  const reqId = uuid();
  ws.send(JSON.stringify({
    type: 'req',
    id: reqId,
    method: 'agent',
    params: { message }
  }));
  return reqId;
}
```

## Environment Variables

- `CLAWDBOT_GATEWAY_PORT` - Override default port (18789)
- `CLAWDBOT_GATEWAY_TOKEN` - Auth token (if required)

## Testing Connection

```bash
# Check Gateway is running
clawdbot gateway status

# Check health
clawdbot gateway health

# Manual WebSocket test
wscat -c ws://127.0.0.1:18789
```

## Security Considerations

1. Gateway binds to 127.0.0.1 by default (localhost only)
2. Use SSH tunnel or Tailscale for remote access
3. Auth tokens should be kept secret
4. Non-connect first frames are rejected

## References

- [Gateway Protocol](/gateway/protocol)
- [Gateway Index](/gateway/index.md)
- [Authentication](/gateway/authentication)
