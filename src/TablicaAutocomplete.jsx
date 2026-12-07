import { useEffect, useRef, useState } from 'react'
import { supabase } from './supabaseClient'

export default function TablicaAutocomplete({ value, onChange, placeholder, required = false }) {
  const [tablice, setTablice] = useState([])
  const [otvorena, setOtvorena] = useState(false)
  const wrapperRef = useRef(null)

  useEffect(() => {
    async function ucitajTablice() {
      const { data, error } = await supabase
        .from('vozila')
        .select('tablica')
        .order('tablica')

      if (!error) {
        setTablice([...new Set((data || []).map((vozilo) => vozilo.tablica).filter(Boolean))])
      }
    }

    ucitajTablice()
  }, [])

  useEffect(() => {
    function zatvoriSpolja(e) {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setOtvorena(false)
      }
    }

    document.addEventListener('mousedown', zatvoriSpolja)
    return () => document.removeEventListener('mousedown', zatvoriSpolja)
  }, [])

  const tekst = (value || '').toUpperCase()
  const predlozi = tablice
    .filter((tablica) => tablica.includes(tekst))
    .slice(0, 12)

  const izaberi = (tablica) => {
    onChange(tablica)
    setOtvorena(false)
  }

  return (
    <div ref={wrapperRef} style={{ position: 'relative', flex: 1, minWidth: 180 }}>
      <input
        type="text"
        value={value}
        onChange={(e) => {
          onChange(e.target.value.toUpperCase())
          setOtvorena(true)
        }}
        onFocus={() => setOtvorena(true)}
        placeholder={placeholder}
        required={required}
        autoComplete="off"
        style={{
          width: '100%',
          boxSizing: 'border-box',
          padding: '10px 12px',
          fontSize: 18,
          textTransform: 'uppercase',
        }}
      />
      {otvorena && tekst && predlozi.length > 0 && (
        <div
          style={{
            position: 'absolute',
            top: '100%',
            left: 0,
            right: 0,
            zIndex: 1100,
            maxHeight: 240,
            overflowY: 'auto',
            backgroundColor: 'white',
            border: '2px solid #2563eb',
            borderRadius: 6,
            boxShadow: '0 6px 18px rgba(0,0,0,0.18)',
          }}
        >
          {predlozi.map((tablica) => (
            <button
              type="button"
              key={tablica}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => izaberi(tablica)}
              style={{
                display: 'block',
                width: '100%',
                padding: '10px 12px',
                border: 'none',
                borderBottom: '1px solid #e5e7eb',
                backgroundColor: 'white',
                textAlign: 'left',
                fontSize: 18,
                fontWeight: 'bold',
                cursor: 'pointer',
              }}
            >
              {tablica}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
