import test from 'node:test'
import assert from 'node:assert/strict'
import { carSelectionLabel, translateText } from '../src/lib/i18n.js'

test('car card select action translates', () => {
  assert.equal(translateText('Select vehicle', 'es'), 'Elegir vehículo')
  assert.equal(translateText('Selected', 'es'), 'Seleccionado')
  assert.equal(translateText('Select vehicle', 'nl'), 'Kies voertuig')
  assert.equal(translateText('Selected', 'nl'), 'Geselecteerd')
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
