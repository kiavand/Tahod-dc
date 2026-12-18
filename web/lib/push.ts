import webpush from 'web-push'

let configured = false

export function configurePush() {
  if (configured) return true
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY
  const priv = process.env.VAPID_PRIVATE_KEY
  const subject = process.env.SITE_URL
  if (!pub || !priv || !subject) return false
  webpush.setVapidDetails(subject, pub, priv)
  configured = true
  return true
}

export type Sub = { id: string; endpoint: string; p256dh: string; auth: string }

export function sendPush(sub: Sub, payload: object, ttl = 3600) {
  return webpush.sendNotification(
    { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
    JSON.stringify(payload),
    { TTL: ttl, urgency: 'high' }
  )
}
