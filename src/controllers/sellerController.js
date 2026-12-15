import { StatusCodes } from 'http-status-codes'
import ms from 'ms'
import { listingModel } from '~/models/listingModel'
import { orderModel } from '~/models/orderModel'
import { reviewModel } from '~/models/reviewModel'
import { userModel } from '~/models/userModel'
import { JwtProvider } from '~/providers/JwtProvider'
import { ENV } from '~/config/environment'
import ApiError from '~/utils/ApiError'
import { ObjectId } from 'mongodb'

const getCookieOptions = () => {
  const isProd = ENV.BUILD_MODE === 'production'
  return {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? 'none' : 'lax',
    maxAge: ms('14 days')
  }
}

// Cho phép tài khoản client kích hoạt Kênh Người Bán (nâng role -> seller)
const activateSeller = async (req, res, next) => {
  try {
    const userId = req.jwtDecoded._id
    const user = await userModel.findOneById(userId)
    if (!user) {
      throw new ApiError(StatusCodes.NOT_FOUND, 'Không tìm thấy người dùng.')
    }

    const nextRole =
      user.role === userModel.USER_ROLES.ADMIN
        ? userModel.USER_ROLES.ADMIN
        : userModel.USER_ROLES.SELLER

    const shopProfile = {
      shopName: req.body?.shopName?.trim() || user.shopProfile?.shopName || user.displayName,
      tagline: req.body?.tagline?.trim() || user.shopProfile?.tagline || '',
      city: req.body?.city?.trim() || user.shopProfile?.city || 'TP. Hồ Chí Minh',
      address: req.body?.address?.trim() || user.shopProfile?.address || '',
      responseHours: req.body?.responseHours?.trim() || user.shopProfile?.responseHours || '08:30 – 21:30',
      meetupEnabled: req.body?.meetupEnabled ?? user.shopProfile?.meetupEnabled ?? true,
      codEnabled: req.body?.codEnabled ?? user.shopProfile?.codEnabled ?? true,
      returnPolicy: req.body?.returnPolicy?.trim() || user.shopProfile?.returnPolicy || '',
      verified: user.shopProfile?.verified || false
    }

    const updated = await userModel.updateInternal(userId, {
      role: nextRole,
      shopProfile
    })

    // Cấp lại accessToken mới mang role: seller để phân quyền có hiệu lực ngay
    const newAccessToken = await JwtProvider.generationToken(
      { _id: updated._id.toString(), email: updated.email, role: updated.role },
      ENV.ACCESS_TOKEN_SECRET_SIGNATURE,
      ENV.ACCESS_TOKEN_LIFE
    )
    res.cookie('accessToken', newAccessToken, getCookieOptions())

    res.status(StatusCodes.OK).json({
      user: userModel.sanitizeUser(updated),
      accessToken: newAccessToken
    })
  } catch (error) {
    next(error)
  }
}

const getDashboard = async (req, res, next) => {
  try {
    const sellerId = req.jwtDecoded._id
    const [listings, orders, reviews] = await Promise.all([
      listingModel.find({ sellerId: new ObjectId(sellerId), _destroy: false }),
      orderModel.findBySellerId(sellerId),
      reviewModel.findBySellerId(sellerId)
    ])

    const completedRevenue = orders
      .filter((o) => o.status === orderModel.ORDER_STATUS.COMPLETED)
      .reduce((sum, o) => sum + Number(o.offerPrice || 0), 0)

    const pendingOrders = orders.filter(
      (o) =>
        o.status === orderModel.ORDER_STATUS.PENDING ||
        o.status === orderModel.ORDER_STATUS.NEGOTIATING
    ).length

    const activeListings = listings.filter(
      (l) => l.status === listingModel.LISTING_STATUS.PUBLISHED
    ).length

    const totalViews = listings.reduce((sum, l) => sum + Number(l.views || 0), 0)
    const avgRating =
      reviews.length > 0
        ? (
            reviews.reduce((sum, r) => sum + Number(r.rating || 0), 0) /
            reviews.length
          ).toFixed(1)
        : '5.0'

    const days = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']
    const baseViews = Math.max(20, Math.round(totalViews / 7))
    const baseRev = Math.max(1.5, Number((completedRevenue / 1000000 / 7).toFixed(1)))
    const multipliers = [0.7, 0.9, 0.8, 1.1, 1.25, 1.4, 1.05]

    const weeklyChart = days.map((day, i) => ({
      day,
      views: Math.round(baseViews * multipliers[i]),
      revenue: Number((baseRev * multipliers[i]).toFixed(1))
    }))

    res.status(StatusCodes.OK).json({
      kpis: {
        monthlyRevenue: completedRevenue,
        pendingOrders,
        activeListings,
        totalViews,
        avgRating,
        reviewCount: reviews.length
      },
      weeklyChart
    })
  } catch (error) {
    next(error)
  }
}

const getOrders = async (req, res, next) => {
  try {
    const sellerId = req.jwtDecoded._id
    const { status } = req.query
    const orders = await orderModel.findBySellerId(sellerId, status)
    res.status(StatusCodes.OK).json(orders)
  } catch (error) {
    next(error)
  }
}

const updateOrderStatus = async (req, res, next) => {
  try {
    const sellerId = req.jwtDecoded._id
    const isAdmin = req.jwtDecoded.role === userModel.USER_ROLES.ADMIN
    const { id } = req.params
    const { status } = req.body

    if (!Object.values(orderModel.ORDER_STATUS).includes(status)) {
      throw new ApiError(StatusCodes.BAD_REQUEST, 'Trạng thái đơn hàng không hợp lệ.')
    }

    const order = await orderModel.findOneById(id)
    if (!order) {
      throw new ApiError(StatusCodes.NOT_FOUND, 'Không tìm thấy yêu cầu mua.')
    }

    // Kiểm tra quyền sở hữu gian hàng
    if (!isAdmin && order.sellerId.toString() !== sellerId.toString()) {
      throw new ApiError(
        StatusCodes.FORBIDDEN,
        'Bạn không có quyền cập nhật đơn hàng của gian hàng khác.'
      )
    }

    const updated = await orderModel.updateStatus(id, status)

    // Nếu hoàn tất giao dịch -> tự động đánh dấu sản phẩm đã bán
    if (status === orderModel.ORDER_STATUS.COMPLETED && order.listingId) {
      await listingModel.update(order.listingId.toString(), {
        status: listingModel.LISTING_STATUS.SOLD
      })
    }

    res.status(StatusCodes.OK).json(updated)
  } catch (error) {
    next(error)
  }
}

const getReviews = async (req, res, next) => {
  try {
    const sellerId = req.jwtDecoded._id
    const reviews = await reviewModel.findBySellerId(sellerId)
    res.status(StatusCodes.OK).json(reviews)
  } catch (error) {
    next(error)
  }
}

const replyReview = async (req, res, next) => {
  try {
    const sellerId = req.jwtDecoded._id
    const isAdmin = req.jwtDecoded.role === userModel.USER_ROLES.ADMIN
    const { id } = req.params
    const replyText = (req.body?.reply || '').trim()

    if (!replyText) {
      throw new ApiError(StatusCodes.BAD_REQUEST, 'Nội dung phản hồi không được để trống.')
    }

    const review = await reviewModel.findOneById(id)
    if (!review || review._destroy) {
      throw new ApiError(StatusCodes.NOT_FOUND, 'Không tìm thấy đánh giá.')
    }

    if (!isAdmin && review.sellerId?.toString() !== sellerId.toString()) {
      throw new ApiError(
        StatusCodes.FORBIDDEN,
        'Bạn chỉ có thể phản hồi đánh giá thuộc gian hàng của mình.'
      )
    }

    const updated = await reviewModel.replyById(id, replyText)
    res.status(StatusCodes.OK).json(updated)
  } catch (error) {
    next(error)
  }
}

const getProfile = async (req, res, next) => {
  try {
    const user = await userModel.findOneById(req.jwtDecoded._id)
    if (!user) {
      throw new ApiError(StatusCodes.NOT_FOUND, 'Không tìm thấy tài khoản.')
    }
    res.status(StatusCodes.OK).json({
      shopName: user.shopProfile?.shopName || user.displayName,
      tagline: user.shopProfile?.tagline || '',
      phone: user.phoneNumber || '',
      email: user.email,
      city: user.shopProfile?.city || 'TP. Hồ Chí Minh',
      address: user.shopProfile?.address || '',
      responseHours: user.shopProfile?.responseHours || '08:30 – 21:30',
      meetupEnabled: user.shopProfile?.meetupEnabled ?? true,
      codEnabled: user.shopProfile?.codEnabled ?? true,
      returnPolicy: user.shopProfile?.returnPolicy || ''
    })
  } catch (error) {
    next(error)
  }
}

const updateProfile = async (req, res, next) => {
  try {
    const userId = req.jwtDecoded._id
    const current = await userModel.findOneById(userId)
    if (!current) {
      throw new ApiError(StatusCodes.NOT_FOUND, 'Không tìm thấy tài khoản.')
    }

    const shopProfile = {
      shopName: String(req.body?.shopName || current.displayName).trim().slice(0, 120),
      tagline: String(req.body?.tagline || '').trim().slice(0, 250),
      city: String(req.body?.city || 'TP. Hồ Chí Minh').trim().slice(0, 100),
      address: String(req.body?.address || '').trim().slice(0, 250),
      responseHours: String(req.body?.responseHours || '').trim().slice(0, 120),
      meetupEnabled: Boolean(req.body?.meetupEnabled),
      codEnabled: Boolean(req.body?.codEnabled),
      returnPolicy: String(req.body?.returnPolicy || '').trim().slice(0, 1000),
      verified: current.shopProfile?.verified || false
    }

    const updatePayload = { shopProfile }
    if (req.body?.phone) {
      updatePayload.phoneNumber = String(req.body.phone).trim().slice(0, 30)
    }

    const updated = await userModel.update(userId, updatePayload)
    res.status(StatusCodes.OK).json({
      ...shopProfile,
      phone: updated.phoneNumber,
      email: updated.email
    })
  } catch (error) {
    next(error)
  }
}

export const sellerController = {
  activateSeller,
  getDashboard,
  getOrders,
  updateOrderStatus,
  getReviews,
  replyReview,
  getProfile,
  updateProfile
}
