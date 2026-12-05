import { useState, useEffect } from 'react'
import { supabase } from './supabaseClient'
import PretragaFirmi from './PretragaFirmi'

export default function AdminVozila() {
  const [vozila, setVozila] = useState([])
  const [greska, setGreska] = useState(null)
  const [ucitavam, setUcitavam] = useState(true)
  const [izmena, setIzmena] = useState(null)
  const [forma, setForma] = useState({ tablica: '', firma_id: '', tip_vozila: 'kamion', kategorija: 'mesecni', napomena: '' })
  const [pretraga, setPretraga] = useState('')
  const [modalOtvoren, setModalOtvoren] = useState(false)
  const [filterTip, setFilterTip] = useState('svi')
  const [filterKategorija, setFilterKategorija] = useState('sve')
  const [sortiranje, setSortiranje] = useState('tablica')

  useEffect(() => {
    ucitajVozila()
  }, [])

  const ucitajVozila = async () => {
    setUcitavam(true)
    const { data, error } = await supabase.from('vozila').select('*, firme(naziv)').order('tablica')
    if (error) setGreska(error.message)
    else setVozila(data || [])
    setUcitavam(false)
  }

  const handleIzmeni = (v) => {
    setIzmena(v)
    setModalOtvoren(true)
    setForma({
      tablica: v.tablica,
      firma_id: v.firma_id || '',
      tip_vozila: v.tip_vozila,
      kategorija: v.kategorija,
      napomena: v.napomena || '',
    })
  }

  const handleSacuvaj = async (e) => {
    e.preventDefault()
    setGreska(null)

    const podaci = {
      tablica: forma.tablica.trim().toUpperCase(),
      firma_id: forma.firma_id || null,
      tip_vozila: forma.tip_vozila,
      kategorija: forma.kategorija,
      napomena: forma.napomena.trim() || null,
    }

    let error
    if (izmena) {
      const res = await supabase.from('vozila').update(podaci).eq('id', izmena.id)
      error = res.error
    } else {
      const res = await supabase.from('vozila').insert({ ...podaci, aktivan: true })
      error = res.error
    }

    if (error) {
      setGreska(error.message)
      return
    }

    setIzmena(null)
    setModalOtvoren(false)
    setForma({ tablica: '', firma_id: '', tip_vozila: 'kamion', kategorija: 'mesecni', napomena: '' })
    ucitajVozila()
  }

  const handleObrisi = async (v) => {
    if (!confirm(`Obrisati vozilo "${v.tablica}"?`)) return
    const { error } = await supabase.from('vozila').delete().eq('id', v.id)
    if (error) setGreska(error.message)
    else ucitajVozila()
  }

  if (ucitavam) return <p>Učitavam vozila...</p>

  const filtrirana = vozila
    .filter(v => !pretraga.trim() || v.tablica.toLowerCase().includes(pretraga.toLowerCase()) || (v.firme?.naziv || '').toLowerCase().includes(pretraga.toLowerCase()))
    .filter(v => filterTip === 'svi' || v.tip_vozila === filterTip)
    .filter(v => filterKategorija === 'sve' || v.kategorija === filterKategorija)
    .sort((a, b) => {
      if (sortiranje === 'tip') return (a.tip_vozila || '').localeCompare(b.tip_vozila || '', 'sr') || a.tablica.localeCompare(b.tablica, 'sr')
      if (sortiranje === 'firma') return (a.firme?.naziv || '').localeCompare(b.firme?.naziv || '', 'sr') || a.tablica.localeCompare(b.tablica, 'sr')
      if (sortiranje === 'kategorija') return (a.kategorija || '').localeCompare(b.kategorija || '', 'sr') || a.tablica.localeCompare(b.tablica, 'sr')
      return a.tablica.localeCompare(b.tablica, 'sr')
    })

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 15 }}>
        <h3 style={{ margin: 0 }}>Vozila ({filtrirana.length}/{vozila.length})</h3>
        <button type="button" onClick={() => {
          setIzmena(null)
          setForma({ tablica: '', firma_id: '', tip_vozila: 'kamion', kategorija: 'mesecni', napomena: '' })
          setModalOtvoren(true)
        }} style={{ padding: '8px 14px', backgroundColor: '#16a34a', color: 'white', border: 'none', borderRadius: 6 }}>
          ➕ Novo vozilo
        </button>
      </div>
      {greska && <p style={{ color: 'red' }}>{greska}</p>}
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 10 }}>
        <input
          placeholder="Pretraži po tablici..."
          value={pretraga}
          onChange={(e) => setPretraga(e.target.value)}
          style={{ flex: '1 1 220px', padding: 8 }}
        />
        <select value={filterTip} onChange={(e) => setFilterTip(e.target.value)} style={{ padding: 8 }}>
          <option value="svi">Svi tipovi</option>
          <option value="kamion">Kamion</option>
          <option value="kombi">Kombi</option>
          <option value="putnicko">Putničko</option>
          <option value="autobus">Autobus</option>
        </select>
        <select value={filterKategorija} onChange={(e) => setFilterKategorija(e.target.value)} style={{ padding: 8 }}>
          <option value="sve">Sve kategorije</option>
          <option value="mesecni">Mesečni</option>
          <option value="dnevni">Dnevni</option>
          <option value="gost">Gost</option>
          <option value="utovar_istovar">Utovar/Istovar</option>
        </select>
        <select value={sortiranje} onChange={(e) => setSortiranje(e.target.value)} style={{ padding: 8 }}>
          <option value="tablica">Po tablici</option>
          <option value="tip">Po tipu vozila</option>
          <option value="firma">Po firmi</option>
          <option value="kategorija">Po kategoriji</option>
        </select>
      </div>

      {/* Tabela */}
      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <thead>
          <tr style={{ backgroundColor: '#eee' }}>
            <th style={{ border: '1px solid #ccc', padding: 6, textAlign: 'left' }}>Tablica</th>
            <th style={{ border: '1px solid #ccc', padding: 6, textAlign: 'left' }}>Tip</th>
            <th style={{ border: '1px solid #ccc', padding: 6, textAlign: 'left' }}>Firma</th>
            <th style={{ border: '1px solid #ccc', padding: 6, textAlign: 'left' }}>Kategorija</th>
            <th style={{ border: '1px solid #ccc', padding: 6, textAlign: 'left' }}>Akcije</th>
          </tr>
        </thead>
        <tbody>
          {filtrirana.map((v) => (
            <tr key={v.id}>
              <td style={{ border: '1px solid #ccc', padding: 6 }}><strong>{v.tablica}</strong></td>
              <td style={{ border: '1px solid #ccc', padding: 6 }}>{v.tip_vozila}</td>
              <td style={{ border: '1px solid #ccc', padding: 6 }}>{v.firme?.naziv || '-'}</td>
              <td style={{ border: '1px solid #ccc', padding: 6 }}>{v.kategorija}</td>
              <td style={{ border: '1px solid #ccc', padding: 6 }}>
                <button onClick={() => handleIzmeni(v)} style={{ marginRight: 5, padding: '4px 8px' }}>Izmeni</button>
                <button onClick={() => handleObrisi(v)} style={{ padding: '4px 8px', backgroundColor: '#dc2626', color: 'white', border: 'none', borderRadius: 4 }}>Obriši</button>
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
              <h4 style={{ margin: 0 }}>{izmena ? `Izmena: ${izmena.tablica}` : 'Novo vozilo'}</h4>
              <button type="button" onClick={() => setModalOtvoren(false)} style={{ border: 'none', background: 'transparent', fontSize: 22, cursor: 'pointer' }}>×</button>
            </div>
            <div style={{ display: 'grid', gap: 10 }}>
              <input placeholder="Tablica" value={forma.tablica} onChange={(e) => setForma({ ...forma, tablica: e.target.value })} required style={{ width: '100%', boxSizing: 'border-box', padding: 10 }} />
              <select value={forma.tip_vozila} onChange={(e) => setForma({ ...forma, tip_vozila: e.target.value })} style={{ padding: 10 }}>
                <option value="kamion">Kamion</option>
                <option value="kombi">Kombi</option>
                <option value="putnicko">Putničko</option>
                <option value="autobus">Autobus</option>
              </select>
              <select value={forma.kategorija} onChange={(e) => setForma({ ...forma, kategorija: e.target.value })} style={{ padding: 10 }}>
                <option value="mesecni">Mesečni</option>
                <option value="dnevni">Dnevni</option>
                <option value="gost">Gost</option>
                <option value="utovar_istovar">Utovar/Istovar</option>
              </select>
              <div>
                <label style={{ display: 'block', marginBottom: 5 }}>Firma</label>
                <PretragaFirmi vrednost={forma.firma_id} onPromena={(id) => setForma({ ...forma, firma_id: id })} />
              </div>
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