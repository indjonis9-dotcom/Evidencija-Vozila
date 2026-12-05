import { useState, useEffect } from 'react'
import { supabase } from './supabaseClient'

export default function AdminFirme() {
  const [firme, setFirme] = useState([])
  const [greska, setGreska] = useState(null)
  const [ucitavam, setUcitavam] = useState(true)
  const [izmena, setIzmena] = useState(null)
  const [forma, setForma] = useState({ naziv: '', kategorija: 'mesecni', broj_mesta: '', napomena: '' })
  const [modalOtvoren, setModalOtvoren] = useState(false)
  const [filterKategorija, setFilterKategorija] = useState('sve')
  const [sortiranje, setSortiranje] = useState('naziv')

  useEffect(() => {
    ucitajFirme()
  }, [])

  const ucitajFirme = async () => {
    setUcitavam(true)
    const { data, error } = await supabase.from('firme').select('*').order('naziv')
    if (error) setGreska(error.message)
    else setFirme(data || [])
    setUcitavam(false)
  }

  const handleIzmeni = (f) => {
    setIzmena(f)
    setModalOtvoren(true)
    setForma({
      naziv: f.naziv,
      kategorija: f.kategorija,
      broj_mesta: f.broj_mesta || '',
      napomena: f.napomena || '',
    })
  }

  const handleSacuvaj = async (e) => {
    e.preventDefault()
    setGreska(null)

    const podaci = {
      naziv: forma.naziv.trim(),
      kategorija: forma.kategorija,
      broj_mesta: forma.kategorija === 'mesecni' && forma.broj_mesta ? parseInt(forma.broj_mesta) : null,
      napomena: forma.napomena.trim() || null,
    }

    let error
    if (izmena) {
      const res = await supabase.from('firme').update(podaci).eq('id', izmena.id)
      error = res.error
    } else {
      const res = await supabase.from('firme').insert({ ...podaci, aktivan: true })
      error = res.error
    }

    if (error) {
      setGreska(error.message)
      return
    }

    setIzmena(null)
    setModalOtvoren(false)
    setForma({ naziv: '', kategorija: 'mesecni', broj_mesta: '', napomena: '' })
    ucitajFirme()
  }

  const handleObrisi = async (f) => {
    if (!confirm(`Obrisati firmu "${f.naziv}"?`)) return
    const { error } = await supabase.from('firme').delete().eq('id', f.id)
    if (error) setGreska(error.message)
    else ucitajFirme()
  }

  if (ucitavam) return <p>Učitavam firme...</p>

  const prikazaneFirme = firme
    .filter(f => filterKategorija === 'sve' || f.kategorija === filterKategorija)
    .sort((a, b) => {
      if (sortiranje === 'kategorija') return (a.kategorija || '').localeCompare(b.kategorija || '', 'sr') || a.naziv.localeCompare(b.naziv, 'sr')
      if (sortiranje === 'mesta') return (b.broj_mesta || 0) - (a.broj_mesta || 0)
      return a.naziv.localeCompare(b.naziv, 'sr')
    })

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 15 }}>
        <h3 style={{ margin: 0 }}>Firme ({prikazaneFirme.length}/{firme.length})</h3>
        <button type="button" onClick={() => {
          setIzmena(null)
          setForma({ naziv: '', kategorija: 'mesecni', broj_mesta: '', napomena: '' })
          setModalOtvoren(true)
        }} style={{ padding: '8px 14px', backgroundColor: '#16a34a', color: 'white', border: 'none', borderRadius: 6 }}>
          ➕ Nova firma
        </button>
      </div>
      {greska && <p style={{ color: 'red' }}>{greska}</p>}

      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 15 }} className="no-print">
        <select value={filterKategorija} onChange={(e) => setFilterKategorija(e.target.value)} style={{ padding: 8 }}>
          <option value="sve">Sve kategorije</option>
          <option value="mesecni">Mesečni</option>
          <option value="dnevni">Dnevni</option>
          <option value="gost">Gost</option>
          <option value="utovar_istovar">Utovar/Istovar</option>
        </select>
        <select value={sortiranje} onChange={(e) => setSortiranje(e.target.value)} style={{ padding: 8 }}>
          <option value="naziv">Sortiraj po nazivu</option>
          <option value="kategorija">Sortiraj po kategoriji</option>
          <option value="mesta">Sortiraj po broju mesta</option>
        </select>
      </div>

      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <thead>
          <tr style={{ backgroundColor: '#eee' }}>
            <th style={{ border: '1px solid #ccc', padding: 6, textAlign: 'left' }}>Naziv</th>
            <th style={{ border: '1px solid #ccc', padding: 6, textAlign: 'left' }}>Kategorija</th>
            <th style={{ border: '1px solid #ccc', padding: 6, textAlign: 'left' }}>Mesta</th>
            <th style={{ border: '1px solid #ccc', padding: 6, textAlign: 'left' }}>Akcije</th>
          </tr>
        </thead>
        <tbody>
          {prikazaneFirme.map((f) => (
            <tr key={f.id}>
              <td style={{ border: '1px solid #ccc', padding: 6 }}>{f.naziv}</td>
              <td style={{ border: '1px solid #ccc', padding: 6 }}>{f.kategorija}</td>
              <td style={{ border: '1px solid #ccc', padding: 6 }}>{f.broj_mesta || '-'}</td>
              <td style={{ border: '1px solid #ccc', padding: 6 }}>
                <button onClick={() => handleIzmeni(f)} style={{ marginRight: 5, padding: '4px 8px' }}>Izmeni</button>
                <button onClick={() => handleObrisi(f)} style={{ padding: '4px 8px', backgroundColor: '#dc2626', color: 'white', border: 'none', borderRadius: 4 }}>Obriši</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {modalOtvoren && (
        <div
          role="dialog"
          aria-modal="true"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setModalOtvoren(false)
          }}
          style={{ position: 'fixed', inset: 0, zIndex: 1000, backgroundColor: 'rgba(0,0,0,0.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}
        >
          <form onSubmit={handleSacuvaj} style={{ width: 'min(560px, 100%)', maxHeight: '90vh', overflowY: 'auto', backgroundColor: 'white', padding: 20, borderRadius: 10, boxShadow: '0 10px 30px rgba(0,0,0,0.25)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 15 }}>
              <h4 style={{ margin: 0 }}>{izmena ? `Izmena: ${izmena.naziv}` : 'Nova firma'}</h4>
              <button type="button" onClick={() => setModalOtvoren(false)} style={{ border: 'none', background: 'transparent', fontSize: 22, cursor: 'pointer' }}>×</button>
            </div>
            <div style={{ display: 'grid', gap: 10 }}>
              <input placeholder="Naziv" value={forma.naziv} onChange={(e) => setForma({ ...forma, naziv: e.target.value })} required style={{ width: '100%', boxSizing: 'border-box', padding: 10 }} />
              <select value={forma.kategorija} onChange={(e) => setForma({ ...forma, kategorija: e.target.value })} style={{ padding: 10 }}>
                <option value="mesecni">Mesečni</option>
                <option value="dnevni">Dnevni</option>
                <option value="gost">Gost</option>
                <option value="utovar_istovar">Utovar/Istovar</option>
              </select>
              {forma.kategorija === 'mesecni' && (
                <input type="number" placeholder="Broj mesta" value={forma.broj_mesta} onChange={(e) => setForma({ ...forma, broj_mesta: e.target.value })} style={{ padding: 10 }} />
              )}
              <input placeholder="Napomena" value={forma.napomena} onChange={(e) => setForma({ ...forma, napomena: e.target.value })} style={{ padding: 10 }} />
              <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 5 }}>
                <button type="button" onClick={() => setModalOtvoren(false)} style={{ padding: '10px 16px' }}>Otkaži</button>
                <button type="submit" style={{ padding: '10px 16px', backgroundColor: '#16a34a', color: 'white', border: 'none', borderRadius: 6 }}>
                  {izmena ? 'Sačuvaj izmenu' : 'Dodaj'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}