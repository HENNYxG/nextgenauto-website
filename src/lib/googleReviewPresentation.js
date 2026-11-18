export function googleReviewPresentation(summary, locale = 'en') {
  const language = ['en', 'es', 'nl'].includes(locale) ? locale : 'en'
  const copy = {
    en: { title: 'Read our Google reviews.', reviews: 'Google reviews', rating: 'Google rating', description: 'Read what customers say about clean cars, clear pricing, and easy Aruba pickup.', heading: (count, rating) => `${count} Google reviews. ${rating} stars.` },
    es: { title: 'Lee nuestras reseñas de Google.', reviews: 'Reseñas de Google', rating: 'Valoración en Google', description: 'Lee lo que dicen nuestros clientes sobre los autos limpios, los precios claros y la recogida fácil en Aruba.', heading: (count, rating) => `${count} reseñas de Google. ${rating} estrellas.` },
    nl: { title: 'Lees onze Google-reviews.', reviews: 'Google-reviews', rating: 'Google-beoordeling', description: 'Lees wat klanten zeggen over schone auto’s, duidelijke prijzen en eenvoudig ophalen op Aruba.', heading: (count, rating) => `${count} Google-reviews. ${rating} sterren.` },
  }[language]
  const valid = typeof summary?.rating === 'number' && Number.isFinite(summary.rating) && summary.rating >= 1 && summary.rating <= 5 && Number.isSafeInteger(summary?.count) && summary.count > 0
  if (!valid) return { ...copy, available: false }
  const count = new Intl.NumberFormat(language).format(summary.count)
  const rating = new Intl.NumberFormat(language, { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(summary.rating)
  return { ...copy, available: true, count, ratingValue: rating, title: copy.heading(count, rating) }
}
