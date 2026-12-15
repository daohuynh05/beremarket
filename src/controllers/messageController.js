import { StatusCodes } from 'http-status-codes'
import { ObjectId } from 'mongodb'
import { conversationModel } from '~/models/conversationModel'
import { messageModel } from '~/models/messageModel'
import { userModel } from '~/models/userModel'
import ApiError from '~/utils/ApiError'
import { getIO } from '~/sockets/messageSocket'

const sendMessage = async (req, res, next) => {
  try {
    const senderId = req.jwtDecoded._id.toString()
    const { receiverId, message, listingId } = req.body

    if (!receiverId || !ObjectId.isValid(receiverId)) {
      throw new ApiError(StatusCodes.BAD_REQUEST, 'ReceiverId không hợp lệ.')
    }
    if (receiverId.toString() === senderId) {
      throw new ApiError(StatusCodes.BAD_REQUEST, 'Bạn không thể tự nhắn tin cho chính mình.')
    }

    const receiver = await userModel.findOneById(receiverId)
    if (!receiver) {
      throw new ApiError(StatusCodes.NOT_FOUND, 'Không tìm thấy người nhận.')
    }

    let conversation = await conversationModel.findByParticipants([
      senderId,
      receiverId
    ])

    if (!conversation) {
      const newConversationResult = await conversationModel.createNew({
        participants: [senderId, receiverId],
        listingId: listingId || null
      })
      conversation = {
        _id: newConversationResult.insertedId,
        participants: [senderId, receiverId]
      }
    } else {
      await conversationModel.touchConversation(conversation._id, listingId || null)
    }

    const createResult = await messageModel.createNew({
      conversationId: conversation._id.toString(),
      senderId,
      receiverId: receiverId.toString(),
      message: message.trim()
    })

    const newMessage = await messageModel.findOneById(createResult.insertedId)

    // Emit realtime tới cả người nhận và các tab khác của người gửi
    try {
      const io = getIO()
      io.to(receiverId.toString()).emit('newMessage', newMessage)
      io.to(senderId).emit('newMessage', newMessage)
    } catch {
      // Ignore if Socket.IO is not initialized in unit tests
    }

    res.status(StatusCodes.CREATED).json(newMessage)
  } catch (error) {
    next(error)
  }
}

const getMessages = async (req, res, next) => {
  try {
    const userId = req.jwtDecoded._id.toString()
    const { otherUserId } = req.params

    if (!ObjectId.isValid(otherUserId)) {
      throw new ApiError(StatusCodes.BAD_REQUEST, 'ID người dùng không hợp lệ.')
    }

    const conversation = await conversationModel.findByParticipants([
      userId,
      otherUserId
    ])

    if (!conversation) {
      return res.status(StatusCodes.OK).json([])
    }

    // Đánh dấu đã đọc các tin nhắn gửi đến mình trong hội thoại này
    await messageModel.markAsRead(conversation._id, userId)
    const messages = await messageModel.findByConversationId(conversation._id)
    res.status(StatusCodes.OK).json(messages)
  } catch (error) {
    next(error)
  }
}

const markConversationRead = async (req, res, next) => {
  try {
    const userId = req.jwtDecoded._id.toString()
    const { otherUserId } = req.params

    if (!ObjectId.isValid(otherUserId)) {
      throw new ApiError(StatusCodes.BAD_REQUEST, 'ID người dùng không hợp lệ.')
    }

    const conversation = await conversationModel.findByParticipants([
      userId,
      otherUserId
    ])

    if (conversation) {
      await messageModel.markAsRead(conversation._id, userId)
      try {
        getIO().to(otherUserId.toString()).emit('messagesRead', {
          conversationId: conversation._id.toString(),
          readerId: userId
        })
      } catch {
        // Ignore if Socket.IO is not initialized
      }
    }

    res.status(StatusCodes.OK).json({ message: 'Đã đánh dấu đã đọc.' })
  } catch (error) {
    next(error)
  }
}

const getConversations = async (req, res, next) => {
  try {
    const userId = req.jwtDecoded._id.toString()
    const conversations = await conversationModel.findByParticipantId(userId)
    res.status(StatusCodes.OK).json(conversations)
  } catch (error) {
    next(error)
  }
}

const findOrCreateConversation = async (req, res, next) => {
  try {
    const senderId = req.jwtDecoded._id.toString()
    const { receiverId, listingId } = req.body

    if (!receiverId || !ObjectId.isValid(receiverId)) {
      throw new ApiError(StatusCodes.BAD_REQUEST, 'ReceiverId không hợp lệ.')
    }
    if (receiverId.toString() === senderId) {
      throw new ApiError(StatusCodes.BAD_REQUEST, 'Bạn không thể tự nhắn tin cho chính mình.')
    }

    const receiver = await userModel.findOneById(receiverId)
    if (!receiver) {
      throw new ApiError(StatusCodes.NOT_FOUND, 'Không tìm thấy người nhận.')
    }

    let conversation = await conversationModel.findByParticipants([
      senderId,
      receiverId
    ])

    if (!conversation) {
      const newConversation = await conversationModel.createNew({
        participants: [senderId, receiverId],
        listingId: listingId || null
      })
      conversation = await conversationModel.findOneById(
        newConversation.insertedId
      )
    } else if (listingId) {
      await conversationModel.touchConversation(conversation._id, listingId)
    }

    res.status(StatusCodes.OK).json(conversation)
  } catch (error) {
    next(error)
  }
}

export const messageController = {
  sendMessage,
  getMessages,
  markConversationRead,
  getConversations,
  findOrCreateConversation
}
