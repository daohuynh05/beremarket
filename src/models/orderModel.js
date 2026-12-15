import Joi from 'joi'
import { ObjectId } from 'mongodb'
import { GET_DB } from '~/config/mongodb'

const ORDER_STATUS = {
  PENDING: 'pending',
  NEGOTIATING: 'negotiating',
  COMPLETED: 'completed',
  CANCELLED: 'cancelled'
}

const ORDER_COLLECTION_NAME = 'orders'
const ORDER_COLLECTION_SCHEMA = Joi.object({
  orderCode: Joi.string().required().trim(),
  buyerId: Joi.string().required(),
  sellerId: Joi.string().required(),
  listingId: Joi.string().required(),
  productTitle: Joi.string().required().trim(),
  productImage: Joi.string().allow('').default(''),
  listedPrice: Joi.number().min(0).required(),
  offerPrice: Joi.number().min(0).required(),
  buyerName: Joi.string().required().trim(),
  buyerPhone: Joi.string().allow('').default(''),
  deliveryMethod: Joi.string().trim().default('Gặp trực tiếp kiểm tra'),
  note: Joi.string().trim().max(1000).allow('').default(''),
  status: Joi.string()
    .valid(...Object.values(ORDER_STATUS))
    .default(ORDER_STATUS.PENDING),
  createdAt: Joi.date().timestamp('javascript').default(Date.now),
  updatedAt: Joi.date().timestamp('javascript').default(null)
})

const createNew = async (data) => {
  const validData = await ORDER_COLLECTION_SCHEMA.validateAsync(data, {
    abortEarly: false
  })
  const doc = {
    ...validData,
    buyerId: new ObjectId(validData.buyerId),
    sellerId: new ObjectId(validData.sellerId),
    listingId: new ObjectId(validData.listingId)
  }
  const result = await GET_DB()
    .collection(ORDER_COLLECTION_NAME)
    .insertOne(doc)
  return await GET_DB()
    .collection(ORDER_COLLECTION_NAME)
    .findOne({ _id: result.insertedId })
}

const findOneById = async (orderId) => {
  if (!ObjectId.isValid(orderId)) return null
  return await GET_DB()
    .collection(ORDER_COLLECTION_NAME)
    .findOne({ _id: new ObjectId(orderId) })
}

const findBySellerId = async (sellerId, status = null) => {
  const filter = { sellerId: new ObjectId(sellerId) }
  if (status && Object.values(ORDER_STATUS).includes(status)) {
    filter.status = status
  }
  return await GET_DB()
    .collection(ORDER_COLLECTION_NAME)
    .find(filter)
    .sort({ createdAt: -1 })
    .toArray()
}

const findByBuyerId = async (buyerId) => {
  return await GET_DB()
    .collection(ORDER_COLLECTION_NAME)
    .find({ buyerId: new ObjectId(buyerId) })
    .sort({ createdAt: -1 })
    .toArray()
}

const updateStatus = async (orderId, status) => {
  if (!ObjectId.isValid(orderId)) return null
  return await GET_DB()
    .collection(ORDER_COLLECTION_NAME)
    .findOneAndUpdate(
      { _id: new ObjectId(orderId) },
      { $set: { status, updatedAt: Date.now() } },
      { returnDocument: 'after' }
    )
}

export const orderModel = {
  ORDER_COLLECTION_NAME,
  ORDER_STATUS,
  createNew,
  findOneById,
  findBySellerId,
  findByBuyerId,
  updateStatus
}
