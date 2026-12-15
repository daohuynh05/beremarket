import { StatusCodes } from 'http-status-codes'
import { ENV } from '~/config/environment'
import { JwtProvider } from '~/providers/JwtProvider'
import ApiError from '~/utils/ApiError'

const extractToken = (req) => {
  if (req.cookies?.accessToken) return req.cookies.accessToken
  const authHeader = req.headers?.authorization
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim()
  }
  return null
}

// Xác thực JWT accessToken (hỗ trợ cả HttpOnly Cookie và Bearer Header)
const isAuthorized = async (req, res, next) => {
  const clientAccessToken = extractToken(req)

  if (!clientAccessToken) {
    next(
      new ApiError(StatusCodes.UNAUTHORIZED, 'UNAUTHORIZED! (token not found)')
    )
    return
  }

  try {
    const accessTokenDecoded = await JwtProvider.verifyToken(
      clientAccessToken,
      ENV.ACCESS_TOKEN_SECRET_SIGNATURE
    )
    req.jwtDecoded = accessTokenDecoded
    next()
  } catch (error) {
    if (error?.message?.includes('jwt expired')) {
      next(new ApiError(StatusCodes.GONE, 'Cần gọi refresh token.'))
      return
    }
    next(new ApiError(StatusCodes.UNAUTHORIZED, 'UNAUTHORIZED! (invalid)'))
  }
}

// Cho phép route công khai đọc thông tin user nếu có token hợp lệ, không chặn khách vãng lai
const optionalAuth = async (req, res, next) => {
  const clientAccessToken = extractToken(req)
  if (!clientAccessToken) {
    return next()
  }
  try {
    req.jwtDecoded = await JwtProvider.verifyToken(
      clientAccessToken,
      ENV.ACCESS_TOKEN_SECRET_SIGNATURE
    )
  } catch {
    req.jwtDecoded = null
  }
  next()
}

// Phân quyền RBAC theo vai trò (client | seller | admin)
const requireRoles = (...allowedRoles) => {
  return (req, res, next) => {
    const userRole = req.jwtDecoded?.role
    if (!userRole || !allowedRoles.includes(userRole)) {
      next(
        new ApiError(
          StatusCodes.FORBIDDEN,
          'Bạn không có quyền truy cập tài nguyên này.'
        )
      )
      return
    }
    next()
  }
}

export const authMiddleware = {
  isAuthorized,
  optionalAuth,
  requireRoles
}
