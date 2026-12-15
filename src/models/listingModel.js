import Joi from 'joi'
import { ObjectId } from 'mongodb'
import { GET_DB } from '~/config/mongodb'

const LISTING_STATUS = {
  PENDING: 'PENDING',
  PUBLISHED: 'PUBLISHED',
  DRAFT: 'DRAFT',
  HIDDEN: 'HIDDEN',
  SOLD: 'SOLD',
  EXPIRED: 'EXPIRED',
  DELETED: 'DELETED'
}

const LISTING_COLLECTION_NAME = 'listings'
const LISTING_COLLECTION_SCHEMA = Joi.object({
  sellerId: Joi.string().required(),
  title: Joi.string().required().min(5).max(150).trim().strict(),
  description: Joi.string().allow('').max(5000).trim().default(''),
  price: Joi.number().required().min(0),
  originalPrice: Joi.number().min(0).allow(null).default(null),
  categoryId: Joi.string().required().trim().strict(),
  categoryName: Joi.string().trim().allow('').default(''),
  condition: Joi.string().trim().max(80).default('Đã qua sử dụng'),
  images: Joi.array().items(Joi.string().trim()).default([]),
  location: Joi.string().trim().allow(null, '').default('TP. Hồ Chí Minh'),
  district: Joi.string().trim().allow(null, '').default(''),
  status: Joi.string()
    .valid(...Object.values(LISTING_STATUS))
    .default(LISTING_STATUS.PUBLISHED),
  specs: Joi.array()
    .items(
      Joi.object({
        label: Joi.string().required(),
        value: Joi.string().required()
      })
    )
    .default([]),
  expried_at: Joi.date().timestamp('javascript').default(null),
  views: Joi.number().default(0),
  isFeatured: Joi.boolean().default(false),
  createdAt: Joi.date().timestamp('javascript').default(Date.now),
  updatedAt: Joi.date().timestamp('javascript').default(null),
  _destroy: Joi.boolean().default(false)
})

// Chặn mass assignment các trường hệ thống
const INVALID_UPDATE_FIELDS = [
  '_id',
  'sellerId',
  'views',
  'isFeatured',
  'createdAt',
  '_destroy'
]

const validateBeforeCreate = async (data) => {
  return await LISTING_COLLECTION_SCHEMA.validateAsync(data, {
    abortEarly: false
  })
}

const createNew = async (data) => {
  try {
    const validData = await validateBeforeCreate(data)
    const dataToInsert = {
      ...validData,
      sellerId: new ObjectId(validData.sellerId)
    }
    return await GET_DB()
      .collection(LISTING_COLLECTION_NAME)
      .insertOne(dataToInsert)
  } catch (error) {
    if (error.message?.includes('must be a string of 12 bytes')) {
      throw new Error('Invalid sellerId format.')
    }
    throw new Error(error)
  }
}

const findOneById = async (listingId) => {
  try {
    if (!ObjectId.isValid(listingId)) return null
    return await GET_DB()
      .collection(LISTING_COLLECTION_NAME)
      .findOne({ _id: new ObjectId(listingId) })
  } catch (error) {
    throw new Error(error)
  }
}

const find = async (filter = {}, options = {}) => {
  try {
    const db = GET_DB()
    const cursor = db.collection(LISTING_COLLECTION_NAME).find(filter, options)
    return await cursor.toArray()
  } catch (error) {
    throw new Error(error)
  }
}

const update = async (listingId, updateData) => {
  try {
    const cleanData = { ...updateData }
    Object.keys(cleanData).forEach((fieldName) => {
      if (INVALID_UPDATE_FIELDS.includes(fieldName)) {
        delete cleanData[fieldName]
      }
    })

    if (cleanData.price !== undefined) cleanData.price = Number(cleanData.price)

    const dataToUpdate = {
      ...cleanData,
      updatedAt: Date.now()
    }

    return await GET_DB()
      .collection(LISTING_COLLECTION_NAME)
      .findOneAndUpdate(
        { _id: new ObjectId(listingId) },
        { $set: dataToUpdate },
        { returnDocument: 'after' }
      )
  } catch (error) {
    throw new Error(error)
  }
}

const incrementViews = async (listingId) => {
  try {
    if (!ObjectId.isValid(listingId)) return null
    return await GET_DB()
      .collection(LISTING_COLLECTION_NAME)
      .updateOne({ _id: new ObjectId(listingId) }, { $inc: { views: 1 } })
  } catch {
    return null
  }
}

const deleteOneById = async (listingId) => {
  try {
    return await GET_DB()
      .collection(LISTING_COLLECTION_NAME)
      .findOneAndUpdate(
        { _id: new ObjectId(listingId) },
        { $set: { _destroy: true, status: LISTING_STATUS.DELETED, updatedAt: Date.now() } },
        { returnDocument: 'after' }
      )
  } catch (error) {
    throw new Error(error)
  }
}

const countDocuments = async (filter = {}) => {
  try {
    return await GET_DB()
      .collection(LISTING_COLLECTION_NAME)
      .countDocuments(filter)
  } catch (error) {
    throw new Error(error)
  }
}

export const listingModel = {
  LISTING_COLLECTION_NAME,
  LISTING_COLLECTION_SCHEMA,
  LISTING_STATUS,
  createNew,
  findOneById,
  find,
  update,
  incrementViews,
  deleteOneById,
  countDocuments
}
