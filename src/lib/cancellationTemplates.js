export const cancellationCategories = ['Customer requested cancellation', 'Change of travel plans', 'Vehicle unavailable', 'Required information not received', 'Duplicate reservation', 'General cancellation']
export const cancellationTemplateKey = (category) => `Cancellation: ${category}`
const messages = {
  English: [
    'Your reservation has been cancelled as requested. Thank you for letting us know, and we hope to help you on a future visit to Aruba.',
    'Your reservation has been cancelled following the change to your travel plans. Please contact us on WhatsApp at {whatsapp} if you would like help arranging a rental for different dates.',
    'Unfortunately, we’re unable to provide the reserved vehicle for your rental dates and have cancelled this reservation. We’re sorry for the inconvenience. Please contact us on WhatsApp at {whatsapp} to discuss another option.',
    'We have cancelled your reservation because we did not receive the information needed to complete it. If you still need a rental, please contact us on WhatsApp at {whatsapp} so we can review your request.',
    'This duplicate reservation has been cancelled. Your original reservation remains unchanged, and we will continue handling your rental through that booking.',
    'Your reservation has been cancelled. If you have any questions or would like assistance with another rental, please contact us on WhatsApp at {whatsapp} and we’ll be happy to help.',
  ],
  Spanish: [
    'Su reserva ha sido cancelada según lo solicitado. Gracias por avisarnos. Esperamos poder ayudarle en una futura visita a Aruba.',
    'Su reserva ha sido cancelada debido al cambio en sus planes de viaje. Si necesita ayuda para organizar un alquiler en otras fechas, contáctenos por WhatsApp al {whatsapp}.',
    'Lamentablemente, no podemos proporcionar el vehículo reservado para sus fechas de alquiler y hemos cancelado esta reserva. Disculpe las molestias. Contáctenos por WhatsApp al {whatsapp} para consultar otra opción.',
    'Hemos cancelado su reserva porque no recibimos la información necesaria para completarla. Si todavía necesita un vehículo, contáctenos por WhatsApp al {whatsapp} para revisar su solicitud.',
    'Esta reserva duplicada ha sido cancelada. Su reserva original no ha cambiado y seguiremos gestionando su alquiler a través de ella.',
    'Su reserva ha sido cancelada. Si tiene preguntas o necesita ayuda con otro alquiler, contáctenos por WhatsApp al {whatsapp} y con gusto le ayudaremos.',
  ],
  Dutch: [
    'Uw reservering is op uw verzoek geannuleerd. Bedankt dat u het ons heeft laten weten. We helpen u graag bij een volgend bezoek aan Aruba.',
    'Uw reservering is geannuleerd vanwege uw gewijzigde reisplannen. Neem contact met ons op via WhatsApp op {whatsapp} als u hulp wilt bij een huurauto voor andere datums.',
    'Helaas kunnen we het gereserveerde voertuig niet leveren voor uw huurdatums en hebben we deze reservering geannuleerd. Onze excuses voor het ongemak. Neem contact met ons op via WhatsApp op {whatsapp} om een andere optie te bespreken.',
    'We hebben uw reservering geannuleerd omdat we de benodigde informatie niet hebben ontvangen. Heeft u nog een huurauto nodig? Neem contact met ons op via WhatsApp op {whatsapp}, zodat we uw aanvraag kunnen bekijken.',
    'Deze dubbele reservering is geannuleerd. Uw oorspronkelijke reservering blijft ongewijzigd en we blijven uw huur via die boeking afhandelen.',
    'Uw reservering is geannuleerd. Heeft u vragen of wilt u hulp met een andere huurauto? Neem contact met ons op via WhatsApp op {whatsapp}; we helpen u graag.',
  ],
}
export const defaultCancellationTemplates = Object.fromEntries(Object.entries(messages).map(([language, values]) => [language, Object.fromEntries(cancellationCategories.map((category, index) => [cancellationTemplateKey(category), values[index]]))]))
export function cancellationMessage(templates, language, category, settings = {}) {
  const locale = defaultCancellationTemplates[language] ? language : 'English'
  const key = cancellationTemplateKey(category)
  return String(templates?.[locale]?.[key] ?? defaultCancellationTemplates[locale][key] ?? '').replaceAll('{whatsapp}', settings.whatsapp || settings.phone || '+297 742 8545')
}
