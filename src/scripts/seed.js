/* eslint-disable no-console */
import 'dotenv/config'
import bcrypt from 'bcryptjs'
import { ObjectId } from 'mongodb'
import { connectToDatabase, GET_DB, EXIT_DB } from '~/config/mongodb'

const SEED_CATEGORIES = [
  { slug: 'dien-thoai', name: 'Điện thoại', description: 'iPhone, Samsung, Xiaomi nguyên zin' },
  { slug: 'laptop', name: 'Laptop & PC', description: 'MacBook, ThinkPad, Dell XPS, màn hình' },
  { slug: 'noi-that', name: 'Nội thất', description: 'Bàn làm việc, ghế công thái học, sofa' },
  { slug: 'do-gia-dung', name: 'Đồ gia dụng', description: 'Tủ lạnh, máy giặt, bếp từ, máy lọc khí' },
  { slug: 'may-anh', name: 'Máy ảnh & Âm thanh', description: 'Máy ảnh mirrorless, loa, tai nghe' },
  { slug: 'thoi-trang', name: 'Thời trang', description: 'Áo khoác, giày sneaker, đồng hồ chính hãng' },
  { slug: 'xe-co', name: 'Xe cộ', description: 'Xe máy, xe đạp thể thao, phụ kiện xe' },
  { slug: 'phu-kien', name: 'Phụ kiện số', description: 'iPad, đồng hồ thông minh, bàn phím cơ' }
]

const runSeed = async () => {
  try {
    console.log('1. Connecting to MongoDB for seeding...')
    await connectToDatabase()
    const db = GET_DB()

    const passwordHash = await bcrypt.hash('Remarket@123', 10)
    const now = Date.now()

    // 1. Upsert demo accounts (Admin, Seller, Buyer)
    const demoUsers = [
      {
        email: 'admin@remarket.vn',
        username: 'admin_remarket',
        displayName: 'Quản trị viên Remarket',
        password: passwordHash,
        role: 'admin',
        isActive: true,
        phoneNumber: '0900 111 222',
        avatar: null,
        favorites: [],
        shopProfile: {
          shopName: 'Remarket Official',
          tagline: 'Hệ thống kiểm duyệt Remarket',
          city: 'TP. Hồ Chí Minh',
          address: 'Quận 1, TP. Hồ Chí Minh',
          responseHours: '08:00 – 22:00',
          meetupEnabled: true,
          codEnabled: true,
          returnPolicy: 'Hỗ trợ giải quyết khiếu nại trong 24h.',
          verified: true
        },
        createdAt: now,
        updatedAt: null,
        destroy: false
      },
      {
        email: 'seller@remarket.vn',
        username: 'minhkhoi_tech',
        displayName: 'Minh Khôi Tech',
        password: passwordHash,
        role: 'seller',
        isActive: true,
        phoneNumber: '0909 882 341',
        avatar: null,
        favorites: [],
        shopProfile: {
          shopName: 'Minh Khôi Tech',
          tagline: 'Chuyên đồ công nghệ lướt nguyên bản — Bao test minh bạch',
          city: 'TP. Hồ Chí Minh',
          address: '142 Võ Văn Tần, Phường 6, Quận 3',
          responseHours: '08:30 – 21:30 (Thứ 2 – Chủ nhật)',
          meetupEnabled: true,
          codEnabled: true,
          returnPolicy: 'Bao test trực tiếp và hỗ trợ đổi trả trong 7 ngày nếu phát sinh lỗi kỹ thuật.',
          verified: true
        },
        createdAt: now,
        updatedAt: null,
        destroy: false
      },
      {
        email: 'buyer@remarket.vn',
        username: 'giabao_buyer',
        displayName: 'Nguyễn Gia Bảo',
        password: passwordHash,
        role: 'client',
        isActive: true,
        phoneNumber: '0908 412 889',
        avatar: null,
        favorites: [],
        shopProfile: {
          shopName: '',
          tagline: '',
          city: 'TP. Hồ Chí Minh',
          address: 'Quận 3, TP. Hồ Chí Minh',
          responseHours: '09:00 – 21:00',
          meetupEnabled: true,
          codEnabled: true,
          returnPolicy: '',
          verified: false
        },
        createdAt: now,
        updatedAt: null,
        destroy: false
      }
    ]

    const userMap = {}
    for (const user of demoUsers) {
      const existing = await db.collection('users').findOne({ email: user.email })
      if (existing) {
        userMap[user.role] = existing._id
      } else {
        const inserted = await db.collection('users').insertOne(user)
        userMap[user.role] = inserted.insertedId
      }
    }

    // 2. Seed Categories (idempotent by slug)
    for (const cat of SEED_CATEGORIES) {
      await db.collection('categories').updateOne(
        { slug: cat.slug },
        { $setOnInsert: { ...cat, createdAt: now, _destroy: false } },
        { upsert: true }
      )
    }

    // 3. Seed Listings for demo seller if empty
    const sellerId = userMap.seller
    const buyerId = userMap.client
    const existingCount = await db.collection('listings').countDocuments({ sellerId })

    let seededListings = []
    if (existingCount === 0) {
      const listingsToInsert = [
        {
          sellerId,
          title: 'iPhone 14 Pro 256GB Quốc tế — Pin 92%, nguyên bản',
          description: 'Máy sử dụng cá nhân từ lúc mua mới, luôn dán cường lực và dùng ốp. Mọi chức năng Face ID, camera, loa hoạt động ổn định.',
          price: 16800000,
          originalPrice: 23500000,
          categoryId: 'dien-thoai',
          categoryName: 'Điện thoại',
          condition: 'Như mới 98%',
          images: ['/iphone.png', '/iphone.jpg'],
          location: 'TP. Hồ Chí Minh',
          district: 'Quận 3',
          status: 'PUBLISHED',
          specs: [
            { label: 'Dung lượng', value: '256 GB' },
            { label: 'Tình trạng pin', value: '92%' },
            { label: 'Phụ kiện', value: 'Hộp, cáp sạc zin' }
          ],
          views: 312,
          isFeatured: true,
          createdAt: now - 2 * 3600 * 1000,
          updatedAt: null,
          _destroy: false
        },
        {
          sellerId,
          title: 'Laptop Dell XPS 13 9315 Core i7 / 16GB / 512GB SSD',
          description: 'Máy mỏng nhẹ 1.17kg, màn hình tràn viền sắc nét. Phù hợp làm việc văn phòng và di chuyển thường xuyên.',
          price: 21500000,
          originalPrice: 32000000,
          categoryId: 'laptop',
          categoryName: 'Laptop & PC',
          condition: 'Như mới 99%',
          images: ['/laptop.jpg', '/lapto.png'],
          location: 'Hà Nội',
          district: 'Cầu Giấy',
          status: 'PUBLISHED',
          specs: [
            { label: 'CPU', value: 'Intel Core i7-1250U' },
            { label: 'RAM / SSD', value: '16GB / 512GB NVMe' }
          ],
          views: 245,
          isFeatured: true,
          createdAt: now - 5 * 3600 * 1000,
          updatedAt: null,
          _destroy: false
        },
        {
          sellerId,
          title: 'Máy ảnh Canon EOS M50 Mark II kèm ống kính kit 15-45mm',
          description: 'Ít dùng, số shot dưới 5.000. Ống kính sạch không mốc rễ tre, tặng kèm túi đeo và thẻ nhớ 64GB.',
          price: 10900000,
          originalPrice: 15800000,
          categoryId: 'may-anh',
          categoryName: 'Máy ảnh & Âm thanh',
          condition: 'Đã qua sử dụng',
          images: ['/mayanh.png'],
          location: 'Đà Nẵng',
          district: 'Hải Châu',
          status: 'PUBLISHED',
          specs: [
            { label: 'Số shot', value: '~4.600 shot' },
            { label: 'Ống kính', value: 'EF-M 15-45mm IS STM' }
          ],
          views: 189,
          isFeatured: false,
          createdAt: now - 24 * 3600 * 1000,
          updatedAt: null,
          _destroy: false
        },
        {
          sellerId,
          title: 'Ghế sofa nỉ xám tối giản 3 chỗ ngồi — khung gỗ sồi',
          description: 'Chuyển căn hộ mới nên cần nhượng lại sofa nỉ xám phong cách Bắc Âu, đệm còn rất êm.',
          price: 3400000,
          originalPrice: 6800000,
          categoryId: 'noi-that',
          categoryName: 'Nội thất',
          condition: 'Tốt 90%',
          images: ['/gheni.jpg', '/ghe.png'],
          location: 'TP. Hồ Chí Minh',
          district: 'Bình Thạnh',
          status: 'PUBLISHED',
          specs: [{ label: 'Kích thước', value: '2m1 x 85cm' }],
          views: 156,
          isFeatured: false,
          createdAt: now - 28 * 3600 * 1000,
          updatedAt: null,
          _destroy: false
        },
        {
          sellerId,
          title: 'Đồng hồ Casio G-Shock GA-2100 fullbox chính hãng',
          description: 'Bản mặt bát giác mỏng nhẹ dễ phối đồ, còn hộp thiếc và thẻ bảo hành Anh Khuê.',
          price: 2150000,
          originalPrice: 3400000,
          categoryId: 'thoi-trang',
          categoryName: 'Thời trang',
          condition: 'Như mới 98%',
          images: ['/donghong.png'],
          location: 'TP. Hồ Chí Minh',
          district: 'Quận 1',
          status: 'SOLD',
          specs: [{ label: 'Chống nước', value: '200m' }],
          views: 198,
          isFeatured: false,
          createdAt: now - 5 * 24 * 3600 * 1000,
          updatedAt: null,
          _destroy: false
        }
      ]

      const res = await db.collection('listings').insertMany(listingsToInsert)
      seededListings = Object.values(res.insertedIds).map((id, idx) => ({
        _id: id,
        ...listingsToInsert[idx]
      }))
    } else {
      seededListings = await db.collection('listings').find({ sellerId }).toArray()
    }

    // 4. Seed Orders if empty
    const orderCount = await db.collection('orders').countDocuments({ sellerId })
    if (orderCount === 0 && seededListings.length >= 2) {
      await db.collection('orders').insertMany([
        {
          orderCode: 'ORD-261215-01',
          buyerId,
          sellerId,
          listingId: seededListings[0]._id,
          productTitle: seededListings[0].title,
          productImage: seededListings[0].images[0],
          listedPrice: seededListings[0].price,
          offerPrice: 16300000,
          buyerName: 'Nguyễn Gia Bảo',
          buyerPhone: '0908 412 889',
          deliveryMethod: 'Gặp trực tiếp tại Quận 3',
          note: 'Mình muốn hẹn xem máy lúc 18h tối nay, đúng tình trạng mình chốt ngay.',
          status: 'pending',
          createdAt: now - 3600 * 1000,
          updatedAt: null
        },
        {
          orderCode: 'ORD-261214-08',
          buyerId,
          sellerId,
          listingId: seededListings[1]._id,
          productTitle: seededListings[1].title,
          productImage: seededListings[1].images[0],
          listedPrice: seededListings[1].price,
          offerPrice: 21000000,
          buyerName: 'Nguyễn Gia Bảo',
          buyerPhone: '0908 412 889',
          deliveryMethod: 'Giao hàng nội thành COD',
          note: 'Shop gói chống sốc kỹ giúp mình nhé.',
          status: 'negotiating',
          createdAt: now - 18 * 3600 * 1000,
          updatedAt: null
        },
        {
          orderCode: 'ORD-261210-03',
          buyerId,
          sellerId,
          listingId: (seededListings[4] || seededListings[0])._id,
          productTitle: (seededListings[4] || seededListings[0]).title,
          productImage: (seededListings[4] || seededListings[0]).images[0],
          listedPrice: 2150000,
          offerPrice: 2150000,
          buyerName: 'Nguyễn Gia Bảo',
          buyerPhone: '0908 412 889',
          deliveryMethod: 'Gặp trực tiếp tại Quận 1',
          note: 'Đã nhận hàng và thanh toán chuyển khoản.',
          status: 'completed',
          createdAt: now - 4 * 24 * 3600 * 1000,
          updatedAt: null
        }
      ])
    }

    // 5. Seed Reviews if empty
    const reviewCount = await db.collection('reviews').countDocuments({ sellerId })
    if (reviewCount === 0 && seededListings.length > 0) {
      await db.collection('reviews').insertMany([
        {
          userId: buyerId,
          sellerId,
          listingId: (seededListings[4] || seededListings[0])._id,
          rating: 5,
          comment: 'Sản phẩm đúng như mô tả, còn rất mới. Chủ shop nhiệt tình, giao dịch nhanh gọn.',
          reply: 'Cảm ơn bạn đã tin tưởng ủng hộ Minh Khôi Tech nhé!',
          repliedAt: now - 3 * 24 * 3600 * 1000,
          createdAt: now - 4 * 24 * 3600 * 1000,
          updatedAt: null,
          _destroy: false
        },
        {
          userId: buyerId,
          sellerId,
          listingId: seededListings[0]._id,
          rating: 5,
          comment: 'Tư vấn rõ ràng, cho kiểm tra máy kỹ trước khi chốt.',
          reply: '',
          repliedAt: null,
          createdAt: now - 24 * 3600 * 1000,
          updatedAt: null,
          _destroy: false
        }
      ])
    }

    console.log('Seed completed successfully!')
    console.log('Demo accounts (password: Remarket@123):')
    console.log(' - Admin:  admin@remarket.vn')
    console.log(' - Seller: seller@remarket.vn')
    console.log(' - Buyer:  buyer@remarket.vn')
  } catch (error) {
    console.error('Seed failed:', error)
    process.exitCode = 1
  } finally {
    await EXIT_DB()
  }
}

runSeed()
