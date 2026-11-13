import { renderHostedReadyEmail } from './emailTemplates.mjs'

export const renderBookingReceivedCustomerEmail = (booking, settings) => renderHostedReadyEmail('booking-received-customer', booking, settings)
export const renderBookingReceivedTeamEmail = (booking, settings) => renderHostedReadyEmail('booking-received-team', booking, settings)
export const renderBookingConfirmedEmail = (booking, settings) => renderHostedReadyEmail('booking-confirmed', booking, settings)
export const renderBookingRejectedEmail = (booking, settings) => renderHostedReadyEmail('booking-rejected', booking, settings)
export const renderPickupInstructionsEmail = (booking, settings) => renderHostedReadyEmail('airport-pickup', booking, settings)
