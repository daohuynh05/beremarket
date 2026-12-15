import express from 'express'
import { dashboardController } from '~/controllers/dashboardController.js'
import { authMiddleware } from '~/middlewares/authMiddleware'
import { userModel } from '~/models/userModel'

const Router = express.Router()

// API này chỉ dành cho Admin
Router.route('/stats').get(
  authMiddleware.isAuthorized,
  authMiddleware.requireRoles(userModel.USER_ROLES.ADMIN),
  dashboardController.getStats
)

export const dashboardRoute = Router
