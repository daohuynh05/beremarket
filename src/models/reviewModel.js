import Joi from 'joi'
import { ObjectId } from 'mongodb'
import { GET_DB } from '~/config/mongodb'

const REVIEW_COLLECTION_NAME = 'reviews'
const REVIEW_COLLECTION_SCHEMA = Joi.object({
  userId: Joi.string().required(),
  sellerId: Joi.string().allow(null, '').default(null),
  listingId: Joi.string().required(),
  rating: Joi.number().integer().min(1).max(5).required(),
  comment: Joi.string().trim().allow('').default(''),
  reply: Joi.string().trim().allow('').default(''),
  repliedAt: Joi.date().timestamp('javascript').allow(null).default(null),
  createdAt: Joi.date().timestamp('javascript').default(Date.now),
  updatedAt: Joi.date().timestamp('javascript').default(null),
  _destroy: Joi.boolean().default(false)
})

const INVALID_UPDATE_FIELDS = ['_id', 'userId', 'sellerId', 'listingId', 'createdAt']

const validateBeforeCreate = async (data) => {
  return await REVIEW_COLLECTION_SCHEMA.validateAsync(data, { abortEarly: false })
}

const createNew = async (data) => {
  try {
    const validData = await validateBeforeCreate(data)
    const dataToInsert = {
      ...validData,
      userId: new ObjectId(validData.userId),
      listingId: new ObjectId(validData.listingId),
      sellerId: validData.sellerId ? new ObjectId(validData.sellerId) : null
    }
    return await GET_DB()
      .collection(REVIEW_COLLECTION_NAME)
      .insertOne(dataToInsert)
  } catch (error) {
    if (error.message?.includes('must be a string of 12 bytes')) {
      throw new Error('Invalid userId or listingId format.')
    }
    throw new Error(error)
  }
}

const findOneById = async (reviewId) => {
  try {
    if (!ObjectId.isValid(reviewId)) return null
    return await GET_DB()
      .collection(REVIEW_COLLECTION_NAME)
      .findOne({ _id: new ObjectId(reviewId) })
  } catch (error) {
    throw new Error(error)
  }
}

const findByListingId = async (listingId) => {
  try {
    if (!ObjectId.isValid(listingId)) return []
    return await GET_DB()
      .collection(REVIEW_COLLECTION_NAME)
      .find({ listingId: new ObjectId(listingId), _destroy: false })
      .sort({ createdAt: -1 })
      .toArray()
  } catch (error) {
    throw new Error(error)
  }
}

const findBySellerId = async (sellerId) => {
  try {
    return await GET_DB()
      .collection(REVIEW_COLLECTION_NAME)
      .aggregate([
        { $match: { sellerId: new ObjectId(sellerId), _destroy: false } },
        { $sort: { createdAt: -1 } },
        {
          $lookup: {
            from: 'users',
            localField: 'userId',
            foreignField: '_id',
            as: 'buyer'
          }
        },
        {
          $lookup: {
            from: 'listings',
            localField: 'listingId',
            foreignField: '_id',
            as: 'listing'
          }
        },
        {
          $project: {
            rating: 1,
            comment: 1,
            reply: 1,
            repliedAt: 1,
            createdAt: 1,
            buyerName: { $ifNull: [{ $arrayElemAt: ['$buyer.displayName', 0] }, 'Người mua'] },
            productTitle: { $ifNull: [{ $arrayElemAt: ['$listing.title', 0] }, 'Sản phẩm'] }
          }
        }
      ])
      .toArray()
  } catch (error) {
    throw new Error(error)
  }
}

const replyById = async (reviewId, replyText) => {
  if (!ObjectId.isValid(reviewId)) return null
  return await GET_DB()
    .collection(REVIEW_COLLECTION_NAME)
    .findOneAndUpdate(
      { _id: new ObjectId(reviewId) },
      { $set: { reply: replyText, repliedAt: Date.now(), updatedAt: Date.now() } },
      { returnDocument: 'after' }
    )
}

const update = async (reviewId, updateData) => {
  try {
    const cleanData = { ...updateData }
    Object.keys(cleanData).forEach((fieldName) => {
      if (INVALID_UPDATE_FIELDS.includes(fieldName)) {
        delete cleanData[fieldName]
      }
    })
    return await GET_DB()
      .collection(REVIEW_COLLECTION_NAME)
      .findOneAndUpdate(
        { _id: new ObjectId(reviewId) },
        { $set: { ...cleanData, updatedAt: Date.now() } },
        { returnDocument: 'after' }
      )
  } catch (error) {
    throw new Error(error)
  }
}

const deleteOneById = async (reviewId) => {
  try {
    return await GET_DB()
      .collection(REVIEW_COLLECTION_NAME)
      .findOneAndUpdate(
        { _id: new ObjectId(reviewId) },
        { $set: { _destroy: true, updatedAt: Date.now() } },
        { returnDocument: 'after' }
      )
  } catch (error) {
    throw new Error(error)
  }
}

export const reviewModel = {
  REVIEW_COLLECTION_NAME,
  REVIEW_COLLECTION_SCHEMA,
  createNew,
  findOneById,
  findByListingId,
  findBySellerId,
  replyById,
  update,
  deleteOneById
}
