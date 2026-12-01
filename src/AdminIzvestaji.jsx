import { useState } from 'react'
import { supabase } from './supabaseClient'
import PretragaFirmi from './PretragaFirmi'
import EmailForma from './EmailForma'

export default function AdminIzvestaji() {
  const [tab, setTab] = useState('dnevni')

  return (
    <div>
      <h3>📊 Izveštaji</h3>

      <div style={{ display: 'flex', gap: 8, marginBottom: 20, flexWrap: 'wrap' }} className="no-print">
        <button onClick={() => setTab('dnevni')} style={tabStyle(tab === 'dnevni')}>Dnevni</button>
        <button onClick={() => setTab('firme')} style={tabStyle(tab === 'firme')}>Po firmama</button>
        <button onClick={() => setTab('vozila')} style={tabStyle(tab === 'vozila')}>Po vozilima</button>
        <button onClick={() => setTab('mesecni')} style={tabStyle(tab === 'mesecni')}>Mesečni</button>
      </div>

      {tab === 'dnevni' && <DnevniIzvestaj />}
      {tab === 'firme' && <FirmeIzvestaj />}
      {tab === 'vozila' && <VozilaIzvestaj />}
      {tab === 'mesecni' && <MesecniIzvestaj />}
    </div>
  )
}

function tabStyle(aktivan) {
  return {
    padding: '8px 16px',
    backgroundColor: aktivan ? '#2563eb' : '#eee',
    color: aktivan ? 'white' : 'black',
    border: 'none',
    borderRadius: 6,
    cursor: 'pointer',
    fontWeight: aktivan ? 'bold' : 'normal',
  }
}

// ============ DNEVNI ============
function DnevniIzvestaj() {
  const [datum, setDatum] = useState(() => new Date().toISOString().slice(0, 10))
  const [unosi, setUnosi] = useState([])
  const [greska, setGreska] = useState(null)
  const [ucitavam, setUcitavam] = useState(false)
  const [filterTip, setFilterTip] = useState('svi')
  const [filterFirma, setFilterFirma] = useState('')

  const handleUcitaj = async () => {
    setGreska(null)
    setUcitavam(true)
    setUnosi([])
    try {
      const pocetak = `${datum}T00:00:00`
      const kraj = new Date(new Date(datum).getTime() + 24 * 60 * 60 * 1000).toISOString()

      let query = supabase
        .from('evidencija')
        .select('*, firme(naziv), korisnici(ime)')
        .gte('vreme', pocetak)
        .lt('vreme', kraj)
        .order('vreme', { ascending: true })

      if (filterTip !== 'svi') query = query.eq('tip_unosa', filterTip)
      if (filterFirma) query = query.eq('firma_id', filterFirma)

      const { data, error } = await query
      if (error) throw error
      setUnosi(data || [])
    } catch (e) {
      setGreska(e.message)
    }
    setUcitavam(false)
  }

  const handleStampa = () => window.print()

  const pripremiTekst = () => {
    if (unosi.length === 0) return ''
    return unosi.map(u =>
      `${new Date(u.vreme).toLocaleTimeString('sr-RS')} | ${u.tip_unosa} | ${u.tablica} | ${u.tip_vozila} | ${u.firme?.naziv || '-'} | ${u.korisnici?.ime || '-'}`
    ).join('\n')
  }

  return (
    <div>
      <div style={{ marginBottom: 20, display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }} className="no-print">
        <label><strong>Datum:</strong></label>
        <input type="date" value={datum} onChange={(e) => setDatum(e.target.value)} style={{ padding: 8 }} />
        <label><strong>Tip:</strong></label>
        <select value={filterTip} onChange={(e) => setFilterTip(e.target.value)} style={{ padding: 8 }}>
          <option value="svi">Svi</option>
          <option value="popis">Popis</option>
          <option value="ulaz">Ulaz</option>
          <option value="izlaz">Izlaz</option>
        </select>
        <button onClick={handleUcitaj} disabled={ucitavam} style={{ padding: '10px 20px', backgroundColor: '#2563eb', color: 'white', border: 'none', borderRadius: 6, cursor: 'pointer' }}>
          {ucitavam ? 'Učitavam...' : 'Prikaži'}
        </button>
      </div>

      <div style={{ marginBottom: 20 }} className="no-print">
        <label><strong>Firma (opciono):</strong></label>
        <div style={{ marginTop: 4 }}>
          <PretragaFirmi vrednost={filterFirma} onPromena={setFilterFirma} placeholder="Sve firme — ili ukucaj naziv..." />
        </div>
      </div>

      {greska && <p style={{ color: 'red' }}>{greska}</p>}
      {unosi.length > 0 && (
        <>
          <p><strong>Ukupno:</strong> {unosi.length}</p>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ backgroundColor: '#eee' }}>
                <th style={th}>Vreme</th>
                <th style={th}>Tip</th>
                <th style={th}>Tablica</th>
                <th style={th}>Tip vozila</th>
                <th style={th}>Firma</th>
                <th style={th}>Portir</th>
              </tr>
            </thead>
            <tbody>
              {unosi.map((u) => (
                <tr key={u.id}>
                  <td style={td}>{new Date(u.vreme).toLocaleTimeString('sr-RS')}</td>
                  <td style={td}><span style={{ color: u.tip_unosa === 'popis' ? '#2563eb' : u.tip_unosa === 'ulaz' ? '#16a34a' : '#dc2626', fontWeight: 'bold' }}>{u.tip_unosa}</span></td>
                  <td style={td}><strong>{u.tablica}</strong></td>
                  <td style={td}>{u.tip_vozila}</td>
                  <td style={td}>{u.firme?.naziv || '-'}</td>
                  <td style={td}>{u.korisnici?.ime || '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div style={{ marginTop: 20, display: 'flex', gap: 10 }} className="no-print">
            <button onClick={handleStampa} style={{ padding: '10px 20px', backgroundColor: '#2563eb', color: 'white', border: 'none', borderRadius: 6, cursor: 'pointer' }}>
              🖨️ Štampaj
            </button>
          </div>

          <EmailForma
            subject={`Dnevni izveštaj — ${datum}`}
            sadrzaj={`Dnevni izveštaj za ${datum}\n\n${pripremiTekst()}`}
          />
        </>
      )}
      {!ucitavam && unosi.length === 0 && !greska && <p style={{ color: '#666' }}>Klikni „Prikaži".</p>}
    </div>
  )
}

// ============ PO FIRMAMA ============
function FirmeIzvestaj() {
  const [mesec, setMesec] = useState(() => {
    const d = new Date()
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
  })
  const [podaci, setPodaci] = useState([])
  const [greska, setGreska] = useState(null)
  const [ucitavam, setUcitavam] = useState(false)
  const [filterFirma, setFilterFirma] = useState('')

  const handleUcitaj = async () => {
    setGreska(null)
    setUcitavam(true)
    setPodaci([])
    try {
      const [godina, m] = mesec.split('-').map(Number)
      const pocetak = new Date(godina, m - 1, 1).toISOString()
      const kraj = new Date(godina, m, 1).toISOString()

      let firmeQuery = supabase.from('firme').select('id, naziv, kategorija, broj_mesta').order('naziv')
      if (filterFirma) firmeQuery = firmeQuery.eq('id', filterFirma)

      const { data: firme, error: errF } = await firmeQuery
      if (errF) throw errF

      const { data: evidencija, error: errE } = await supabase
        .from('evidencija')
        .select('firma_id, tip_unosa, tip_vozila, tablica')
        .gte('vreme', pocetak)
        .lt('vreme', kraj)
      if (errE) throw errE

      const rezultat = (firme || []).map(f => {
        const vozila = (evidencija || []).filter(e => e.firma_id === f.id)
        const popis = vozila.filter(e => e.tip_unosa === 'popis')
        const ulaz = vozila.filter(e => e.tip_unosa === 'ulaz').length
        const izlaz = vozila.filter(e => e.tip_unosa === 'izlaz').length
        const jedinstveneTablice = new Set(popis.map(e => e.tablica)).size
        const mestaVozila = new Set(popis.filter(e => ['kamion', 'kombi', 'autobus'].includes(e.tip_vozila)).map(e => e.tablica)).size
        const prekoracenje = f.broj_mesta ? Math.max(0, mestaVozila - f.broj_mesta) : 0

        return {
          naziv: f.naziv,
          kategorija: f.kategorija,
          broj_mesta: f.broj_mesta,
          popis: popis.length,
          jedinstvene: jedinstveneTablice,
          mesta_vozila: mestaVozila,
          prekoracenje,
          ulaz,
          izlaz,
        }
      }).filter(r => r.popis > 0 || r.ulaz > 0 || r.izlaz > 0)

      setPodaci(rezultat)
    } catch (e) {
      setGreska(e.message)
    }
    setUcitavam(false)
  }

  const handleStampa = () => window.print()

  const pripremiTekst = () => {
    if (podaci.length === 0) return ''
    return podaci.map(p =>
      `${p.naziv} | kat: ${p.kategorija} | mesta: ${p.broj_mesta || '-'} | popis: ${p.popis} | jedinstv: ${p.jedinstvene} | mesta vozila: ${p.mesta_vozila} | prekorač: ${p.prekoracenje} | ulaz: ${p.ulaz} | izlaz: ${p.izlaz}`
    ).join('\n')
  }

  return (
    <div>
      <div style={{ marginBottom: 20, display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }} className="no-print">
        <label><strong>Mesec:</strong></label>
        <input type="month" value={mesec} onChange={(e) => setMesec(e.target.value)} style={{ padding: 8 }} />
        <button onClick={handleUcitaj} disabled={ucitavam} style={{ padding: '10px 20px', backgroundColor: '#2563eb', color: 'white', border: 'none', borderRadius: 6, cursor: 'pointer' }}>
          {ucitavam ? 'Učitavam...' : 'Prikaži'}
        </button>
      </div>

      <div style={{ marginBottom: 20 }} className="no-print">
        <label><strong>Firma (opciono):</strong></label>
        <div style={{ marginTop: 4 }}>
          <PretragaFirmi vrednost={filterFirma} onPromena={setFilterFirma} placeholder="Sve firme — ili ukucaj naziv..." />
        </div>
      </div>

      {greska && <p style={{ color: 'red' }}>{greska}</p>}

      {podaci.length > 0 && (
        <>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ backgroundColor: '#eee' }}>
                <th style={th}>Firma</th>
                <th style={th}>Kat.</th>
                <th style={th}>Mesta</th>
                <th style={th}>Popis</th>
                <th style={th}>Jedinstv.</th>
                <th style={th}>Mesta vozila</th>
                <th style={th}>Prekorač.</th>
                <th style={th}>Ulaz</th>
                <th style={th}>Izlaz</th>
              </tr>
            </thead>
            <tbody>
              {podaci.map((p, i) => (
                <tr key={i}>
                  <td style={td}><strong>{p.naziv}</strong></td>
                  <td style={td}>{p.kategorija}</td>
                  <td style={td}>{p.broj_mesta || '-'}</td>
                  <td style={td}>{p.popis}</td>
                  <td style={td}>{p.jedinstvene}</td>
                  <td style={td}>{p.mesta_vozila}</td>
                  <td style={{ ...td, color: p.prekoracenje > 0 ? 'red' : 'inherit', fontWeight: p.prekoracenje > 0 ? 'bold' : 'normal' }}>{p.prekoracenje}</td>
                  <td style={td}>{p.ulaz}</td>
                  <td style={td}>{p.izlaz}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div style={{ marginTop: 20, display: 'flex', gap: 10 }} className="no-print">
            <button onClick={handleStampa} style={{ padding: '10px 20px', backgroundColor: '#2563eb', color: 'white', border: 'none', borderRadius: 6, cursor: 'pointer' }}>
              🖨️ Štampaj
            </button>
          </div>

          <EmailForma
            subject={`Izveštaj po firmama — ${mesec}`}
            sadrzaj={`Izveštaj po firmama za ${mesec}\n\n${pripremiTekst()}`}
          />
        </>
      )}
      {!ucitavam && podaci.length === 0 && !greska && <p style={{ color: '#666' }}>Nema podataka. Klikni „Prikaži".</p>}
    </div>
  )
}

// ============ PO VOZILIMA ============
function VozilaIzvestaj() {
  const [odDatuma, setOdDatuma] = useState(() => {
    const d = new Date()
    d.setMonth(d.getMonth() - 1)
    return d.toISOString().slice(0, 10)
  })
  const [doDatuma, setDoDatuma] = useState(() => new Date().toISOString().slice(0, 10))
  const [podaci, setPodaci] = useState([])
  const [greska, setGreska] = useState(null)
  const [ucitavam, setUcitavam] = useState(false)
  const [pretraga, setPretraga] = useState('')
  const [filterFirma, setFilterFirma] = useState('')

  const handleUcitaj = async () => {
    setGreska(null)
    setUcitavam(true)
    setPodaci([])
    try {
      const pocetak = `${odDatuma}T00:00:00`
      const kraj = new Date(new Date(doDatuma).getTime() + 24 * 60 * 60 * 1000).toISOString()

      let query = supabase
        .from('evidencija')
        .select('tablica, tip_vozila, firma_id, vreme, firme(naziv)')
        .gte('vreme', pocetak)
        .lt('vreme', kraj)
        .order('vreme', { ascending: false })

      if (filterFirma) query = query.eq('firma_id', filterFirma)

      const { data, error } = await query
      if (error) throw error

      const mapa = {}
      for (const e of (data || [])) {
        if (!mapa[e.tablica]) {
          mapa[e.tablica] = {
            tablica: e.tablica,
            tip_vozila: e.tip_vozila,
            firma: e.firme?.naziv || '-',
            broj: 0,
            poslednji: e.vreme,
          }
        }
        mapa[e.tablica].broj++
        if (new Date(e.vreme) > new Date(mapa[e.tablica].poslednji)) {
          mapa[e.tablica].poslednji = e.vreme
        }
      }

      setPodaci(Object.values(mapa).sort((a, b) => b.broj - a.broj))
    } catch (e) {
      setGreska(e.message)
    }
    setUcitavam(false)
  }

  const filtrirano = pretraga.trim()
    ? podaci.filter(p => p.tablica.toLowerCase().includes(pretraga.toLowerCase()) || p.firma.toLowerCase().includes(pretraga.toLowerCase()))
    : podaci

  const handleStampa = () => window.print()

  const pripremiTekst = () => {
    if (filtrirano.length === 0) return ''
    return filtrirano.map(p =>
      `${p.tablica} | ${p.tip_vozila} | ${p.firma} | broj: ${p.broj} | poslednji: ${new Date(p.poslednji).toLocaleString('sr-RS')}`
    ).join('\n')
  }

  return (
    <div>
      <div style={{ marginBottom: 20, display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }} className="no-print">
        <label><strong>Od:</strong></label>
        <input type="date" value={odDatuma} onChange={(e) => setOdDatuma(e.target.value)} style={{ padding: 8 }} />
        <label><strong>Do:</strong></label>
        <input type="date" value={doDatuma} onChange={(e) => setDoDatuma(e.target.value)} style={{ padding: 8 }} />
        <button onClick={handleUcitaj} disabled={ucitavam} style={{ padding: '10px 20px', backgroundColor: '#2563eb', color: 'white', border: 'none', borderRadius: 6, cursor: 'pointer' }}>
          {ucitavam ? 'Učitavam...' : 'Prikaži'}
        </button>
      </div>

      <div style={{ marginBottom: 20 }} className="no-print">
        <label><strong>Firma (opciono):</strong></label>
        <div style={{ marginTop: 4 }}>
          <PretragaFirmi vrednost={filterFirma} onPromena={setFilterFirma} placeholder="Sve firme — ili ukucaj naziv..." />
        </div>
      </div>

      {podaci.length > 0 && (
        <input
          placeholder="Pretraži tablicu ili firmu..."
          value={pretraga}
          onChange={(e) => setPretraga(e.target.value)}
          style={{ width: '100%', padding: 8, marginBottom: 15 }}
          className="no-print"
        />
      )}

      {greska && <p style={{ color: 'red' }}>{greska}</p>}

      {filtrirano.length > 0 && (
        <>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ backgroundColor: '#eee' }}>
                <th style={th}>Tablica</th>
                <th style={th}>Tip</th>
                <th style={th}>Firma</th>
                <th style={th}>Broj unosa</th>
                <th style={th}>Poslednji</th>
              </tr>
            </thead>
            <tbody>
              {filtrirano.map((p) => (
                <tr key={p.tablica}>
                  <td style={td}><strong>{p.tablica}</strong></td>
                  <td style={td}>{p.tip_vozila}</td>
                  <td style={td}>{p.firma}</td>
                  <td style={td}>{p.broj}</td>
                  <td style={td}>{new Date(p.poslednji).toLocaleString('sr-RS')}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div style={{ marginTop: 20, display: 'flex', gap: 10 }} className="no-print">
            <button onClick={handleStampa} style={{ padding: '10px 20px', backgroundColor: '#2563eb', color: 'white', border: 'none', borderRadius: 6, cursor: 'pointer' }}>
              🖨️ Štampaj
            </button>
          </div>

          <EmailForma
            subject={`Izveštaj po vozilima — ${odDatuma} do ${doDatuma}`}
            sadrzaj={`Izveštaj po vozilima od ${odDatuma} do ${doDatuma}\n\n${pripremiTekst()}`}
          />
        </>
      )}
      {!ucitavam && podaci.length === 0 && !greska && <p style={{ color: '#666' }}>Klikni „Prikaži".</p>}
    </div>
  )
}

// ============ MESEČNI SUMARNI ============
function MesecniIzvestaj() {
  const [mesec, setMesec] = useState(() => {
    const d = new Date()
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
  })
  const [podaci, setPodaci] = useState(null)
  const [greska, setGreska] = useState(null)
  const [ucitavam, setUcitavam] = useState(false)

  const handleUcitaj = async () => {
    setGreska(null)
    setUcitavam(true)
    setPodaci(null)
    try {
      const [godina, m] = mesec.split('-').map(Number)
      const pocetak = new Date(godina, m - 1, 1).toISOString()
      const kraj = new Date(godina, m, 1).toISOString()

      const { data, error } = await supabase
        .from('evidencija')
        .select('tip_unosa, tip_vozila, tablica, kategorija')
        .gte('vreme', pocetak)
        .lt('vreme', kraj)
      if (error) throw error

      const ukupno = data.length
      const popis = data.filter(e => e.tip_unosa === 'popis').length
      const ulaz = data.filter(e => e.tip_unosa === 'ulaz').length
      const izlaz = data.filter(e => e.tip_unosa === 'izlaz').length

      const poTipu = {
        kamion: data.filter(e => e.tip_vozila === 'kamion').length,
        kombi: data.filter(e => e.tip_vozila === 'kombi').length,
        putnicko: data.filter(e => e.tip_vozila === 'putnicko').length,
        autobus: data.filter(e => e.tip_vozila === 'autobus').length,
      }
      const poKategoriji = {
        mesecni: data.filter(e => e.kategorija === 'mesecni').length,
        dnevni: data.filter(e => e.kategorija === 'dnevni').length,
        gost: data.filter(e => e.kategorija === 'gost').length,
        utovar_istovar: data.filter(e => e.kategorija === 'utovar_istovar').length,
      }
      const jedinstveneTablice = new Set(data.map(e => e.tablica)).size

      setPodaci({ ukupno, popis, ulaz, izlaz, poTipu, poKategoriji, jedinstveneTablice })
    } catch (e) {
      setGreska(e.message)
    }
    setUcitavam(false)
  }

  const handleStampa = () => window.print()

  const pripremiTekst = () => {
    if (!podaci) return ''
    return `Mesečni izveštaj za ${mesec}\n\nUkupno unosa: ${podaci.ukupno}\nJedinstvenih vozila: ${podaci.jedinstveneTablice}\n\nPo tipu unosa:\n- Popis: ${podaci.popis}\n- Ulaz: ${podaci.ulaz}\n- Izlaz: ${podaci.izlaz}\n\nPo tipu vozila:\n- Kamion: ${podaci.poTipu.kamion}\n- Kombi: ${podaci.poTipu.kombi}\n- Putničko: ${podaci.poTipu.putnicko}\n- Autobus: ${podaci.poTipu.autobus}\n\nPo kategoriji:\n- Mesečni: ${podaci.poKategoriji.mesecni}\n- Dnevni: ${podaci.poKategoriji.dnevni}\n- Gost: ${podaci.poKategoriji.gost}\n- Utovar/Istovar: ${podaci.poKategoriji.utovar_istovar}`
  }

  return (
    <div>
      <div style={{ marginBottom: 20, display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }} className="no-print">
        <label><strong>Mesec:</strong></label>
        <input type="month" value={mesec} onChange={(e) => setMesec(e.target.value)} style={{ padding: 8 }} />
        <button onClick={handleUcitaj} disabled={ucitavam} style={{ padding: '10px 20px', backgroundColor: '#2563eb', color: 'white', border: 'none', borderRadius: 6, cursor: 'pointer' }}>
          {ucitavam ? 'Učitavam...' : 'Prikaži'}
        </button>
      </div>

      {greska && <p style={{ color: 'red' }}>{greska}</p>}

      {podaci && (
        <>
          <div id="izvestaj-za-stampu">
            <h3>Mesečni izveštaj — {mesec}</h3>
            <p><strong>Ukupno unosa:</strong> {podaci.ukupno}</p>
            <p><strong>Jedinstvenih vozila:</strong> {podaci.jedinstveneTablice}</p>

            <h4>Po tipu unosa</h4>
            <ul>
              <li>Popis: {podaci.popis}</li>
              <li>Ulaz: {podaci.ulaz}</li>
              <li>Izlaz: {podaci.izlaz}</li>
            </ul>

            <h4>Po tipu vozila</h4>
            <ul>
              <li>Kamion: {podaci.poTipu.kamion}</li>
              <li>Kombi: {podaci.poTipu.kombi}</li>
              <li>Putničko: {podaci.poTipu.putnicko}</li>
              <li>Autobus: {podaci.poTipu.autobus}</li>
            </ul>

            <h4>Po kategoriji</h4>
            <ul>
              <li>Mesečni: {podaci.poKategoriji.mesecni}</li>
              <li>Dnevni: {podaci.poKategoriji.dnevni}</li>
              <li>Gost: {podaci.poKategoriji.gost}</li>
              <li>Utovar/Istovar: {podaci.poKategoriji.utovar_istovar}</li>
            </ul>
          </div>

          <div style={{ marginTop: 20, display: 'flex', gap: 10 }} className="no-print">
            <button onClick={handleStampa} style={{ padding: '10px 20px', backgroundColor: '#2563eb', color: 'white', border: 'none', borderRadius: 6, cursor: 'pointer' }}>
              🖨️ Štampaj
            </button>
          </div>

          <EmailForma
            subject={`Mesečni izveštaj — ${mesec}`}
            sadrzaj={pripremiTekst()}
          />
        </>
      )}
      {!ucitavam && !podaci && !greska && <p style={{ color: '#666' }}>Klikni „Prikaži".</p>}
    </div>
  )
}

// Stilovi
const th = { border: '1px solid #ccc', padding: 6, textAlign: 'left' }
const td = { border: '1px solid #ccc', padding: 6 }