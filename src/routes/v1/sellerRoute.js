import express from 'express'
import { sellerController } from '~/controllers/sellerController'
import { authMiddleware } from '~/middlewares/authMiddleware'
import { userModel } from '~/models/userModel'

const Router = express.Router()

const allowSellerOrAdmin = authMiddleware.requireRoles(
  userModel.USER_ROLES.SELLER,
  userModel.USER_ROLES.ADMIN
)

// Cho phép user đã đăng nhập kích hoạt Kênh Người Bán
Router.route('/activate').post(
  authMiddleware.isAuthorized,
  sellerController.activateSeller
)

// Tất cả các API quản trị Kênh Người Bán yêu cầu role seller hoặc admin
Router.route('/dashboard').get(
  authMiddleware.isAuthorized,
  allowSellerOrAdmin,
  sellerController.getDashboard
)

Router.route('/orders').get(
  authMiddleware.isAuthorized,
  allowSellerOrAdmin,
  sellerController.getOrders
)

Router.route('/orders/:id/status').patch(
  authMiddleware.isAuthorized,
  allowSellerOrAdmin,
  sellerController.updateOrderStatus
)

Router.route('/reviews').get(
  authMiddleware.isAuthorized,
  allowSellerOrAdmin,
  sellerController.getReviews
)

Router.route('/reviews/:id/reply').post(
  authMiddleware.isAuthorized,
  allowSellerOrAdmin,
  sellerController.replyReview
)

Router.route('/profile')
  .get(authMiddleware.isAuthorized, allowSellerOrAdmin, sellerController.getProfile)
  .put(authMiddleware.isAuthorized, allowSellerOrAdmin, sellerController.updateProfile)

export const sellerRoute = Router
