import { StatusCodes } from 'http-status-codes'
import { userModel } from '~/models/userModel'
import { listingModel } from '~/models/listingModel'

const getStats = async (req, res, next) => {
  try {
    const totalUsers = await userModel.countDocuments({})

    const activeListings = await listingModel.countDocuments({
      status: listingModel.LISTING_STATUS.PUBLISHED,
      _destroy: false
    })

    const oneWeekAgoTimestamp = Date.now() - 7 * 24 * 60 * 60 * 1000
    const newUsersThisWeek = await userModel.countDocuments({
      createdAt: { $gte: oneWeekAgoTimestamp }
    })

    res.status(StatusCodes.OK).json({
      totalUsers,
      activeListings,
      newUsersThisWeek
    })
  } catch (error) {
    next(error)
  }
}

export const dashboardController = {
  getStats
}
