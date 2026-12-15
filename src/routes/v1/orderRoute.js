import express from 'express'
import { orderController } from '~/controllers/orderController'
import { authMiddleware } from '~/middlewares/authMiddleware'

const Router = express.Router()

Router.route('/').post(authMiddleware.isAuthorized, orderController.createOrder)
Router.route('/me').get(authMiddleware.isAuthorized, orderController.getMyOrders)

export const orderRoute = Router
