import { useEffect, useRef, useState } from 'react'
import { useSession } from 'next-auth/react'

interface Message {
  id: string
  content: string
  senderId: string
  receiverId: string
  createdAt: string
  sender: {
    id: string
    name: string
    email: string
  }
  receiver: {
    id: string
    name: string
    email: string
  }
}

interface WebSocketMessage {
  type: 'message' | 'typing' | 'stop_typing' | 'error'
  message?: Message
  senderId?: string
  message?: string
}

export const useWebSocket = () => {
  const { data: session } = useSession()
  const [messages, setMessages] = useState<Message[]>([])
  const [isConnected, setIsConnected] = useState(false)
  const [typingUsers, setTypingUsers] = useState<Set<string>>(new Set())
  const wsRef = useRef<WebSocket | null>(null)

  useEffect(() => {
    if (!session?.user?.id) return

    const connectWebSocket = () => {
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
      const wsUrl = `${protocol}//${window.location.host}/ws`
      
      wsRef.current = new WebSocket(wsUrl)

      wsRef.current.onopen = () => {
        console.log('WebSocket connected')
        setIsConnected(true)
        
        // Authenticate the connection
        if (wsRef.current) {
          wsRef.current.send(JSON.stringify({
            type: 'authenticate',
            senderId: session.user.id,
          }))
        }
      }

      wsRef.current.onmessage = (event) => {
        try {
          const data: WebSocketMessage = JSON.parse(event.data)
          
          switch (data.type) {
            case 'message':
              if (data.message) {
                setMessages(prev => [...prev, data.message!])
              }
              break
            case 'typing':
              if (data.senderId) {
                setTypingUsers(prev => new Set([...prev, data.senderId!]))
              }
              break
            case 'stop_typing':
              if (data.senderId) {
                setTypingUsers(prev => {
                  const newSet = new Set(prev)
                  newSet.delete(data.senderId!)
                  return newSet
                })
              }
              break
            case 'error':
              console.error('WebSocket error:', data.message)
              break
          }
        } catch (error) {
          console.error('Error parsing WebSocket message:', error)
        }
      }

      wsRef.current.onclose = () => {
        console.log('WebSocket disconnected')
        setIsConnected(false)
        
        // Reconnect after 3 seconds
        setTimeout(connectWebSocket, 3000)
      }

      wsRef.current.onerror = (error) => {
        console.error('WebSocket error:', error)
      }
    }

    connectWebSocket()

    return () => {
      if (wsRef.current) {
        wsRef.current.close()
      }
    }
  }, [session?.user?.id])

  const sendMessage = (content: string, receiverId: string) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({
        type: 'message',
        content,
        senderId: session?.user?.id,
        receiverId,
      }))
    }
  }

  const sendTyping = (receiverId: string) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({
        type: 'typing',
        senderId: session?.user?.id,
        receiverId,
      }))
    }
  }

  const sendStopTyping = (receiverId: string) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({
        type: 'stop_typing',
        senderId: session?.user?.id,
        receiverId,
      }))
    }
  }

  return {
    messages,
    isConnected,
    typingUsers,
    sendMessage,
    sendTyping,
    sendStopTyping,
  }
}
