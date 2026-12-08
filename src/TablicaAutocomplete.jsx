import { useEffect, useRef, useState } from 'react'
import { supabase } from './supabaseClient'
import { kljucZaPoredjenjeTablice, ocistiTablicu } from './tablicaHelper'

export default function TablicaAutocomplete({ value, onChange, placeholder, required = false }) {
  const [tablice, setTablice] = useState([])
  const [otvorena, setOtvorena] = useState(false)
  const [potvrdjenRazlicitUnos, setPotvrdjenRazlicitUnos] = useState(null)
  const wrapperRef = useRef(null)
  const inputRef = useRef(null)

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

  const tekst = kljucZaPoredjenjeTablice(value)
  const unetaTablica = ocistiTablicu(value)
  const predlozi = tablice
    .filter((tablica) => kljucZaPoredjenjeTablice(tablica).includes(tekst))
    .slice(0, 12)
  const varijante = tekst.length >= 5
    ? tablice.filter((tablica) => (
      kljucZaPoredjenjeTablice(tablica) === tekst &&
      ocistiTablicu(tablica) !== unetaTablica
    ))
    : []
  const zahtevaPotvrdu = varijante.length > 0 && potvrdjenRazlicitUnos !== unetaTablica

  useEffect(() => {
    inputRef.current?.setCustomValidity(
      zahtevaPotvrdu
        ? 'Izaberite postojeću tablicu ili potvrdite da je ovo drugo vozilo.'
        : '',
    )
  }, [zahtevaPotvrdu])

  const izaberi = (tablica) => {
    onChange(tablica)
    setPotvrdjenRazlicitUnos(ocistiTablicu(tablica))
    setOtvorena(false)
  }

  return (
    <div ref={wrapperRef} style={{ position: 'relative', flex: 1, minWidth: 180 }}>
      <input
        ref={inputRef}
        type="text"
        value={value}
        onChange={(e) => {
          onChange(e.target.value)
          setPotvrdjenRazlicitUnos(null)
          setOtvorena(true)
        }}
        onFocus={() => setOtvorena(true)}
        placeholder={placeholder}
        required={required}
        aria-invalid={zahtevaPotvrdu}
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
          {zahtevaPotvrdu && (
            <div role="status" style={{ padding: 10, backgroundColor: '#fffbeb', borderBottom: '1px solid #e5e7eb' }}>
              <strong>Da li je ovo isto vozilo?</strong>
              <p style={{ margin: '4px 0 8px', fontSize: 13 }}>
                Izaberite postojeću tablicu ako se razlikuje samo po slovima Č, Ć, C, Ž, Z, Đ ili D.
              </p>
            </div>
          )}
          {(zahtevaPotvrdu ? varijante : predlozi).map((tablica) => (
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
          {zahtevaPotvrdu && (
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                setPotvrdjenRazlicitUnos(unetaTablica)
                setOtvorena(false)
              }}
              style={{ margin: 8, padding: '8px 10px', cursor: 'pointer' }}
            >
              Nije isto vozilo — zadrži unos
            </button>
          )}
        </div>
      )}
    </div>
  )
}
