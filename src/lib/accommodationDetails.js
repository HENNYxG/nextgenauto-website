const isHotel = (value) => /hotel\/airbnb/i.test(String(value || ''))

export function accommodationDetails(trip = {}) {
  const pickupHotel = isHotel(trip.pickupLocation)
  const returnHotel = isHotel(trip.returnLocation)
  const same = returnHotel && pickupHotel && trip.returnAccommodationSameAsPickup === true
  const pending = returnHotel && !same && trip.returnAccommodationNotKnown === true
  return {
    returnAccommodationSameAsPickup: same,
    returnAccommodationNotKnown: pending,
    returnAccommodationName: !returnHotel || pending ? undefined : String(same ? trip.pickupAccommodationName || '' : trip.returnAccommodationName || '').trim(),
    returnAccommodationAddress: !returnHotel || pending ? undefined : String(same ? trip.pickupAccommodationAddress || '' : trip.returnAccommodationAddress || '').trim(),
  }
}

export function returnAccommodationErrors(trip = {}) {
  if (!isHotel(trip.returnLocation)) return {}
  const details = accommodationDetails(trip)
  if (details.returnAccommodationNotKnown) return {}
  const errors = {}
  if (!details.returnAccommodationName) errors.returnAccommodationName = 'Return Hotel/Airbnb name is required, or select that it is not decided yet.'
  if (!details.returnAccommodationAddress) errors.returnAccommodationAddress = 'Return Hotel/Airbnb address is required, or select that it is not decided yet.'
  if ((details.returnAccommodationName || '').length > 180) errors.returnAccommodationName = 'Return Hotel/Airbnb name must be 180 characters or fewer.'
  if ((details.returnAccommodationAddress || '').length > 240) errors.returnAccommodationAddress = 'Return Hotel/Airbnb address must be 240 characters or fewer.'
  return errors
}
