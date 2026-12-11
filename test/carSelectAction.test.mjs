import test from 'node:test'
import assert from 'node:assert/strict'
import { carSelectionLabel, translateText } from '../src/lib/i18n.js'

test('car card select action translates', () => {
  assert.equal(translateText('Select vehicle', 'es'), 'Elegir vehículo')
  assert.equal(translateText('Selected', 'es'), 'Seleccionado')
  assert.equal(translateText('Select vehicle', 'nl'), 'Kies voertuig')
  assert.equal(translateText('Selected', 'nl'), 'Geselecteerd')
})

test('unavailable car card copy translates', () => {
  assert.equal(translateText('Unavailable', 'es'), 'No disponible')
  assert.equal(translateText('Unavailable', 'nl'), 'Niet beschikbaar')
  assert.equal(translateText('Contact us on WhatsApp', 'es'), 'Contáctanos por WhatsApp')
  assert.equal(translateText('Contact us on WhatsApp', 'nl'), 'Neem contact met ons op via WhatsApp')
  assert.equal(translateText('Contact us', 'es'), 'Contáctanos')
  assert.equal(translateText('Contact us', 'nl'), 'Neem contact op')
  assert.equal(translateText('Contact', 'es'), 'Contacto')
  assert.equal(translateText('Contact', 'nl'), 'Contact')
  // The contact button's accessible name is its visible label plus this hidden suffix.
  assert.equal(translateText(' on WhatsApp', 'es'), ' por WhatsApp')
  assert.equal(translateText(' on WhatsApp', 'nl'), ' via WhatsApp')
})

test('car card accessible name starts with the visible action in the page language', () => {
  assert.equal(carSelectionLabel('Compact', 'Kia Picanto, Nissan March or similar'), 'Select vehicle: Compact (Kia Picanto, Nissan March or similar)')
  assert.equal(carSelectionLabel('Compact', 'Kia Picanto, Nissan March or similar', 'es'), 'Elegir vehículo: Compacto (Kia Picanto, Nissan March o similar)')
  assert.equal(carSelectionLabel('Mini-Van', 'Kia Carnival or similar', 'nl'), 'Kies voertuig: Minivan (Kia Carnival of vergelijkbaar)')
  // A car saved without similar models has no brackets.
  assert.equal(carSelectionLabel('Compact', '', 'es'), 'Elegir vehículo: Compacto')
  // Brackets in the car name stay with the name.
  assert.equal(carSelectionLabel('Compact (2025)', 'Kia Picanto, Nissan March or similar', 'es'), 'Elegir vehículo: Compact (2025) (Kia Picanto, Nissan March o similar)')
  // The DOM translation pass leaves an already translated name alone.
  for (const locale of ['es', 'nl']) {
    const label = carSelectionLabel('Compact', 'Kia Picanto, Nissan March or similar', locale)
    assert.equal(translateText(label, locale), label)
  }
})

test('booking page main title translates', () => {
  assert.equal(translateText('Book your Aruba car rental', 'es'), 'Reserva tu alquiler de auto en Aruba')
  assert.equal(translateText('Book your Aruba car rental', 'nl'), 'Boek uw autohuur op Aruba')
})

test('trip step chosen car strip translates', () => {
  assert.equal(translateText('Your car', 'es'), 'Tu vehículo')
  assert.equal(translateText('Change car', 'es'), 'Cambiar vehículo')
  assert.equal(translateText('Your car', 'nl'), 'Uw auto')
  assert.equal(translateText('Change car', 'nl'), 'Andere auto kiezen')
})

test('few left badge translates', () => {
  assert.equal(translateText('Only 1 left', 'es'), 'Solo queda 1')
  assert.equal(translateText('Only 2 left', 'nl'), 'Nog maar 2 over')
})
