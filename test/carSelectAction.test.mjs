import test from 'node:test'
import assert from 'node:assert/strict'
import { translateText } from '../src/lib/i18n.js'

test('car card select action and its accessible name translate', () => {
  assert.equal(translateText('Select vehicle', 'es'), 'Elegir vehículo')
  assert.equal(translateText('Selected', 'es'), 'Seleccionado')
  assert.equal(translateText('Select vehicle', 'nl'), 'Kies voertuig')
  assert.equal(translateText('Selected', 'nl'), 'Geselecteerd')
  // The card's accessible name starts with the visible action wording.
  assert.equal(
    translateText('Select vehicle: Compact (Kia Picanto, Nissan March or similar)', 'es'),
    'Elegir vehículo: Compacto (Kia Picanto, Nissan March o similar)',
  )
  assert.equal(
    translateText('Select vehicle: Mini-Van (Kia Carnival or similar)', 'nl'),
    'Kies voertuig: Minivan (Kia Carnival of vergelijkbaar)',
  )
  // A car saved without similar models has no parentheses in its name.
  assert.equal(translateText('Select vehicle: Compact', 'es'), 'Elegir vehículo: Compacto')
  assert.equal(translateText('Select vehicle: Compact', 'nl'), 'Kies voertuig: Compact')
  // Rendering already translates the name; the DOM pass must leave it alone.
  for (const locale of ['es', 'nl']) {
    const once = translateText('Select vehicle: Compact (Kia Picanto or similar)', locale)
    assert.equal(translateText(once, locale), once)
  }
})
