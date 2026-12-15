import { StatusCodes } from 'http-status-codes'
import { listingModel } from '~/models/listingModel'
import { ObjectId } from 'mongodb'
import { userModel } from '~/models/userModel'
import ApiError from '~/utils/ApiError'

const escapeRegex = (str) => String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

const ALLOWED_SORT_FIELDS = ['createdAt', 'price', 'views']

const createNew = async (req, res, next) => {
  try {
    const sellerId = req.jwtDecoded._id
    const { title, description, price, originalPrice, categoryId, categoryName, condition, images, location, district, status, specs } = req.body

    const allowedInitialStatuses = [
      listingModel.LISTING_STATUS.PUBLISHED,
      listingModel.LISTING_STATUS.DRAFT,
      listingModel.LISTING_STATUS.PENDING
    ]
    const safeStatus = allowedInitialStatuses.includes(status)
      ? status
      : listingModel.LISTING_STATUS.PUBLISHED

    const listingData = {
      title,
      description,
      price: Number(price),
      originalPrice: originalPrice ? Number(originalPrice) : null,
      categoryId,
      categoryName: categoryName || '',
      condition: condition || 'Đã qua sử dụng',
      images: Array.isArray(images) ? images : [],
      location: location || 'TP. Hồ Chí Minh',
      district: district || '',
      status: safeStatus,
      specs: Array.isArray(specs) ? specs : [],
      sellerId: sellerId.toString()
    }

    const createdListing = await listingModel.createNew(listingData)
    if (createdListing.acknowledged) {
      const newListing = await listingModel.findOneById(createdListing.insertedId)
      return res.status(StatusCodes.CREATED).json(newListing)
    }
    return res.status(StatusCodes.CREATED).json(createdListing)
  } catch (error) {
    next(error)
  }
}

const getDetails = async (req, res, next) => {
  try {
    const listingId = req.params.id
    if (!ObjectId.isValid(listingId)) {
      throw new ApiError(StatusCodes.BAD_REQUEST, 'Mã tin đăng không hợp lệ.')
    }

    const listing = await listingModel.findOneById(listingId)
    if (!listing || listing._destroy) {
      return res
        .status(StatusCodes.NOT_FOUND)
        .json({ message: 'Listing not found.' })
    }

    // Tăng lượt xem bất đồng bộ
    listingModel.incrementViews(listingId)

    // Bảo mật: chỉ trả về thông tin công khai của người bán, TUYỆT ĐỐI không trả password/tokens
    const seller = await userModel.findOneById(listing.sellerId)
    const publicSeller = seller
      ? {
          _id: seller._id,
          displayName: seller.shopProfile?.shopName || seller.displayName,
          avatar: seller.avatar,
          location: seller.shopProfile?.city || 'TP. Hồ Chí Minh',
          verified: Boolean(seller.shopProfile?.verified)
        }
      : null

    res.status(StatusCodes.OK).json({ ...listing, seller: publicSeller })
  } catch (error) {
    next(error)
  }
}

const getListings = async (req, res, next) => {
  try {
    const {
      q,
      categoryId,
      status,
      minPrice,
      maxPrice,
      location,
      sortBy = 'createdAt',
      sortOrder = 'desc'
    } = req.query

    const filter = { _destroy: false }
    const isAdmin = req.jwtDecoded?.role === userModel.USER_ROLES.ADMIN

    // Bảo mật: người dùng thường không thể ghi đè status để xem tin nháp/ẩn/xóa
    if (isAdmin && status) {
      filter.status = status
    } else if (!isAdmin) {
      filter.status = listingModel.LISTING_STATUS.PUBLISHED
    }

    if (q) {
      const safeQ = escapeRegex(q.trim().slice(0, 100))
      filter.$or = [
        { title: { $regex: safeQ, $options: 'i' } },
        { description: { $regex: safeQ, $options: 'i' } },
        { categoryName: { $regex: safeQ, $options: 'i' } }
      ]
    }

    if (categoryId) {
      filter.categoryId = categoryId
    }

    if (location && location !== 'Toàn quốc') {
      const safeLoc = escapeRegex(location.trim().slice(0, 80))
      filter.location = { $regex: safeLoc, $options: 'i' }
    }

    if (minPrice || maxPrice) {
      filter.price = {}
      if (minPrice && !Number.isNaN(Number(minPrice))) filter.price.$gte = Number(minPrice)
      if (maxPrice && !Number.isNaN(Number(maxPrice))) filter.price.$lte = Number(maxPrice)
    }

    const safeSortBy = ALLOWED_SORT_FIELDS.includes(sortBy) ? sortBy : 'createdAt'
    const sort = { [safeSortBy]: sortOrder === 'asc' ? 1 : -1 }

    const listings = await listingModel.find(filter, { sort })
    res.status(StatusCodes.OK).json(listings)
  } catch (error) {
    next(error)
  }
}

const getAllListingsSimple = async (req, res, next) => {
  try {
    const filter = {
      _destroy: false,
      status: listingModel.LISTING_STATUS.PUBLISHED
    }
    const listings = await listingModel.find(filter, { sort: { createdAt: -1 } })
    res.status(StatusCodes.OK).json(listings)
  } catch (error) {
    next(error)
  }
}

const updateListing = async (req, res, next) => {
  try {
    const listingId = req.params.id
    if (!ObjectId.isValid(listingId)) {
      throw new ApiError(StatusCodes.BAD_REQUEST, 'Mã tin đăng không hợp lệ.')
    }

    const userId = req.jwtDecoded._id.toString()
    const isAdmin = req.jwtDecoded.role === userModel.USER_ROLES.ADMIN
    const listing = await listingModel.findOneById(listingId)

    if (!listing || listing._destroy) {
      return res
        .status(StatusCodes.NOT_FOUND)
        .json({ message: 'Listing not found.' })
    }

    if (!isAdmin && listing.sellerId.toString() !== userId) {
      return res
        .status(StatusCodes.FORBIDDEN)
        .json({ message: 'You are not authorized to update this listing.' })
    }

    const updatedListing = await listingModel.update(listingId, req.body)
    res.status(StatusCodes.OK).json(updatedListing)
  } catch (error) {
    next(error)
  }
}

const updateListingStatus = async (req, res, next) => {
  try {
    const listingId = req.params.id
    if (!ObjectId.isValid(listingId)) {
      throw new ApiError(StatusCodes.BAD_REQUEST, 'Mã tin đăng không hợp lệ.')
    }

    const { status } = req.body
    const allowedStatuses = [
      listingModel.LISTING_STATUS.PUBLISHED,
      listingModel.LISTING_STATUS.DRAFT,
      listingModel.LISTING_STATUS.HIDDEN,
      listingModel.LISTING_STATUS.SOLD
    ]

    const isAdmin = req.jwtDecoded.role === userModel.USER_ROLES.ADMIN
    if (!isAdmin && !allowedStatuses.includes(status)) {
      throw new ApiError(StatusCodes.BAD_REQUEST, 'Trạng thái tin đăng không hợp lệ.')
    }

    const listing = await listingModel.findOneById(listingId)
    if (!listing || listing._destroy) {
      throw new ApiError(StatusCodes.NOT_FOUND, 'Không tìm thấy tin đăng.')
    }

    if (!isAdmin && listing.sellerId.toString() !== req.jwtDecoded._id.toString()) {
      throw new ApiError(StatusCodes.FORBIDDEN, 'Bạn không phải chủ sở hữu tin đăng này.')
    }

    const updated = await listingModel.update(listingId, { status })
    res.status(StatusCodes.OK).json(updated)
  } catch (error) {
    next(error)
  }
}

const deleteListing = async (req, res, next) => {
  try {
    const listingId = req.params.id
    if (!ObjectId.isValid(listingId)) {
      throw new ApiError(StatusCodes.BAD_REQUEST, 'Mã tin đăng không hợp lệ.')
    }

    const userId = req.jwtDecoded._id.toString()
    const isAdmin = req.jwtDecoded.role === userModel.USER_ROLES.ADMIN
    const listing = await listingModel.findOneById(listingId)

    if (!listing || listing._destroy) {
      return res
        .status(StatusCodes.NOT_FOUND)
        .json({ message: 'Không tìm thấy tin đăng.' })
    }

    if (!isAdmin && listing.sellerId.toString() !== userId) {
      return res
        .status(StatusCodes.FORBIDDEN)
        .json({ message: 'Bạn không phải là chủ của bài đăng.' })
    }

    const result = await listingModel.deleteOneById(listingId)
    res.status(StatusCodes.OK).json({ message: 'Xóa bài đăng thành công.', result })
  } catch (error) {
    next(error)
  }
}

const getMyListings = async (req, res, next) => {
  try {
    const userId = req.jwtDecoded._id.toString()
    const filter = {
      sellerId: new ObjectId(userId),
      _destroy: false
    }
    const listings = await listingModel.find(filter, { sort: { createdAt: -1 } })
    res.status(StatusCodes.OK).json(listings)
  } catch (error) {
    next(error)
  }
}

export const listingController = {
  createNew,
  getDetails,
  getListings,
  updateListing,
  updateListingStatus,
  deleteListing,
  getMyListings,
  getAllListingsSimple
}
