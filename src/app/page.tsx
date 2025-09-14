'use client'

import { useSession } from 'next-auth/react'
import { useEffect, useState } from 'react'
import ChatInterface from '../components/ChatInterface'
import SignInForm from '../components/SignInForm'

interface User {
  id: string
  name: string
  email: string
  image?: string
}

export default function Home() {
  const { data: session, status } = useSession()
  const [users, setUsers] = useState<User[]>([])
  const [selectedUser, setSelectedUser] = useState<User | null>(null)

  useEffect(() => {
    if (session) {
      fetchUsers()
    }
  }, [session])

  const fetchUsers = async () => {
    try {
      const response = await fetch('/api/users')
      if (response.ok) {
        const data = await response.json()
        setUsers(data.users)
        if (data.users.length > 0) {
          setSelectedUser(data.users[0])
        }
      }
    } catch (error) {
      console.error('Error fetching users:', error)
    }
  }

  if (status === 'loading') {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-lg">Loading...</div>
      </div>
    )
  }

  if (!session) {
    return <SignInForm />
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-6xl mx-auto p-4">
        <div className="bg-white rounded-lg shadow-lg overflow-hidden">
          <div className="p-4 border-b">
            <h1 className="text-2xl font-bold text-gray-800">
              Real-time Chat
            </h1>
            <p className="text-gray-600">
              Welcome, {session.user?.name || session.user?.email}!
            </p>
          </div>
          
          <div className="flex h-[600px]">
            {/* User List */}
            <div className="w-1/3 border-r bg-gray-50">
              <div className="p-4 border-b">
                <h2 className="font-semibold text-gray-800">Users</h2>
              </div>
              <div className="overflow-y-auto">
                {users.map((user) => (
                  <div
                    key={user.id}
                    onClick={() => setSelectedUser(user)}
                    className={`p-4 cursor-pointer hover:bg-gray-100 border-b ${
                      selectedUser?.id === user.id ? 'bg-blue-50 border-blue-200' : ''
                    }`}
                  >
                    <div className="flex items-center space-x-3">
                      <div className="w-10 h-10 bg-blue-500 rounded-full flex items-center justify-center text-white font-semibold">
                        {user.name?.charAt(0) || user.email.charAt(0)}
                      </div>
                      <div>
                        <p className="font-medium text-gray-800">{user.name}</p>
                        <p className="text-sm text-gray-500">{user.email}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Chat Interface */}
            <div className="flex-1">
              {selectedUser ? (
                <ChatInterface selectedUser={selectedUser} />
              ) : (
                <div className="flex items-center justify-center h-full text-gray-500">
                  Select a user to start chatting
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}