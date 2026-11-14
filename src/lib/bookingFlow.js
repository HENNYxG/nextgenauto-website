export const bookingSteps = ['Dates', 'Pick a car', 'Trip details', 'Add-ons', 'Customer details']

export function driverAgeValidationMessage(value) {
  if (value === '' || value === null || value === undefined) return 'Driver age is required.'
  const age = Number(value)
  if (!Number.isInteger(age) || age > 99) return 'Enter a valid driver age.'
  if (age < 21) return 'Driver must be at least 21 years old.'
  return ''
}
