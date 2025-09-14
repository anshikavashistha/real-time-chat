import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'

const prisma = new PrismaClient()

async function main() {
  // Create demo users
  const hashedPassword = await bcrypt.hash('password123', 12)

  const user1 = await prisma.user.upsert({
    where: { email: 'alice@example.com' },
    update: {},
    create: {
      email: 'alice@example.com',
      name: 'Alice Johnson',
      password: hashedPassword,
    },
  })

  const user2 = await prisma.user.upsert({
    where: { email: 'bob@example.com' },
    update: {},
    create: {
      email: 'bob@example.com',
      name: 'Bob Smith',
      password: hashedPassword,
    },
  })

  console.log('Demo users created:', { user1, user2 })

  // Create some sample messages
  const messages = [
    {
      content: 'Hello Bob! How are you doing?',
      senderId: user1.id,
      receiverId: user2.id,
    },
    {
      content: 'Hi Alice! I\'m doing great, thanks for asking. How about you?',
      senderId: user2.id,
      receiverId: user1.id,
    },
    {
      content: 'I\'m doing well too! Ready to test this real-time chat?',
      senderId: user1.id,
      receiverId: user2.id,
    },
  ]

  for (const message of messages) {
    await prisma.message.create({
      data: message,
    })
  }

  console.log('Sample messages created')
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
