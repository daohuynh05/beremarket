import Joi from 'joi'
import { StatusCodes } from 'http-status-codes'
import ApiError from '~/utils/ApiError'
import { listingModel } from '~/models/listingModel'

const createNew = async (req, res, next) => {
  const correctCondition = Joi.object({
    title: Joi.string().required().min(5).max(150).trim(),
    description: Joi.string().allow('').max(5000).trim().optional(),
    price: Joi.number().required().min(0),
    originalPrice: Joi.number().min(0).allow(null).optional(),
    categoryId: Joi.string().required().trim(),
    categoryName: Joi.string().trim().allow('').optional(),
    condition: Joi.string().trim().max(80).optional(),
    images: Joi.array().items(Joi.string().trim()).optional(),
    location: Joi.string().trim().optional(),
    district: Joi.string().trim().allow('').optional(),
    status: Joi.string()
      .valid(
        listingModel.LISTING_STATUS.PUBLISHED,
        listingModel.LISTING_STATUS.DRAFT,
        listingModel.LISTING_STATUS.PENDING
      )
      .optional(),
    specs: Joi.array()
      .items(
        Joi.object({
          label: Joi.string().required(),
          value: Joi.string().required()
        })
      )
      .optional()
  })

  try {
    await correctCondition.validateAsync(req.body, { abortEarly: false })
    next()
  } catch (error) {
    next(
      new ApiError(StatusCodes.UNPROCESSABLE_ENTITY, new Error(error).message)
    )
  }
}

const updateListing = async (req, res, next) => {
  const correctCondition = Joi.object({
    title: Joi.string().min(5).max(150).trim(),
    description: Joi.string().allow('').max(5000).trim(),
    price: Joi.number().min(0),
    originalPrice: Joi.number().min(0).allow(null),
    categoryId: Joi.string().trim(),
    categoryName: Joi.string().trim().allow(''),
    condition: Joi.string().trim().max(80),
    images: Joi.array().items(Joi.string().trim()),
    location: Joi.string().trim(),
    district: Joi.string().trim().allow(''),
    status: Joi.string().valid(...Object.values(listingModel.LISTING_STATUS)),
    specs: Joi.array().items(
      Joi.object({
        label: Joi.string().required(),
        value: Joi.string().required()
      })
    )
  })

  try {
    await correctCondition.validateAsync(req.body, {
      abortEarly: false
    })
    next()
  } catch (error) {
    next(
      new ApiError(StatusCodes.UNPROCESSABLE_ENTITY, new Error(error).message)
    )
  }
}

export const listingValidation = {
  createNew,
  updateListing
}
