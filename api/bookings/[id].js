import { handleBookingItem } from '../../server/httpHandler.mjs'

export default function handler(req, res) {
  return handleBookingItem(req, res, req.query.id)
}

