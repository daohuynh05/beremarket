import Joi from 'joi'
import { ObjectId } from 'mongodb'
import { GET_DB } from '~/config/mongodb'

const CONVERSATION_COLLECTION_NAME = 'conversations'
const CONVERSATION_COLLECTION_SCHEMA = Joi.object({
  participants: Joi.array().items(Joi.string()).length(2).required(),
  listingId: Joi.string().allow(null, '').default(null),
  createdAt: Joi.date().timestamp('javascript').default(Date.now),
  updatedAt: Joi.date().timestamp('javascript').default(Date.now),
  _destroy: Joi.boolean().default(false)
})

const validateBeforeCreate = async (data) => {
  return await CONVERSATION_COLLECTION_SCHEMA.validateAsync(data, {
    abortEarly: false
  })
}

const createNew = async (data) => {
  const validData = await validateBeforeCreate(data)
  const dataToInsert = {
    ...validData,
    participants: validData.participants.map((id) => new ObjectId(id)),
    listingId:
      validData.listingId && ObjectId.isValid(validData.listingId)
        ? new ObjectId(validData.listingId)
        : null
  }
  return await GET_DB()
    .collection(CONVERSATION_COLLECTION_NAME)
    .insertOne(dataToInsert)
}

const findOneById = async (conversationId) => {
  if (!ObjectId.isValid(conversationId)) return null
  return await GET_DB()
    .collection(CONVERSATION_COLLECTION_NAME)
    .findOne({ _id: new ObjectId(conversationId) })
}

const touchConversation = async (conversationId, listingId = null) => {
  const updateFields = { updatedAt: Date.now() }
  if (listingId && ObjectId.isValid(listingId)) {
    updateFields.listingId = new ObjectId(listingId)
  }
  await GET_DB()
    .collection(CONVERSATION_COLLECTION_NAME)
    .updateOne({ _id: new ObjectId(conversationId) }, { $set: updateFields })
}

const findByParticipantId = async (userId) => {
  const db = GET_DB()
  const currentUserObjId = new ObjectId(userId)

  return await db
    .collection(CONVERSATION_COLLECTION_NAME)
    .aggregate([
      {
        $match: {
          participants: currentUserObjId,
          _destroy: { $ne: true }
        }
      },
      {
        $lookup: {
          from: 'users',
          localField: 'participants',
          foreignField: '_id',
          as: 'participantDetails'
        }
      },
      {
        $lookup: {
          from: 'listings',
          localField: 'listingId',
          foreignField: '_id',
          as: 'listingArr'
        }
      },
      {
        $lookup: {
          from: 'messages',
          let: { convId: '$_id' },
          pipeline: [
            { $match: { $expr: { $eq: ['$conversationId', '$$convId'] } } },
            { $sort: { createdAt: -1 } },
            { $limit: 1 }
          ],
          as: 'lastMessageArr'
        }
      },
      {
        $lookup: {
          from: 'messages',
          let: { convId: '$_id' },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ['$conversationId', '$$convId'] },
                    { $eq: ['$receiverId', currentUserObjId] },
                    { $eq: ['$isRead', false] }
                  ]
                }
              }
            },
            { $count: 'count' }
          ],
          as: 'unreadArr'
        }
      },
      {
        $addFields: {
          otherParticipant: {
            $arrayElemAt: [
              {
                $filter: {
                  input: '$participantDetails',
                  as: 'participant',
                  cond: { $ne: ['$$participant._id', currentUserObjId] }
                }
              },
              0
            ]
          },
          lastMessage: { $arrayElemAt: ['$lastMessageArr', 0] },
          listingDoc: { $arrayElemAt: ['$listingArr', 0] },
          unreadCount: {
            $ifNull: [{ $arrayElemAt: ['$unreadArr.count', 0] }, 0]
          }
        }
      },
      { $sort: { 'lastMessage.createdAt': -1, updatedAt: -1 } },
      {
        $project: {
          participants: 1,
          createdAt: 1,
          updatedAt: 1,
          lastMessage: 1,
          unreadCount: 1,
          otherParticipant: {
            _id: '$otherParticipant._id',
            displayName: {
              $cond: [
                {
                  $and: [
                    { $ne: ['$otherParticipant.shopProfile.shopName', null] },
                    { $ne: ['$otherParticipant.shopProfile.shopName', ''] }
                  ]
                },
                '$otherParticipant.shopProfile.shopName',
                '$otherParticipant.displayName'
              ]
            },
            role: '$otherParticipant.role',
            avatar: '$otherParticipant.avatar'
          },
          listing: {
            $cond: [
              { $ifNull: ['$listingDoc._id', false] },
              {
                _id: '$listingDoc._id',
                title: '$listingDoc.title',
                price: '$listingDoc.price',
                image: { $arrayElemAt: ['$listingDoc.images', 0] }
              },
              null
            ]
          }
        }
      }
    ])
    .toArray()
}

const findByParticipants = async (participants) => {
  return await GET_DB()
    .collection(CONVERSATION_COLLECTION_NAME)
    .findOne({
      participants: { $all: participants.map((id) => new ObjectId(id)) }
    })
}

export const conversationModel = {
  CONVERSATION_COLLECTION_NAME,
  CONVERSATION_COLLECTION_SCHEMA,
  createNew,
  findOneById,
  touchConversation,
  findByParticipantId,
  findByParticipants
}
