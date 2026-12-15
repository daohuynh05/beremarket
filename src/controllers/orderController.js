import { StatusCodes } from 'http-status-codes'
import { orderModel } from '~/models/orderModel'
import { listingModel } from '~/models/listingModel'
import { userModel } from '~/models/userModel'
import ApiError from '~/utils/ApiError'

const createOrder = async (req, res, next) => {
  try {
    const buyerId = req.jwtDecoded._id
    const { listingId, offerPrice, deliveryMethod, note } = req.body

    if (!listingId) {
      throw new ApiError(StatusCodes.BAD_REQUEST, 'Thiếu mã sản phẩm.')
    }

    const listing = await listingModel.findOneById(listingId)
    if (!listing || listing._destroy || listing.status !== listingModel.LISTING_STATUS.PUBLISHED) {
      throw new ApiError(StatusCodes.NOT_FOUND, 'Sản phẩm không tồn tại hoặc không còn mở bán.')
    }

    // Chặn người bán tự gửi yêu cầu mua tin của chính mình
    if (listing.sellerId.toString() === buyerId.toString()) {
      throw new ApiError(
        StatusCodes.BAD_REQUEST,
        'Bạn không thể gửi yêu cầu mua sản phẩm do chính mình đăng.'
      )
    }

    const buyer = await userModel.findOneById(buyerId)
    const now = new Date()
    const codeSuffix = String(Date.now()).slice(-4)
    const orderCode = `ORD-${String(now.getFullYear()).slice(-2)}${String(
      now.getMonth() + 1
    ).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}-${codeSuffix}`

    const created = await orderModel.createNew({
      orderCode,
      buyerId: buyerId.toString(),
      sellerId: listing.sellerId.toString(),
      listingId: listing._id.toString(),
      productTitle: listing.title,
      productImage: listing.images?.[0] || '',
      listedPrice: Number(listing.price),
      offerPrice: Number(offerPrice || listing.price),
      buyerName: buyer?.displayName || 'Người mua',
      buyerPhone: buyer?.phoneNumber || '',
      deliveryMethod: deliveryMethod || 'Gặp trực tiếp kiểm tra',
      note: note || '',
      status: orderModel.ORDER_STATUS.PENDING
    })

    res.status(StatusCodes.CREATED).json(created)
  } catch (error) {
    next(error)
  }
}

const getMyOrders = async (req, res, next) => {
  try {
    const buyerId = req.jwtDecoded._id
    const orders = await orderModel.findByBuyerId(buyerId)
    res.status(StatusCodes.OK).json(orders)
  } catch (error) {
    next(error)
  }
}

export const orderController = {
  createOrder,
  getMyOrders
}
