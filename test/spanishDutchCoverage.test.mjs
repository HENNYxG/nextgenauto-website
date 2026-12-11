import assert from 'node:assert/strict'
import test from 'node:test'
import { translatePublicMutations, translateText } from '../src/lib/i18n.js'
import { getSeoHead } from '../src/seo.js'

test('Spanish and Dutch pages tell browsers not to auto-translate them; English pages do not', () => {
  assert.equal(getSeoHead('/es').translate, false)
  assert.equal(getSeoHead('/nl/booking').translate, false)
  assert.equal(getSeoHead('/').translate, true)
})

test('times use the 24-hour clock in Spanish and Dutch', () => {
  assert.equal(translateText('8:00 AM', 'es'), '8:00')
  assert.equal(translateText('5:30 PM', 'es'), '17:30')
  assert.equal(translateText('12:00 AM', 'es'), '0:00')
  assert.equal(translateText('8:00 AM', 'nl'), '08.00')
  assert.equal(translateText('Mon-Sun · 8:00 AM - 5:00 PM · After hours pickup/drop-off available', 'es'), 'Lun–dom · 8:00–17:00 · Recogida/devolución fuera de horario disponible')
})

test('car and add-on names sent by Nomora are translated', () => {
  assert.equal(translateText('SUV 5 Passenger', 'es'), 'SUV de 5 pasajeros')
  assert.equal(translateText('Mini-Van 8 Passenger', 'nl'), 'Minivan voor 8 personen')
  assert.equal(translateText('View SUV 5 Passenger', 'es'), 'Ver SUV de 5 pasajeros')
  assert.equal(translateText('Hyundai Accent, Kia Rio, Honda Fit or similar', 'es'), 'Hyundai Accent, Kia Rio, Honda Fit o similar')
  assert.equal(translateText('Child Seat (Subject To Availability)', 'es'), 'Asiento infantil (sujeto a disponibilidad)')
})

test('booking bar and confirmation pieces are translated', () => {
  assert.equal(translateText('Step 2 of 5', 'es'), 'Paso 2 de 5')
  assert.equal(translateText('Step 2 navigation', 'nl'), 'Navigatie stap 2')
  assert.equal(translateText('We sent a booking REQUEST confirmation to ', 'es'), 'Enviamos un comprobante de la SOLICITUD de reserva a ')
  assert.equal(translateText('Dutch', 'es'), 'Neerlandés')
})

test('Spanish uses tú throughout the booking summary', () => {
  assert.equal(translateText('Your total', 'es'), 'Tu total')
  assert.equal(translateText('Before you send your request', 'es'), 'Antes de enviar tu solicitud')
})

test('a changed label attribute is translated on its own', () => {
  const attributes = { 'aria-label': 'Step 3 navigation' }
  const nav = {
    nodeType: 1,
    getAttribute: (name) => attributes[name],
    setAttribute: (name, value) => { attributes[name] = value },
  }
  const root = { contains: (node) => node === nav }
  translatePublicMutations(root, [{ type: 'attributes', target: nav, attributeName: 'aria-label' }], 'es')
  assert.equal(attributes['aria-label'], 'Navegación del paso 3')
})
