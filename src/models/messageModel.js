import Joi from 'joi'
import { ObjectId } from 'mongodb'
import { GET_DB } from '~/config/mongodb'

const MESSAGE_COLLECTION_NAME = 'messages'
const MESSAGE_COLLECTION_SCHEMA = Joi.object({
  conversationId: Joi.string().required(),
  senderId: Joi.string().required(),
  receiverId: Joi.string().required(),
  message: Joi.string().required().trim().max(2000),
  isRead: Joi.boolean().default(false),
  createdAt: Joi.date().timestamp('javascript').default(Date.now),
  updatedAt: Joi.date().timestamp('javascript').default(null),
  _destroy: Joi.boolean().default(false)
})

const validateBeforeCreate = async (data) => {
  return await MESSAGE_COLLECTION_SCHEMA.validateAsync(data, {
    abortEarly: false
  })
}

const createNew = async (data) => {
  const validData = await validateBeforeCreate(data)
  const dataToInsert = {
    ...validData,
    conversationId: new ObjectId(validData.conversationId),
    senderId: new ObjectId(validData.senderId),
    receiverId: new ObjectId(validData.receiverId)
  }
  return await GET_DB()
    .collection(MESSAGE_COLLECTION_NAME)
    .insertOne(dataToInsert)
}

const findOneById = async (messageId) => {
  if (!ObjectId.isValid(messageId)) return null
  return await GET_DB()
    .collection(MESSAGE_COLLECTION_NAME)
    .findOne({ _id: new ObjectId(messageId) })
}

const findByConversationId = async (conversationId) => {
  return await GET_DB()
    .collection(MESSAGE_COLLECTION_NAME)
    .find({ conversationId: new ObjectId(conversationId), _destroy: { $ne: true } })
    .sort({ createdAt: 1 })
    .toArray()
}

const markAsRead = async (conversationId, receiverId) => {
  return await GET_DB()
    .collection(MESSAGE_COLLECTION_NAME)
    .updateMany(
      {
        conversationId: new ObjectId(conversationId),
        receiverId: new ObjectId(receiverId),
        isRead: false
      },
      { $set: { isRead: true, updatedAt: Date.now() } }
    )
}

export const messageModel = {
  MESSAGE_COLLECTION_NAME,
  MESSAGE_COLLECTION_SCHEMA,
  createNew,
  findByConversationId,
  findOneById,
  markAsRead
}
