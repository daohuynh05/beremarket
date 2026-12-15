/* eslint-disable no-console */
import { Server } from 'socket.io'
import { corsOptions } from '~/config/cors'
import { ENV } from '~/config/environment'
import jwt from 'jsonwebtoken'

let io

const parseCookieToken = (cookieHeader = '') => {
  const match = cookieHeader.match(/(?:^|;\s*)accessToken=([^;]+)/)
  return match ? decodeURIComponent(match[1]) : null
}

export const initializeSocket = (server) => {
  io = new Server(server, { cors: corsOptions })

  // Middleware xác thực JWT cho Socket.IO (dùng đúng ACCESS_TOKEN_SECRET_SIGNATURE)
  io.use((socket, next) => {
    const token =
      socket.handshake.auth?.token ||
      parseCookieToken(socket.handshake.headers?.cookie || '')

    if (!token) {
      return next(new Error('Authentication error: Token not provided.'))
    }

    jwt.verify(token, ENV.ACCESS_TOKEN_SECRET_SIGNATURE, (err, decoded) => {
      if (err || !decoded?._id) {
        return next(new Error('Authentication error: Invalid token.'))
      }
      socket.user = decoded
      next()
    })
  })

  io.on('connection', (socket) => {
    const userId = socket.user._id.toString()

    // Bảo mật: CHỈ cho phép user tham gia đúng room của chính mình (không cho joinRoom bất kỳ)
    socket.join(userId)

    // Chuyển tiếp sự kiện đang nhập (typing) tới đúng người nhận
    socket.on('typing', ({ receiverId }) => {
      if (receiverId && receiverId !== userId) {
        io.to(String(receiverId)).emit('userTyping', { senderId: userId })
      }
    })

    socket.on('stopTyping', ({ receiverId }) => {
      if (receiverId && receiverId !== userId) {
        io.to(String(receiverId)).emit('userStopTyping', { senderId: userId })
      }
    })

    socket.on('disconnect', () => {
      // Socket leaves all rooms automatically on disconnect
    })
  })
}

export const getIO = () => {
  if (!io) {
    throw new Error('Socket.io not initialized!')
  }
  return io
}
