import React, { useEffect, useRef, useState } from 'react'
import { localeFromPath, translateText } from './lib/i18n.js'

const apiKey = import.meta.env.VITE_GOOGLE_PLACES_KEY
let mapsReady

function loadPlaces(language) {
  if (!mapsReady) {
    mapsReady = new Promise((resolve, reject) => {
      const script = document.createElement('script')
      window.nextGenPlacesReady = () => {
        delete window.nextGenPlacesReady
        resolve(window.google.maps.importLibrary('places'))
      }
      script.src = 'https://maps.googleapis.com/maps/api/js?' + new URLSearchParams({
        key: apiKey, language, loading: 'async', callback: 'nextGenPlacesReady', v: 'weekly',
      })
      script.onerror = () => {
        delete window.nextGenPlacesReady
        script.remove()
        mapsReady = undefined
        reject(new Error('Maps unavailable'))
      }
      document.head.append(script)
    })
  }
  return mapsReady
}

export default function AccommodationSearch({ onSelect }) {
  const host = useRef(null)
  const latest = useRef(onSelect)
  latest.current = onSelect
  const [failed, setFailed] = useState(false)
  const language = localeFromPath(window.location.pathname)
  useEffect(() => {
    if (!apiKey) return
    let active = true
    let widget
    let selection = 0
    loadPlaces(language).then(({ PlaceAutocompleteElement }) => {
      if (!active) return
      widget = new PlaceAutocompleteElement({ includedRegionCodes: ['aw'], requestedLanguage: language })
      widget.placeholder = translateText('Search by hotel name or street address', language)
      widget.style.width = '100%'
      widget.addEventListener('gmp-error', () => { if (active) setFailed(true) })
      widget.addEventListener('gmp-select', async ({ placePrediction }) => {
        const request = ++selection
        try {
          const place = placePrediction.toPlace()
          await place.fetchFields({ fields: ['formattedAddress'] })
          if (active && request === selection && place.formattedAddress) {
            latest.current(placePrediction.mainText?.text || '', place.formattedAddress)
            setFailed(false)
          }
        } catch {
          if (active && request === selection) setFailed(true)
        }
      })
      host.current.append(widget)
    }).catch(() => { if (active) setFailed(true) })
    return () => { active = false; widget?.remove() }
  }, [language])
  if (!apiKey) return null
  return <div className="sm:col-span-2 space-y-2">
    <div ref={host} />
    {failed && <p role="status" className="text-sm text-muted-foreground">Search is unavailable. Enter the name and address below.</p>}
  </div>
}
