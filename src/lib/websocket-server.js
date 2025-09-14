const { WebSocketServer } = require('ws')
const { PrismaClient } = require('@prisma/client')

const prisma = new PrismaClient()

class WebSocketManager {
  constructor(server) {
    this.wss = new WebSocketServer({ 
      server,
      path: '/ws'
    })
    this.clients = new Map()
    this.setupWebSocketServer()
  }

  setupWebSocketServer() {
    this.wss.on('connection', (ws, req) => {
      console.log('New WebSocket connection')

      // Set up ping/pong for connection health
      ws.isAlive = true
      ws.on('pong', () => {
        ws.isAlive = true
      })

      ws.on('message', async (data) => {
        try {
          const messageData = JSON.parse(data.toString())
          await this.handleMessage(ws, messageData)
        } catch (error) {
          console.error('Error parsing message:', error)
          ws.send(JSON.stringify({ 
            type: 'error', 
            message: 'Invalid message format' 
          }))
        }
      })

      ws.on('close', () => {
        if (ws.userId) {
          this.clients.delete(ws.userId)
          console.log(`User ${ws.userId} disconnected`)
        }
      })

      ws.on('error', (error) => {
        console.error('WebSocket error:', error)
      })
    })

    // Ping clients every 30 seconds to check if they're alive
    setInterval(() => {
      this.wss.clients.forEach((ws) => {
        if (!ws.isAlive) {
          ws.terminate()
          return
        }
        ws.isAlive = false
        ws.ping()
      })
    }, 30000)
  }

  async handleMessage(ws, data) {
    switch (data.type) {
      case 'authenticate':
        ws.userId = data.senderId
        this.clients.set(data.senderId, ws)
        console.log(`User ${data.senderId} authenticated`)
        break

      case 'message':
        await this.handleChatMessage(data)
        break

      case 'typing':
        this.handleTyping(data, true)
        break

      case 'stop_typing':
        this.handleTyping(data, false)
        break
    }
  }

  async handleChatMessage(data) {
    try {
      // Save message to database
      const message = await prisma.message.create({
        data: {
          content: data.content || '',
          senderId: data.senderId,
          receiverId: data.receiverId,
        },
        include: {
          sender: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
          receiver: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
        },
      })

      // Send message to both sender and receiver
      const messagePayload = {
        type: 'message',
        message: {
          id: message.id,
          content: message.content,
          senderId: message.senderId,
          receiverId: message.receiverId,
          createdAt: message.createdAt,
          sender: message.sender,
          receiver: message.receiver,
        },
      }

      // Send to sender
      const senderWs = this.clients.get(data.senderId)
      if (senderWs) {
        senderWs.send(JSON.stringify(messagePayload))
      }

      // Send to receiver
      const receiverWs = this.clients.get(data.receiverId)
      if (receiverWs) {
        receiverWs.send(JSON.stringify(messagePayload))
      }
    } catch (error) {
      console.error('Error saving message:', error)
      
      // Send error to sender
      const senderWs = this.clients.get(data.senderId)
      if (senderWs) {
        senderWs.send(JSON.stringify({
          type: 'error',
          message: 'Failed to send message',
        }))
      }
    }
  }

  handleTyping(data, isTyping) {
    const receiverWs = this.clients.get(data.receiverId)
    if (receiverWs) {
      receiverWs.send(JSON.stringify({
        type: isTyping ? 'typing' : 'stop_typing',
        senderId: data.senderId,
      }))
    }
  }

  sendToUser(userId, data) {
    const ws = this.clients.get(userId)
    if (ws && ws.readyState === 1) { // WebSocket.OPEN
      ws.send(JSON.stringify(data))
    }
  }

  broadcast(data) {
    this.wss.clients.forEach((ws) => {
      if (ws.readyState === 1) { // WebSocket.OPEN
        ws.send(JSON.stringify(data))
      }
    })
  }
}

module.exports = WebSocketManager
