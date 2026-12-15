import { ENV } from '~/config/environment'

const extraOrigins = (process.env.CORS_ORIGINS || '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean)

// Danh sách các domain được phép gọi API (CORS whitelist)
export const WHITELIST_DOMAINS = [
  ENV.WEBSITE_DOMAIN_DEVELOPMENT,
  ENV.WEBSITE_DOMAIN_PRODUCTION,
  ...extraOrigins
].filter(Boolean)
