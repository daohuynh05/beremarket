import { StatusCodes } from 'http-status-codes'
import ms from 'ms'
import { userModel } from '~/models/userModel'
import { userService } from '~/services/userService'
import { ENV } from '~/config/environment'
import ApiError from '~/utils/ApiError'

const getCookieOptions = () => {
  const isProd = ENV.BUILD_MODE === 'production'
  return {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? 'none' : 'lax',
    maxAge: ms('14 days')
  }
}

const createNew = async (req, res, next) => {
  try {
    const { username, email, password, displayName } = req.body

    const user = await userModel.findOneByEmail(email)
    if (user) {
      throw new ApiError(StatusCodes.CONFLICT, 'Email đã tồn tại.')
    }

    const result = await userService.createNew({
      username,
      email,
      password,
      displayName: displayName || username
    })
    res.status(StatusCodes.CREATED).json(result)
  } catch (error) {
    next(error)
  }
}

const verifyAccount = async (req, res, next) => {
  try {
    const result = await userService.verifyAccount(req.body)
    res.status(StatusCodes.OK).json(result)
  } catch (error) {
    next(error)
  }
}

const login = async (req, res, next) => {
  try {
    const result = await userService.login(req.body)
    const cookieOpts = getCookieOptions()

    res.cookie('accessToken', result.accessToken, cookieOpts)
    res.cookie('refreshToken', result.refreshToken, cookieOpts)

    res.status(StatusCodes.OK).json(result)
  } catch (error) {
    next(error)
  }
}

const logout = async (req, res, next) => {
  try {
    const token = req.cookies?.refreshToken
    if (token) {
      await userService.revokeRefreshToken(token)
    }

    const clearOpts = {
      httpOnly: true,
      secure: ENV.BUILD_MODE === 'production',
      sameSite: ENV.BUILD_MODE === 'production' ? 'none' : 'lax'
    }
    res.clearCookie('accessToken', clearOpts)
    res.clearCookie('refreshToken', clearOpts)

    res.status(StatusCodes.OK).json({ message: 'Đăng xuất thành công.' })
  } catch (error) {
    next(error)
  }
}

const refreshToken = async (req, res, next) => {
  try {
    const result = await userService.refreshToken(req.cookies?.refreshToken)
    res.cookie('accessToken', result.accessToken, getCookieOptions())
    res.status(StatusCodes.OK).json(result)
  } catch (error) {
    next(
      new ApiError(
        StatusCodes.UNAUTHORIZED,
        'Refresh token không hợp lệ hoặc đã hết hạn.'
      )
    )
  }
}

const update = async (req, res, next) => {
  try {
    const userId = req.jwtDecoded._id
    const userAvatarFile = req.file

    const result = await userService.update(userId, req.body, userAvatarFile)
    res.status(StatusCodes.OK).json(result)
  } catch (error) {
    next(error)
  }
}

const getMe = async (req, res, next) => {
  try {
    const userId = req.jwtDecoded._id
    const user = await userService.getDetails(userId)
    res.status(StatusCodes.OK).json(user)
  } catch (error) {
    next(error)
  }
}

const addFavorite = async (req, res, next) => {
  try {
    const userId = req.jwtDecoded._id
    const { listingId } = req.body
    if (!listingId) {
      throw new ApiError(StatusCodes.BAD_REQUEST, 'Listing ID is required.')
    }
    const result = await userService.addFavorite(userId, listingId)
    res.status(StatusCodes.OK).json(result)
  } catch (error) {
    next(error)
  }
}

const removeFavorite = async (req, res, next) => {
  try {
    const userId = req.jwtDecoded._id
    const { listingId } = req.params
    const result = await userService.removeFavorite(userId, listingId)
    res.status(StatusCodes.OK).json(result)
  } catch (error) {
    next(error)
  }
}

const getFavorites = async (req, res, next) => {
  try {
    const userId = req.jwtDecoded._id
    const result = await userService.getFavorites(userId)
    res.status(StatusCodes.OK).json(result)
  } catch (error) {
    next(error)
  }
}

const getAllUsers = async (req, res, next) => {
  try {
    const users = await userModel.find({})
    // Bảo mật: không bao giờ trả về password hash hoặc tokens
    const safeUsers = users.map((u) => userModel.sanitizeUser(u))
    res.status(StatusCodes.OK).json(safeUsers)
  } catch (error) {
    next(error)
  }
}

export const userController = {
  createNew,
  verifyAccount,
  login,
  logout,
  refreshToken,
  update,
  getMe,
  addFavorite,
  removeFavorite,
  getFavorites,
  getAllUsers
}
