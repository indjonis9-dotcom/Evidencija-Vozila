import { useState, useEffect, useRef } from 'react'
import { supabase } from './supabaseClient'

export default function PretragaFirmi({ vrednost, onPromena, placeholder = 'Ukucaj naziv firme...' }) {
  const [tekst, setTekst] = useState('')
  const [firme, setFirme] = useState([])
  const [prikaziListu, setPrikaziListu] = useState(false)
  const [izabranaFirma, setIzabranaFirma] = useState(null)
  const [dodajemNovu, setDodajemNovu] = useState(false)
  const wrapperRef = useRef(null)

  // Učitaj sve firme
  useEffect(() => {
    async function ucitaj() {
      const { data, error } = await supabase
        .from('firme')
        .select('id, naziv')
        .eq('aktivan', true)
        .order('naziv')
      if (!error) setFirme(data || [])
    }
    ucitaj()
  }, [])

  // Ako je vrednost promenjena spolja
  useEffect(() => {
    if (!vrednost) {
      setTekst('')
      setIzabranaFirma(null)
    } else {
      const f = firme.find(x => x.id === vrednost)
      if (f) {
        setIzabranaFirma(f)
        setTekst(f.naziv)
      }
    }
  }, [vrednost, firme])

  // Zatvori listu kada klikneš van
  useEffect(() => {
    function handleClickOutside(e) {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setPrikaziListu(false)
        setDodajemNovu(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const filtrirane = tekst.trim()
    ? firme.filter(f => f.naziv.toLowerCase().includes(tekst.toLowerCase()))
    : firme.slice(0, 20)

  const handleIzbor = (firma) => {
    setIzabranaFirma(firma)
    setTekst(firma.naziv)
    setPrikaziListu(false)
    setDodajemNovu(false)
    onPromena(firma.id)
  }

  const handleOcisti = () => {
    setTekst('')
    setIzabranaFirma(null)
    onPromena('')
    setDodajemNovu(false)
  }

  const handleDodajNovu = async () => {
    const naziv = tekst.trim()
    if (!naziv) return

    setDodajemNovu(true)

    const { data, error } = await supabase
      .from('firme')
      .insert({
        naziv: naziv,
        kategorija: 'mesecni',
        aktivan: true,
      })
      .select()
      .single()

    if (error) {
      alert('Greška pri dodavanju firme: ' + error.message)
      setDodajemNovu(false)
      return
    }

    // Osveži listu firmi
    const { data: noveFirme } = await supabase
      .from('firme')
      .select('id, naziv')
      .eq('aktivan', true)
      .order('naziv')
    if (noveFirme) setFirme(noveFirme)

    // Izaberi novu firmu
    setIzabranaFirma(data)
    setTekst(data.naziv)
    setPrikaziListu(false)
    setDodajemNovu(false)
    onPromena(data.id)
  }

  return (
    <div ref={wrapperRef} style={{ position: 'relative' }}>
      <div style={{ display: 'flex', gap: 5 }}>
        <input
          type="text"
          value={tekst}
          onChange={(e) => {
            setTekst(e.target.value)
            setPrikaziListu(true)
            if (izabranaFirma) {
              setIzabranaFirma(null)
              onPromena('')
            }
          }}
          onFocus={() => setPrikaziListu(true)}
          placeholder={placeholder}
          style={{ flex: 1, padding: 8 }}
        />
        {tekst && (
          <button type="button" onClick={handleOcisti} style={{ padding: '8px 12px' }}>
            ✕
          </button>
        )}
      </div>

      {prikaziListu && (
        <div style={{
          position: 'absolute',
          top: '100%',
          left: 0,
          right: 0,
          maxHeight: 300,
          overflowY: 'auto',
          backgroundColor: 'white',
          border: '1px solid #ccc',
          borderRadius: 4,
          boxShadow: '0 2px 8px rgba(0,0,0,0.15)',
          zIndex: 1000,
          marginTop: 2,
        }}>
          {filtrirane.length === 0 ? (
            <div style={{ padding: 10 }}>
              <div style={{ color: '#666', fontStyle: 'italic', marginBottom: 8 }}>
                Nema rezultata za "{tekst}"
              </div>
              {tekst.trim() && (
                <button
                  type="button"
                  onClick={handleDodajNovu}
                  disabled={dodajemNovu}
                  style={{
                    width: '100%',
                    padding: '8px 12px',
                    backgroundColor: '#16a34a',
                    color: 'white',
                    border: 'none',
                    borderRadius: 4,
                    cursor: 'pointer',
                    fontWeight: 'bold',
                  }}
                >
                  {dodajemNovu ? 'Dodajem...' : `➕ Dodaj firmu "${tekst.trim()}"`}
                </button>
              )}
            </div>
          ) : (
            <>
              {filtrirane.map(f => (
                <div
                  key={f.id}
                  onClick={() => handleIzbor(f)}
                  style={{
                    padding: 10,
                    cursor: 'pointer',
                    backgroundColor: izabranaFirma?.id === f.id ? '#e3f2fd' : 'white',
                    borderBottom: '1px solid #eee',
                  }}
                  onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#f5f5f5'}
                  onMouseLeave={(e) => e.currentTarget.style.backgroundColor = izabranaFirma?.id === f.id ? '#e3f2fd' : 'white'}
                >
                  {f.naziv}
                </div>
              ))}
              {tekst.trim() && !filtrirane.some(f => f.naziv.toLowerCase() === tekst.toLowerCase()) && (
                <div style={{ padding: 8, borderTop: '1px solid #eee' }}>
                  <button
                    type="button"
                    onClick={handleDodajNovu}
                    disabled={dodajemNovu}
                    style={{
                      width: '100%',
                      padding: '8px 12px',
                      backgroundColor: '#16a34a',
                      color: 'white',
                      border: 'none',
                      borderRadius: 4,
                      cursor: 'pointer',
                      fontWeight: 'bold',
                    }}
                  >
                    {dodajemNovu ? 'Dodajem...' : `➕ Dodaj novu firmu "${tekst.trim()}"`}
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  )
}