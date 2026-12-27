const rooms = [
  {
    name: 'Саруул', title: 'Цонх томтой тавилгатай өрөө', district: 'Сүхбаатар', area: '11-р хороолол',
    price: 780000, size: '18 м²', location: [106.925, 47.933], conditions: ['furnished', 'non_smoking'],
    description: 'Урагшаа харсан цонхтой, ор болон хувцасны шүүгээтэй. Гал тогоог нэг хүнтэй хувааж хэрэглэнэ.',
  },
  {
    name: 'Билгүүн', title: 'Амьтан зөвшөөрдөг хувийн өрөө', district: 'Хан-Уул', area: '120 мянгат',
    price: 920000, size: '21 м²', location: [106.913, 47.900], conditions: ['pet_friendly', 'furnished'],
    description: 'Жижиг тэжээвэр амьтантай ирж болно. Багтаамжтай шүүгээтэй, автобусны буудалд ойр.',
  },
  {
    name: 'Номин', title: 'Оюутанд тохирох өрөө', district: 'Баянзүрх', area: 'Натур',
    price: 580000, size: '14 м²', location: [106.941, 47.908], conditions: ['desk', 'wifi', 'non_smoking'],
    description: 'Хичээл хийх ширээтэй, интернэт сарын түрээсэнд багтсан. Гал тогоо болон угаалгын өрөө дундынх.',
  },
  {
    name: 'Хулан', title: 'Гэрээс ажиллахад тухтай өрөө', district: 'Баянгол', area: '3-р хороолол',
    price: 1050000, size: '24 м²', location: [106.876, 47.923], conditions: ['desk', 'wifi', 'furnished'],
    description: 'Ажлын ширээ, түшлэгтэй сандал, тогтвортой интернэттэй. Цонх нь байрны дотор тал руу харна.',
  },
  {
    name: 'Тэлмүүн', title: 'Дэнжийн мянгатад нам гүм өрөө', district: 'Чингэлтэй', area: 'Дэнжийн мянгат',
    price: 680000, size: '16 м²', location: [106.903, 47.939], conditions: ['tidy', 'non_smoking'],
    description: 'Удаан хугацаагаар суух нэг хүн хайж байна. Дундын хэсгээ хуваарийн дагуу цэвэрлэдэг.',
  },
]

const roommates = [
  {
    name: 'Марал', title: 'Марал, 21', district: 'Сүхбаатар', area: 'МУИС орчим',
    price: 650000, size: 'Оюутан', conditions: ['non_smoking', 'reading', 'tidy'],
    description: 'МУИС-д сурдаг. Хичээлдээ явган очих боломжтой, орой нам гүм байдаг байр сонирхож байна.',
  },
  {
    name: 'Ананд', title: 'Ананд, 26', district: 'Хан-Уул', area: 'Яармаг',
    price: 950000, size: 'Программ хангамжийн инженер', conditions: ['work_from_home', 'wifi'],
    description: 'Ажлын зарим өдөр гэрээс ажилладаг. Интернэт сайтай байранд нэг хүнтэй хамт түрээслэх сонирхолтой.',
  },
  {
    name: 'Энхжин', title: 'Энхжин, 24', district: 'Баянзүрх', area: 'Офицеруудын ордон орчим',
    price: 750000, size: 'График дизайнер', conditions: ['pet_friendly', 'tidy'],
    description: 'Нэг мууртай. Амьтан зөвшөөрдөг, нийтийн тээвэрт ойр байр хайж байна.',
  },
  {
    name: 'Сондор', title: 'Сондор, 28', district: 'Баянгол', area: 'Төмөр зам',
    price: 820000, size: 'Нягтлан бодогч', conditions: ['non_smoking', 'tidy'],
    description: 'Ажлын өдрүүдэд оффист байдаг. Түрээс, хэрэглээний зардлаа тэнцүү хуваах хамтрагч хайж байна.',
  },
  {
    name: 'Төгөлдөр', title: 'Төгөлдөр, 22', district: 'Чингэлтэй', area: 'Тэнгис орчим',
    price: 550000, size: 'Оюутан', conditions: ['reading', 'wifi'],
    description: 'Хотын төвд хичээллэдэг. Ном унших дуртай, оройн цагаар гэртээ хичээлээ хийдэг.',
  },
]

export async function seedGuestCatalog(db, bucket, images) {
  // D1 багц бүх зарыг хамт үүсгэдэг тул эхний зар нь seed хийгдсэнийг илтгэнэ.
  if (await db.prepare('SELECT id FROM listings WHERE id=? AND demo=1').bind('guest-demo-rooms-1').first()) return

  const now = Date.now()
  const statements = []
  const objects = []
  for (const [kind, listings] of Object.entries({ rooms, roommates })) {
    const { body, mime, width, height } = images[kind]
    for (const [index, listing] of listings.entries()) {
      const id = `guest-demo-${kind}-${index + 1}`
      const owner = `${id}-owner`
      const room = `${id}-space`
      const available = new Date(now + index * 7 * 86400000).toISOString().slice(0, 10)
      const [longitude, latitude] = listing.location ?? [null, null]
      statements.push(
        db.prepare(`
          INSERT INTO user (id, name, email, createdAt, updatedAt)
          VALUES (?, ?, ?, datetime('now'), datetime('now')) ON CONFLICT(id) DO NOTHING
        `).bind(owner, listing.name, `${owner}@hamtry.invalid`),
        db.prepare(`
          INSERT INTO listings
            (id, owner_id, kind, status, title, description, district, area, price, size,
             available, longitude, latitude, conditions, demo, created_at, updated_at,
             bills, deposit, property_type, furnishing, preferred_gender, stay_length)
          VALUES (?, ?, ?, 'published', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(id) DO NOTHING
        `).bind(id, owner, kind, `${listing.title} · Демо`, `${listing.description} Зураг, мэдээлэл нь жишээ.`,
          listing.district, listing.area, listing.price, listing.size, available, longitude, latitude,
          JSON.stringify(listing.conditions), now, now,
          kind === 'rooms' ? (index % 2 ? 'Тусдаа төлнө' : 'Түрээсэнд багтсан') : '',
          kind === 'rooms' ? `${listing.price.toLocaleString('mn-MN')} ₮` : '',
          kind === 'rooms' ? 'Орон сууц' : '',
          kind === 'rooms' ? (listing.conditions.includes('furnished') ? 'Тавилгатай' : 'Хэсэгчлэн тавилгатай') : '',
          kind === 'rooms' ? 'Хүйс харгалзахгүй' : '', kind === 'rooms' ? '6–12 сар' : ''),
        db.prepare(`
          INSERT INTO rooms (id, listing_id, name, position)
          VALUES (?, ?, ?, 0) ON CONFLICT(id) DO NOTHING
        `).bind(room, id, kind === 'rooms' ? 'Хувийн өрөө' : 'Танилцуулга'),
      )
      const variants = kind === 'rooms' ? ['detail', 'card', 'map'] : ['card']
      for (const variant of variants) {
        const photo = `${id}-${variant}`
        const key = `guest-demo/${photo}`
        objects.push({ key, body, mime })
        statements.push(db.prepare(`
          INSERT INTO photos
            (id, listing_id, room_id, owner_id, object_key, variant, mime, bytes, width, height,
             caption, position, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Жишээ зураг', 0, ?)
          ON CONFLICT(id) DO NOTHING
        `).bind(photo, id, room, owner, key, variant, mime, body.byteLength, width, height, now))
      }
    }
  }

  // R2 амжилттай хадгалсны дараа л D1-д зарыг нийтэлнэ. Дахин ажиллахад ижил түлхүүр ашиглана.
  for (const { key, body, mime } of objects) {
    await bucket.put(key, body, { httpMetadata: { contentType: mime } })
  }
  await db.batch(statements)
}
