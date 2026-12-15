import express from 'express'
import { listingController } from '~/controllers/listingController'
import { authMiddleware } from '~/middlewares/authMiddleware'
import { listingValidation } from '~/validations/listingValidation'
import { userModel } from '~/models/userModel'

const Router = express.Router()

const allowSellerOrAdmin = authMiddleware.requireRoles(
  userModel.USER_ROLES.SELLER,
  userModel.USER_ROLES.ADMIN
)

// Public routes for browsing & searching published listings
Router.route('/all').get(listingController.getAllListingsSimple)
Router.route('/search').get(
  authMiddleware.optionalAuth,
  listingController.getListings
)
Router.route('/').get(
  authMiddleware.optionalAuth,
  listingController.getListings
)

// Protected seller routes (must come before /:id)
Router.route('/me').get(
  authMiddleware.isAuthorized,
  allowSellerOrAdmin,
  listingController.getMyListings
)

Router.route('/:id').get(listingController.getDetails)

Router.route('/').post(
  authMiddleware.isAuthorized,
  allowSellerOrAdmin,
  listingValidation.createNew,
  listingController.createNew
)

Router.route('/:id/status').patch(
  authMiddleware.isAuthorized,
  allowSellerOrAdmin,
  listingController.updateListingStatus
)

Router.route('/:id')
  .put(
    authMiddleware.isAuthorized,
    allowSellerOrAdmin,
    listingValidation.updateListing,
    listingController.updateListing
  )
  .delete(
    authMiddleware.isAuthorized,
    allowSellerOrAdmin,
    listingController.deleteListing
  )

export const listingRoute = Router
