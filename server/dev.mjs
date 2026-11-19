import http from 'node:http'
import react from '@vitejs/plugin-react'
import { createServer as createViteServer } from 'vite'
import { handleAdminLogin, handleAdminLogout, handleAdminMessages, handleAdminPassword, handleAdminSession, handleBookingItem, handleBookingsCollection, handleContact, handleSiteData, handleReferralValidation } from './httpHandler.mjs'
import { handleGoogleReviews, localGoogleReviewsService } from './httpHandler.mjs'

const port = Number(process.env.PORT || 5173)
const host = process.env.HOST || '127.0.0.1'
const vite = await createViteServer({
  plugins: [react()],
  server: {
    middlewareMode: true,
    hmr: { port: Number(process.env.HMR_PORT || 24679) },
  },
  appType: 'spa',
})

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || `${host}:${port}`}`)
  if (url.pathname === '/api/google-reviews' || url.pathname === '/api/admin/google-reviews') {
    await handleGoogleReviews(req, res)
    return
  }
  if (url.pathname === '/api/referrals/validate') {
    await handleReferralValidation(req, res)
    return
  }
  if (url.pathname === '/api/bookings') {
    await handleBookingsCollection(req, res)
    return
  }
  if (url.pathname === '/api/contact') {
    await handleContact(req, res)
    return
  }
  if (url.pathname === '/api/admin/login') {
    await handleAdminLogin(req, res)
    return
  }
  if (url.pathname === '/api/admin/logout') {
    await handleAdminLogout(req, res)
    return
  }
  if (url.pathname === '/api/admin/session') {
    await handleAdminSession(req, res)
    return
  }
  if (url.pathname === '/api/admin/password') {
    await handleAdminPassword(req, res)
    return
  }
  if (url.pathname === '/api/admin/messages') {
    await handleAdminMessages(req, res)
    return
  }
  if (url.pathname === '/api/site-data') {
    await handleSiteData(req, res)
    return
  }
  const bookingMatch = url.pathname.match(/^\/api\/bookings\/([^/]+)$/)
  if (bookingMatch) {
    await handleBookingItem(req, res, decodeURIComponent(bookingMatch[1]))
    return
  }
  vite.middlewares(req, res)
})

server.listen(port, host, () => {
  console.log(`Next Gen Auto dev server running at http://${host}:${port}`)
})

// Development also refreshes on startup and daily; missing credentials are a no-op.
const refreshReviews = () => localGoogleReviewsService().sync().catch(() => {})
void refreshReviews()
const reviewTimer = setInterval(refreshReviews, 24 * 60 * 60 * 1000)
reviewTimer.unref()
server.on('close', () => clearInterval(reviewTimer))
