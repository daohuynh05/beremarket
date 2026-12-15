# Remarket Backend API (`beremarket`)

Máy chủ REST API & WebSocket Realtime cho nền tảng mua bán đồ cũ **Remarket**, xây dựng trên **Node.js, Express, MongoDB và Socket.IO** với phân quyền RBAC đầy đủ (`client`, `seller`, `admin`).

---

## Tính năng & Nhóm API (`/v1`)

| Nhóm | Endpoint chính | Quyền truy cập |
| :--- | :--- | :--- |
| **Health** | `GET /v1/status` | Công khai |
| **Auth & Users** | `POST /v1/users/register`, `POST /v1/users/login`, `DELETE /v1/users/logout`, `GET /v1/users/refresh_token`, `GET /v1/users/me`, `PUT /v1/users/update`, `/v1/users/favorites` | Công khai / Đã đăng nhập |
| **Marketplace Listings** | `GET /v1/listings/search`, `GET /v1/listings/:id` | Công khai (`optionalAuth`) |
| **Seller Listings** | `GET /v1/listings/me`, `POST /v1/listings`, `PUT /v1/listings/:id`, `PATCH /v1/listings/:id/status`, `DELETE /v1/listings/:id` | `seller`, `admin` (chủ sở hữu) |
| **Orders / Yêu cầu mua** | `POST /v1/orders`, `GET /v1/orders/me` | Đã đăng nhập (chặn tự mua) |
| **Seller Center** | `POST /v1/seller/activate`, `GET /v1/seller/dashboard`, `GET /v1/seller/orders`, `PATCH /v1/seller/orders/:id/status`, `GET /v1/seller/reviews`, `POST /v1/seller/reviews/:id/reply`, `GET/PUT /v1/seller/profile` | `seller`, `admin` |
| **Realtime Chat** | `GET /v1/messages/conversations`, `POST /v1/messages/find-or-create`, `GET /v1/messages/:otherUserId`, `PATCH /v1/messages/read/:otherUserId`, `POST /v1/messages` + **Socket.IO** (`newMessage`, `typing`, `stopTyping`, `messagesRead`) | Đã đăng nhập |
| **Admin** | `GET /v1/users/all`, `GET /v1/dashboard/stats` | Chỉ `admin` |

---

## Bảo mật & Phân quyền đã áp dụng

- **Xác thực JWT kép:** Hỗ trợ cả HttpOnly Cookie và `Authorization: Bearer <token>`, thu hồi `refreshToken` trong MongoDB khi đăng xuất.
- **RBAC chặt chẽ:** Middleware `authMiddleware.requireRoles(...)` tách bạch 3 vai trò `client`, `seller`, `admin` và kiểm tra quyền sở hữu tài nguyên (`sellerId === req.jwtDecoded._id`).
- **Chống rò rỉ dữ liệu & Mass Assignment:** `sanitizeUser()` loại bỏ tuyệt đối `password`, `refreshToken`, `verifyToken` trên mọi response; khóa chặt `INVALID_UPDATE_FIELDS` chống leo thang quyền.
- **Bảo mật Socket.IO:** Xác thực JWT khi handshake, chỉ cho phép socket tham gia room cá nhân (`socket.user._id`), loại bỏ hoàn toàn lỗi nghe lén phòng chat.
- **Chống ReDoS & Inject:** Escape ký tự đặc biệt trong `$regex`, whitelist trường `sortBy`, kiểm tra `ObjectId.isValid` trước khi truy vấn.

---

## Hướng dẫn chạy Local & Seed Database

### 1. Cài đặt dependencies
```bash
npm install
```

### 2. Tạo file `.env`
Sao chép từ [.env.example](./.env.example) và điền chuỗi `MONGO_DB` (MongoDB Atlas hoặc local):
```env
MONGO_DB=mongodb+srv://<user>:<password>@<cluster>.mongodb.net/
DB_NAME=remarket_db
LOCAL_DEV_APP_HOST=localhost
LOCAL_DEV_APP_PORT=8017
BUILD_MODE=dev
WEBSITE_DOMAIN_DEVELOPMENT=http://localhost:5173
WEBSITE_DOMAIN_PRODUCTION=https://<your-vercel-app>.vercel.app
ACCESS_TOKEN_SECRET_SIGNATURE=<random_secret_32+_chars>
ACCESS_TOKEN_LIFE=2h
REFRESH_TOKEN_SECRET_SIGNATURE=<random_secret_32+_chars>
REFRESH_TOKEN_LIFE=14d
```

### 3. Seed dữ liệu mẫu (idempotent — chạy lại không trùng)
```bash
npm run seed
```
Tạo sẵn 8 danh mục, 5 tin đăng, 3 đơn hàng, 2 đánh giá và 3 tài khoản demo (mật khẩu chung `Remarket@123`):
- **Admin:** `admin@remarket.vn`
- **Seller:** `seller@remarket.vn`
- **Buyer:** `buyer@remarket.vn`

### 4. Chạy server
```bash
npm run dev
```

---

## Deploy Production (Render / Railway / Docker)

- **Render Blueprint:** Đã cấu hình sẵn [render.yaml](./render.yaml) (Node 20, healthcheck `/v1/status`, tự sinh JWT secrets).
- **Docker:** Đã cấu hình multi-stage [Dockerfile](./Dockerfile) chạy non-root user `node` cho Railway/Fly.io/VPS.
- **CI/CD:** [.github/workflows/ci-cd.yml](./.github/workflows/ci-cd.yml) tự động compile Babel, kiểm tra cú pháp entrypoint và trigger `RENDER_DEPLOY_HOOK_URL` khi push lên `master`/`main`.
