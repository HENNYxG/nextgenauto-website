import React, { useEffect, useRef, useState } from 'react'
import { localeFromPath } from './lib/i18n.js'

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

export default function AccommodationSearch({ inputComponent: Input, value, onChange, onSelect, id, ...inputProps }) {
  const [query, setQuery] = useState('')
  const [places, setPlaces] = useState([])
  const [highlight, setHighlight] = useState(-1)
  const token = useRef(null)
  const revision = useRef(0)
  const language = localeFromPath(window.location.pathname)
  const listId = id + '-suggestions'

  useEffect(() => () => { revision.current++ }, [])
  useEffect(() => {
    if (!apiKey || query.length < 2) return
    const version = revision.current
    const timer = setTimeout(async () => {
      try {
        const { AutocompleteSuggestion, AutocompleteSessionToken } = await loadPlaces(language)
        if (version !== revision.current) return
        token.current ??= new AutocompleteSessionToken()
        const { suggestions } = await AutocompleteSuggestion.fetchAutocompleteSuggestions({
          input: query, includedRegionCodes: ['aw'], language, sessionToken: token.current,
        })
        if (version === revision.current) setPlaces(suggestions.map(item => item.placePrediction).filter(Boolean))
      } catch {
        // Manual name and address entry stays available when Google is offline.
      }
    }, 250)
    return () => clearTimeout(timer)
  }, [query, language])

  function reset(nextQuery = '') {
    revision.current++
    setPlaces([])
    setHighlight(-1)
    setQuery(nextQuery)
  }

  async function choose(prediction) {
    reset()
    token.current = null
    const version = revision.current
    const name = prediction.mainText.text
    onChange(name)
    try {
      const place = prediction.toPlace()
      await place.fetchFields({ fields: ['formattedAddress'] })
      if (version === revision.current && place.formattedAddress) onSelect(name, place.formattedAddress)
    } catch {
      // The selected name can still be used with a manually entered address.
    }
  }

  function handleKey(event) {
    if (!places.length) return
    if (event.key === 'Escape') reset()
    else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      const direction = event.key === 'ArrowDown' ? 1 : -1
      setHighlight(index => (Math.max(index, direction < 0 ? 0 : -1) + direction + places.length) % places.length)
    } else if (event.key === 'Enter' && highlight >= 0) {
      event.preventDefault()
      choose(places[highlight])
    }
  }

  return <div className="relative">
    <Input {...inputProps} id={id} required maxLength={180} autoComplete="off" className="h-11 rounded-xl"
      role="combobox" aria-autocomplete="list" aria-expanded={places.length > 0}
      aria-controls={places.length ? listId : undefined} aria-activedescendant={highlight >= 0 ? listId + highlight : undefined}
      value={value} onChange={event => { onChange(event.target.value); reset(event.target.value.trim()) }}
      onBlur={() => { if (query) reset(); token.current = null }} onKeyDown={handleKey} />
    {places.length > 0 && <div className="accommodation-suggestions absolute mt-1 w-full rounded-xl border shadow-lg">
      <ul id={listId} role="listbox" aria-labelledby={id}>
        {places.map((place, index) => <li role="option" id={listId + index} key={place.placeId}
          aria-selected={index === highlight} className="cursor-pointer px-3 py-2 text-sm"
          onMouseDown={event => event.preventDefault()} onClick={() => choose(place)}>
          <strong>{place.mainText.text}</strong>
          <span className="block text-muted-foreground">{place.secondaryText?.text}</span>
        </li>)}
      </ul>
      <div translate="no" className="px-3 pb-2 text-xs text-[#5e5e5e]">Google Maps</div>
    </div>}
  </div>
}
