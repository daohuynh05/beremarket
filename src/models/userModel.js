import Joi from 'joi'
import { ObjectId } from 'mongodb'
import { GET_DB } from '~/config/mongodb'
import { EMAIL_RULE, EMAIL_RULE_MESSAGE } from '~/utils/validators'

const USER_ROLES = {
  CLIENT: 'client',
  SELLER: 'seller',
  ADMIN: 'admin'
}

const SHOP_PROFILE_SCHEMA = Joi.object({
  shopName: Joi.string().trim().max(120).default(''),
  tagline: Joi.string().trim().max(250).allow('').default(''),
  city: Joi.string().trim().max(100).default('TP. Hồ Chí Minh'),
  address: Joi.string().trim().max(250).allow('').default(''),
  responseHours: Joi.string().trim().max(120).allow('').default('08:30 – 21:30'),
  meetupEnabled: Joi.boolean().default(true),
  codEnabled: Joi.boolean().default(true),
  returnPolicy: Joi.string().trim().max(1000).allow('').default(''),
  verified: Joi.boolean().default(false)
})

const USER_COLLECTION_NAME = 'users'
const USER_COLLECTION_SCHEMA = Joi.object({
  email: Joi.string()
    .required()
    .pattern(EMAIL_RULE)
    .message(EMAIL_RULE_MESSAGE),
  password: Joi.string().required(),
  username: Joi.string().required().trim().strict(),
  displayName: Joi.string().required().trim().strict(),
  avatar: Joi.string().allow(null, '').default(null),
  role: Joi.string()
    .valid(USER_ROLES.CLIENT, USER_ROLES.SELLER, USER_ROLES.ADMIN)
    .default(USER_ROLES.CLIENT),
  shopProfile: SHOP_PROFILE_SCHEMA.default(),
  favorites: Joi.array().items(Joi.object().instance(ObjectId)).default([]),
  isActive: Joi.boolean().default(false),
  verifyToken: Joi.string().allow(null, ''),
  phoneNumber: Joi.string().default('0909 000 000'),
  createdAt: Joi.date().timestamp('javascript').default(Date.now),
  updatedAt: Joi.date().timestamp('javascript').default(null),
  destroy: Joi.boolean().default(false)
})

// Chặn tuyệt đối mass assignment các trường nhạy cảm qua API cập nhật hồ sơ
const INVALID_UPDATE_FIELDS = [
  '_id',
  'email',
  'username',
  'password',
  'role',
  'isActive',
  'verifyToken',
  'refreshToken',
  'createdAt',
  'destroy'
]

const sanitizeUser = (user) => {
  if (!user) return null
  const safe = { ...user }
  delete safe.password
  delete safe.refreshToken
  delete safe.verifyToken
  return safe
}

const validateBeforeCreate = async (data) => {
  return await USER_COLLECTION_SCHEMA.validateAsync(data, { abortEarly: false })
}

const createNew = async (data) => {
  try {
    const validData = await validateBeforeCreate(data)
    return await GET_DB().collection(USER_COLLECTION_NAME).insertOne(validData)
  } catch (error) {
    throw new Error(error)
  }
}

const findOneById = async (userId) => {
  try {
    if (!ObjectId.isValid(userId)) return null
    return await GET_DB()
      .collection(USER_COLLECTION_NAME)
      .findOne({ _id: new ObjectId(userId) })
  } catch (error) {
    throw new Error(error)
  }
}

const findOneByEmail = async (emailValue) => {
  try {
    return await GET_DB()
      .collection(USER_COLLECTION_NAME)
      .findOne({ email: emailValue })
  } catch (error) {
    throw new Error(error)
  }
}

const update = async (userId, updateData) => {
  try {
    const cleanData = { ...updateData }
    Object.keys(cleanData).forEach((fieldName) => {
      if (INVALID_UPDATE_FIELDS.includes(fieldName)) {
        delete cleanData[fieldName]
      }
    })
    cleanData.updatedAt = Date.now()

    return await GET_DB()
      .collection(USER_COLLECTION_NAME)
      .findOneAndUpdate(
        { _id: new ObjectId(userId) },
        { $set: cleanData },
        { returnDocument: 'after' }
      )
  } catch (error) {
    throw new Error(error)
  }
}

// Chỉ dùng nội bộ cho hệ thống auth/role (refreshToken, verifyAccount, nâng cấp seller)
const updateInternal = async (userId, updateData) => {
  try {
    return await GET_DB()
      .collection(USER_COLLECTION_NAME)
      .findOneAndUpdate(
        { _id: new ObjectId(userId) },
        { $set: { ...updateData, updatedAt: Date.now() } },
        { returnDocument: 'after' }
      )
  } catch (error) {
    throw new Error(error)
  }
}

const find = async (filter = {}, options = {}) => {
  try {
    const db = GET_DB()
    const cursor = db.collection(USER_COLLECTION_NAME).find(filter, options)
    return await cursor.toArray()
  } catch (error) {
    throw new Error(error)
  }
}

const countDocuments = async (filter = {}) => {
  try {
    return await GET_DB()
      .collection(USER_COLLECTION_NAME)
      .countDocuments(filter)
  } catch (error) {
    throw new Error(error)
  }
}

export const userModel = {
  USER_COLLECTION_NAME,
  USER_COLLECTION_SCHEMA,
  USER_ROLES,
  sanitizeUser,
  createNew,
  findOneById,
  findOneByEmail,
  update,
  updateInternal,
  find,
  countDocuments
}
