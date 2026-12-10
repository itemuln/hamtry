const titles = {
  message: 'Шинэ мессеж ирлээ',
  inquiry: 'Холбогдох хүсэлт ирлээ',
  publication: 'Таны зар нийтлэгдлээ',
  reminder: 'Уулзалт удахгүй эхэлнэ',
  matching: 'Танд тохирох шинэ зар нийтлэгдлээ',
}

// Нэр, профайл зураг, чатын агуулгыг и-мэйлд оруулахгүй.
export async function sendNotificationEmail(env, event) {
  const sent = await env.DB.prepare("SELECT 1 FROM activity_delivery WHERE event_id=? AND channel='email'")
    .bind(event.id)
    .first()
  if (sent) return
  const origin = new URL(env.APP_ORIGIN)
  if (origin.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(origin.hostname))
    throw Error('Invalid app origin')
  const subject = titles[event.kind]
  const url = new URL('/#notifications', origin).href
  await env.ACTIVITY_EMAIL.send({
    from: env.ACTIVITY_EMAIL_FROM,
    to: event.address,
    subject: `Hamtry · ${subject}`,
    text: `${subject}. Мэдээллээ харах: ${url}\n\nМэдэгдлийн тохиргоогоо Hamtry аппын «Мэдэгдэл» хэсгээс өөрчилнө үү.`,
    html:
      `<h1>${subject}</h1><p>Hamtry аппын «Мэдэгдэл» хэсгээс мэдээллээ шалгана уу.</p>` +
      `<p><a href="${url}">Мэдэгдэл харах</a></p>`,
  })
  await env.DB.prepare("INSERT OR IGNORE INTO activity_delivery(event_id,channel) VALUES (?,'email')")
    .bind(event.id)
    .run()
}
