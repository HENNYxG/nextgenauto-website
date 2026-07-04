import { handleBookingsCollection } from '../../server/httpHandler.mjs'

export default function handler(req, res) {
  return handleBookingsCollection(req, res)
}

