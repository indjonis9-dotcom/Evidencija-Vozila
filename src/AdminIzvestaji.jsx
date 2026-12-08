import { useState } from 'react'
import { supabase } from './supabaseClient'
import PretragaFirmi from './PretragaFirmi'
import EmailForma from './EmailForma'
import { ocistiTablicu } from './tablicaHelper'
import { izracunajMaksimumPoDanuISmeni } from './popisHelper'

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
  const [statistikaFirmi, setStatistikaFirmi] = useState([])
  const [greska, setGreska] = useState(null)
  const [ucitavam, setUcitavam] = useState(false)
  const [filterTip, setFilterTip] = useState('svi')
  const [filterFirma, setFilterFirma] = useState('')
  const [izmena, setIzmena] = useState(null)
  const [formaIzmene, setFormaIzmene] = useState({
    tablica: '',
    firma_id: '',
    tip_vozila: '',
    kategorija: 'mesecni',
    napomena: '',
  })
  const [cuvamIzmenu, setCuvamIzmenu] = useState(false)

  const handleUcitaj = async () => {
    setGreska(null)
    setUcitavam(true)
    setUnosi([])
    setStatistikaFirmi([])

    try {
      const pocetak = `${datum}T00:00:00`
      const kraj = new Date(new Date(datum).getTime() + 24 * 60 * 60 * 1000).toISOString()

      // 1. Učitaj sve firme zbog kvote mesta (broj_mesta)
      const { data: firmeData, error: errFirme } = await supabase
        .from('firme')
        .select('id, naziv, broj_mesta, kategorija')
      if (errFirme) throw errFirme

      // 2. Učitaj unose za izabrani dan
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
      const ucitaniUnosi = data || []
      setUnosi(ucitaniUnosi)

      // 3. Izračunaj pregled po firmama i prekoračenja tog dana (na osnovu popisa)
      const mapa = {}
      for (const f of (firmeData || [])) {
        if (f.broj_mesta !== null && f.broj_mesta !== undefined) {
          mapa[f.id] = {
            id: f.id,
            naziv: f.naziv,
            dozvoljeno: f.broj_mesta,
            mesecniTeretni: [],
            putnicka: [],
            dnevna: [],
            ostala: []
          }
        }
      }

      const popisUnosi = ucitaniUnosi.filter(u => u.tip_unosa === 'popis')
      for (const v of popisUnosi) {
        const fId = v.firma_id || 'bez_firme'
        const fNaziv = v.firme?.naziv || 'Bez firme / Ostali'

        if (!mapa[fId]) {
          const nadjena = (firmeData || []).find(x => x.id === fId)
          mapa[fId] = {
            id: fId,
            naziv: fNaziv,
            dozvoljeno: nadjena?.broj_mesta ?? null,
            mesecniTeretni: [],
            putnicka: [],
            dnevna: [],
            ostala: []
          }
        }

        if (v.tip_vozila === 'putnicko') {
          mapa[fId].putnicka.push(v)
        } else if (v.kategorija === 'dnevni') {
          mapa[fId].dnevna.push(v)
        } else if (v.kategorija === 'mesecni' && ['kamion', 'kombi', 'autobus'].includes(v.tip_vozila)) {
          mapa[fId].mesecniTeretni.push(v)
        } else {
          mapa[fId].ostala.push(v)
        }
      }

      const rezStatistika = Object.values(mapa)
        .filter(f => f.mesecniTeretni.length > 0 || f.putnicka.length > 0 || f.dnevna.length > 0 || f.ostala.length > 0)
        .map(f => {
          const brMes = izracunajMaksimumPoDanuISmeni(f.mesecniTeretni).get(datum) || 0
          const brPut = izracunajMaksimumPoDanuISmeni(f.putnicka).get(datum) || 0
          const brDnev = izracunajMaksimumPoDanuISmeni(f.dnevna).get(datum) || 0
          const prek = (f.dozvoljeno !== null && brMes > f.dozvoljeno) ? (brMes - f.dozvoljeno) : 0
          return {
            id: f.id,
            naziv: f.naziv,
            dozvoljeno: f.dozvoljeno,
            mesecni: brMes,
            putnicka: brPut,
            dnevna: brDnev,
            prekoracenje: prek
          }
        })
        .sort((a, b) => b.prekoracenje - a.prekoracenje || a.naziv.localeCompare(b.naziv))

      setStatistikaFirmi(rezStatistika)
    } catch (e) {
      setGreska(e.message)
    }
    setUcitavam(false)
  }

  const handleStampa = () => window.print()

  const handleIzmeni = (unos) => {
    setGreska(null)
    setIzmena(unos)
    setFormaIzmene({
      tablica: unos.tablica || '',
      firma_id: unos.firma_id || '',
      tip_vozila: unos.tip_vozila || '',
      kategorija: unos.kategorija || 'mesecni',
      napomena: unos.napomena || '',
    })
  }

  const handleSacuvajIzmenu = async (e) => {
    e.preventDefault()
    if (!izmena) return

    const tablica = ocistiTablicu(formaIzmene.tablica)
    if (!tablica) {
      setGreska('Tablica je obavezna.')
      return
    }
    if (!formaIzmene.tip_vozila) {
      setGreska('Tip vozila je obavezan.')
      return
    }

    setGreska(null)
    setCuvamIzmenu(true)
    const { error } = await supabase
      .from('evidencija')
      .update({
        tablica,
        firma_id: formaIzmene.firma_id || null,
        tip_vozila: formaIzmene.tip_vozila,
        kategorija: formaIzmene.kategorija,
        napomena: formaIzmene.napomena.trim() || null,
      })
      .eq('id', izmena.id)

    setCuvamIzmenu(false)
    if (error) {
      setGreska(`Greška pri čuvanju izmene: ${error.message}`)
      return
    }

    setIzmena(null)
    await handleUcitaj()
  }

  const popisLista = unosi.filter(u => u.tip_unosa === 'popis')
  const ulaziLista = unosi.filter(u => u.tip_unosa === 'ulaz')
  const izlaziLista = unosi.filter(u => u.tip_unosa === 'izlaz')
  const prekoracenjaDanas = statistikaFirmi.filter(f => f.prekoracenje > 0)

  const tekstPopis = popisLista.map((u, i) =>
    `${i + 1}. ${u.tablica} | ${u.tip_vozila} | ${u.firme?.naziv || '-'} | ${u.kategorija}`
  ).join('\n')

  const tekstUlazi = ulaziLista.map((u, i) =>
    `${i + 1}. ${u.tablica} | ${u.tip_vozila} | ${u.firme?.naziv || '-'} | ${new Date(u.vreme).toLocaleTimeString('sr-RS')}`
  ).join('\n')

  const tekstIzlazi = izlaziLista.map((u, i) =>
    `${i + 1}. ${u.tablica} | ${u.tip_vozila} | ${u.firme?.naziv || '-'} | ${new Date(u.vreme).toLocaleTimeString('sr-RS')}`
  ).join('\n')

  const tekstPoFirmama = statistikaFirmi.map(f =>
    `• ${f.naziv}: Mesečna=${f.mesecni}${f.dozvoljeno !== null ? '/' + f.dozvoljeno : ''} | Putnička=${f.putnicka} | Dnevna=${f.dnevna}${f.prekoracenje > 0 ? ' | ⚠️ PREKORAČENJE: +' + f.prekoracenje : ''}`
  ).join('\n')

  const tekstPrekoracenja = prekoracenjaDanas.length > 0
    ? prekoracenjaDanas.map(f => `⚠️ ${f.naziv}: ${f.mesecni} vozila (dozvoljeno ${f.dozvoljeno}) -> PREKORAČENJE +${f.prekoracenje}`).join('\n')
    : '✅ Nema prekoračenja za ovaj dan.'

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
          {statistikaFirmi.length > 0 && (
            <div style={{ marginBottom: 25 }}>
              <h4>🏢 Pregled po firmama i prekoračenja ({datum})</h4>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr style={{ backgroundColor: '#e0e7ff' }}>
                    <th style={th}>Firma</th>
                    <th style={{ ...th, textAlign: 'center' }}>Mesečna (teretna)</th>
                    <th style={{ ...th, textAlign: 'center' }}>Putnička</th>
                    <th style={{ ...th, textAlign: 'center' }}>Dnevna</th>
                    <th style={{ ...th, textAlign: 'center' }}>Prekoračenje</th>
                  </tr>
                </thead>
                <tbody>
                  {statistikaFirmi.map(f => (
                    <tr key={f.id} style={{ backgroundColor: f.prekoracenje > 0 ? '#fef2f2' : 'white' }}>
                      <td style={td}><strong>{f.naziv}</strong></td>
                      <td style={{ ...td, textAlign: 'center' }}>{f.mesecni} {f.dozvoljeno !== null ? `/ ${f.dozvoljeno}` : ''}</td>
                      <td style={{ ...td, textAlign: 'center' }}>{f.putnicka}</td>
                      <td style={{ ...td, textAlign: 'center' }}>{f.dnevna}</td>
                      <td style={{ ...td, textAlign: 'center', color: f.prekoracenje > 0 ? '#dc2626' : '#16a34a', fontWeight: 'bold' }}>
                        {f.prekoracenje > 0 ? `+${f.prekoracenje}` : 'OK'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <p><strong>Ukupno unosa:</strong> {unosi.length}</p>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ backgroundColor: '#eee' }}>
                <th style={th}>Vreme</th>
                <th style={th}>Tip</th>
                <th style={th}>Tablica</th>
                <th style={th}>Tip vozila</th>
                <th style={th}>Firma</th>
                <th style={th}>Napomena</th>
                <th style={th}>Portir</th>
                <th style={th} className="no-print">Akcije</th>
              </tr>
            </thead>
            <tbody>
              {unosi.map((u) => (
                <tr key={u.id}>
                  <td style={td}>{new Date(u.vreme).toLocaleTimeString('sr-RS')}</td>
                  <td style={td}>{u.tip_unosa}</td>
                  <td style={td}><strong>{u.tablica}</strong></td>
                  <td style={td}>{u.tip_vozila}</td>
                  <td style={td}>{u.firme?.naziv || '-'}</td>
                  <td style={{ ...td, color: u.napomena?.includes('PREKORAČENJE POTVRĐENO') ? '#b45309' : undefined }}>
                    {u.napomena || '-'}
                  </td>
                  <td style={td}>{u.korisnici?.ime || '-'}</td>
                  <td style={td} className="no-print">
                    <button type="button" onClick={() => handleIzmeni(u)} style={{ padding: '5px 9px' }}>
                      Izmeni
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div style={{ marginTop: 20 }} className="no-print">
            <button onClick={handleStampa} style={{ padding: '10px 20px', backgroundColor: '#2563eb', color: 'white', border: 'none', borderRadius: 6, cursor: 'pointer' }}>
              🖨️ Štampaj
            </button>
          </div>

          <EmailForma
            subject={`Dnevni izveštaj — ${datum}`}
            datum={datum}
            portir="Admin izveštaj"
            brojVozila={popisLista.length}
            sadrzaj={`Popis:\n${tekstPopis || '(nema popisanih vozila)'}\n\nPo firmama:\n${tekstPoFirmama || '(nema podataka)'}\n\nPrekoračenja:\n${tekstPrekoracenja}`}
            brojUlaza={ulaziLista.length}
            ulazi={tekstUlazi}
            brojIzlaza={izlaziLista.length}
            izlazi={tekstIzlazi}
            poFirmama={tekstPoFirmama}
            prekoracenja={tekstPrekoracenja}
          />
        </>
      )}

      {izmena && (
        <div
          role="dialog"
          aria-modal="true"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !cuvamIzmenu) setIzmena(null)
          }}
          style={{ position: 'fixed', inset: 0, zIndex: 1000, backgroundColor: 'rgba(0,0,0,0.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}
        >
          <form
            onSubmit={handleSacuvajIzmenu}
            style={{ width: 'min(560px, 100%)', maxHeight: '90vh', overflowY: 'auto', backgroundColor: 'white', padding: 20, borderRadius: 10, boxShadow: '0 10px 30px rgba(0,0,0,0.25)' }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <h4 style={{ margin: 0 }}>Ispravka unosa: {izmena.tablica}</h4>
              <button type="button" disabled={cuvamIzmenu} onClick={() => setIzmena(null)} style={{ border: 'none', background: 'transparent', fontSize: 22, cursor: 'pointer' }}>×</button>
            </div>
            <p style={{ margin: '0 0 15px', color: '#666', fontSize: 13 }}>
              Vreme, tip unosa, smena i portir ostaju nepromenjeni.
            </p>
            <div style={{ display: 'grid', gap: 10 }}>
              <div>
                <label style={{ display: 'block', marginBottom: 5 }}>Tablica *</label>
                <input
                  value={formaIzmene.tablica}
                  onChange={(e) => setFormaIzmene({ ...formaIzmene, tablica: e.target.value })}
                  onBlur={() => setFormaIzmene((forma) => ({ ...forma, tablica: ocistiTablicu(forma.tablica) }))}
                  required
                  style={{ width: '100%', boxSizing: 'border-box', padding: 10, textTransform: 'uppercase' }}
                />
              </div>
              <div>
                <label style={{ display: 'block', marginBottom: 5 }}>Firma</label>
                <PretragaFirmi
                  vrednost={formaIzmene.firma_id}
                  onPromena={(firmaId) => setFormaIzmene((forma) => ({ ...forma, firma_id: firmaId }))}
                />
              </div>
              <div>
                <label style={{ display: 'block', marginBottom: 5 }}>Tip vozila *</label>
                <select
                  value={formaIzmene.tip_vozila}
                  onChange={(e) => setFormaIzmene({ ...formaIzmene, tip_vozila: e.target.value })}
                  required
                  style={{ width: '100%', padding: 10 }}
                >
                  <option value="">— izaberi tip —</option>
                  <option value="kamion">Kamion</option>
                  <option value="kombi">Kombi</option>
                  <option value="putnicko">Putničko vozilo</option>
                  <option value="autobus">Autobus</option>
                </select>
              </div>
              <div>
                <label style={{ display: 'block', marginBottom: 5 }}>Kategorija</label>
                <select
                  value={formaIzmene.kategorija}
                  onChange={(e) => setFormaIzmene({ ...formaIzmene, kategorija: e.target.value })}
                  style={{ width: '100%', padding: 10 }}
                >
                  <option value="mesecni">Mesečni</option>
                  <option value="dnevni">Dnevni</option>
                  <option value="gost">Gost</option>
                  <option value="utovar_istovar">Utovar/Istovar</option>
                </select>
              </div>
              <div>
                <label style={{ display: 'block', marginBottom: 5 }}>Napomena</label>
                <input
                  value={formaIzmene.napomena}
                  onChange={(e) => setFormaIzmene({ ...formaIzmene, napomena: e.target.value })}
                  style={{ width: '100%', boxSizing: 'border-box', padding: 10 }}
                />
              </div>
              {greska && <p style={{ color: 'red', margin: 0 }}>{greska}</p>}
              <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 5 }}>
                <button type="button" disabled={cuvamIzmenu} onClick={() => setIzmena(null)} style={{ padding: '10px 16px' }}>Otkaži</button>
                <button type="submit" disabled={cuvamIzmenu} style={{ padding: '10px 16px', backgroundColor: '#16a34a', color: 'white', border: 'none', borderRadius: 6 }}>
                  {cuvamIzmenu ? 'Čuvam...' : 'Sačuvaj izmenu'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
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
        .select('firma_id, tip_unosa, tip_vozila, tablica, vreme, smena_id')
        .gte('vreme', pocetak)
        .lt('vreme', kraj)
      if (errE) throw errE

      const rezultat = (firme || []).map(f => {
        const vozila = (evidencija || []).filter(e => e.firma_id === f.id)
        const popis = vozila.filter(e => e.tip_unosa === 'popis')
        const ulaz = vozila.filter(e => e.tip_unosa === 'ulaz').length
        const izlaz = vozila.filter(e => e.tip_unosa === 'izlaz').length
        const jedinstveneTablice = new Set(popis.map(e => e.tablica)).size
        const poDanu = izracunajMaksimumPoDanuISmeni(
          popis.filter(e => ['kamion', 'kombi', 'autobus'].includes(e.tip_vozila)),
        )
        const mestaVozila = Math.max(0, ...poDanu.values())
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
    return podaci.map(r =>
      `${r.naziv} | mesta: ${r.broj_mesta || '-'} | teretna: ${r.mesta_vozila} | prekoračenje: ${r.prekoracenje} | ulaz: ${r.ulaz} | izlaz: ${r.izlaz}`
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
                <th style={th}>Mesta</th>
                <th style={th}>Teretna</th>
                <th style={th}>Prekoračenje</th>
                <th style={th}>Ulaz</th>
                <th style={th}>Izlaz</th>
              </tr>
            </thead>
            <tbody>
              {podaci.map((r) => (
                <tr key={r.naziv}>
                  <td style={td}><strong>{r.naziv}</strong></td>
                  <td style={td}>{r.broj_mesta || '-'}</td>
                  <td style={td}>{r.mesta_vozila}</td>
                  <td style={{ ...td, color: r.prekoracenje > 0 ? 'red' : 'green', fontWeight: 'bold' }}>{r.prekoracenje}</td>
                  <td style={td}>{r.ulaz}</td>
                  <td style={td}>{r.izlaz}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div style={{ marginTop: 20 }} className="no-print">
            <button onClick={handleStampa} style={{ padding: '10px 20px', backgroundColor: '#2563eb', color: 'white', border: 'none', borderRadius: 6, cursor: 'pointer' }}>
              🖨️ Štampaj
            </button>
          </div>

          <EmailForma
            subject={`Mesečni izveštaj po firmama — ${mesec}`}
            datum={mesec}
            portir="Admin izveštaj"
            sadrzaj={pripremiTekst()}
          />
        </>
      )}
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
            datum={`${odDatuma} - ${doDatuma}`}
            portir="Admin izveštaj"
            brojVozila={filtrirano.length}
            sadrzaj={pripremiTekst()}
          />
        </>
      )}
    </div>
  )
}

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
        .select('firma_id, tip_unosa, tip_vozila, tablica, kategorija, vreme, smena_id, firme(naziv, broj_mesta, kategorija)')
        .gte('vreme', pocetak)
        .lt('vreme', kraj)
      if (error) throw error

      const grupe = new Map()
      for (const zapis of data || []) {
        const firmaId = zapis.firma_id || 'bez-firme'
        if (!grupe.has(firmaId)) {
          grupe.set(firmaId, {
            id: firmaId,
            naziv: zapis.firme?.naziv || 'Bez firme / Ostali',
            kategorijaFirme: zapis.firme?.kategorija || null,
            brojMesta: zapis.firme?.broj_mesta ?? null,
            unosi: [],
          })
        }
        grupe.get(firmaId).unosi.push(zapis)
      }

      const firme = [...grupe.values()].map(firma => {
        const popisi = firma.unosi.filter(z => z.tip_unosa === 'popis')
        const ulazi = firma.unosi.filter(z => z.tip_unosa === 'ulaz')
        const izlazi = firma.unosi.filter(z => z.tip_unosa === 'izlaz')
        const vozila = new Map()
        const poTipu = {}
        const poKategoriji = {}

        for (const zapis of popisi) {
          const tablica = zapis.tablica || 'NEPOZNATO'
          if (!vozila.has(tablica)) {
            vozila.set(tablica, {
              tablica,
              tip: zapis.tip_vozila || 'Nepoznat tip',
              kategorija: zapis.kategorija || 'Bez kategorije',
              brojPopisa: 0,
            })
          }
          vozila.get(tablica).brojPopisa += 1
          const tip = zapis.tip_vozila || 'Nepoznat tip'
          const kategorija = zapis.kategorija || 'Bez kategorije'
          poTipu[tip] = (poTipu[tip] || 0) + 1
          poKategoriji[kategorija] = (poKategoriji[kategorija] || 0) + 1
        }

        const poDanu = firma.brojMesta !== null
          ? izracunajMaksimumPoDanuISmeni(popisi.filter(zapis =>
            ['kamion', 'kombi', 'autobus'].includes(zapis.tip_vozila) &&
            zapis.kategorija === 'mesecni',
          ))
          : new Map()
        const prekrseniDani = [...poDanu.entries()]
          .map(([dan, brojVozila]) => ({
            dan,
            brojVozila,
            prekoracenje: Math.max(0, brojVozila - firma.brojMesta),
          }))
          .filter(dan => dan.prekoracenje > 0)
          .sort((a, b) => a.dan.localeCompare(b.dan))

        return {
          ...firma,
          popis: popisi.length,
          ulaz: ulazi.length,
          izlaz: izlazi.length,
          vozila: [...vozila.values()].sort((a, b) => a.tablica.localeCompare(b.tablica, 'sr')),
          poTipu,
          poKategoriji,
          prekrseniDani,
          maxTeretnih: Math.max(0, ...poDanu.values()),
          ukupnoPrekoracenje: prekrseniDani.reduce((suma, dan) => suma + dan.prekoracenje, 0),
        }
      }).sort((a, b) => a.naziv.localeCompare(b.naziv, 'sr'))

      const ukupno = (data || []).length
      const popis = (data || []).filter(e => e.tip_unosa === 'popis').length
      const ulaz = (data || []).filter(e => e.tip_unosa === 'ulaz').length
      const izlaz = (data || []).filter(e => e.tip_unosa === 'izlaz').length
      const jedinstveneTablice = new Set((data || []).filter(e => e.tablica).map(e => e.tablica)).size

      setPodaci({ ukupno, popis, ulaz, izlaz, jedinstveneTablice, firme })
    } catch (e) {
      setGreska(e.message)
    }
    setUcitavam(false)
  }

  const handleStampa = () => window.print()

  const pripremiTekst = () => {
    if (!podaci) return ''
    const detaljiFirmi = podaci.firme.map(firma => {
      const listaVozila = firma.vozila.map(v =>
        `  ${v.tablica} | ${v.tip} | ${v.kategorija} | popisana ${v.brojPopisa}x`
      ).join('\n') || '  (nema vozila na popisu)'
      const prekrseniDani = firma.prekrseniDani.map(d =>
        `  ${d.dan}: ${d.brojVozila} vozila, prekoračenje +${d.prekoracenje}`
      ).join('\n') || '  Nema prekoračenja'
      const poTipu = Object.entries(firma.poTipu).map(([tip, broj]) => `${tip}: ${broj}`).join(', ') || '-'
      const poKategoriji = Object.entries(firma.poKategoriji).map(([kategorija, broj]) => `${kategorija}: ${broj}`).join(', ') || '-'
      return `${firma.naziv} | kategorija firme: ${firma.kategorijaFirme || '-'} | dozvoljeno mesta: ${firma.brojMesta ?? '-'}\nPopis: ${firma.popis} | Ulaz: ${firma.ulaz} | Izlaz: ${firma.izlaz}\nPo tipu vozila: ${poTipu}\nPo kategoriji: ${poKategoriji}\nVozila:\n${listaVozila}\nPrekoračenja po danima:\n${prekrseniDani}`
    }).join('\n\n')

    return `Mesečni izveštaj: ${mesec}\nUkupno unosa: ${podaci.ukupno}\nJedinstvenih tablica u svim unosima: ${podaci.jedinstveneTablice}\nPopis: ${podaci.popis} | Ulaz: ${podaci.ulaz} | Izlaz: ${podaci.izlaz}\n\nPREGLED PO FIRMAMA\n\n${detaljiFirmi || '(nema podataka za izabrani mesec)'}`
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
          <div style={{ padding: 15, border: '1px solid #ddd', borderRadius: 8, marginBottom: 20 }}>
            <h4 style={{ marginTop: 0 }}>Zbirno za {mesec}</h4>
            <p><strong>Ukupno unosa:</strong> {podaci.ukupno}</p>
            <p><strong>Jedinstvenih vozila:</strong> {podaci.jedinstveneTablice}</p>
            <p><strong>Popis:</strong> {podaci.popis} | <strong>Ulaz:</strong> {podaci.ulaz} | <strong>Izlaz:</strong> {podaci.izlaz}</p>
          </div>

          <h4>Pregled po firmama ({podaci.firme.length})</h4>
          {podaci.firme.length === 0 ? (
            <p>Nema podataka za izabrani mesec.</p>
          ) : podaci.firme.map(firma => (
            <section key={firma.id} style={{ padding: 15, border: '1px solid #ddd', borderRadius: 8, marginBottom: 15, breakInside: 'avoid' }}>
              <h4 style={{ marginTop: 0, marginBottom: 8 }}>{firma.naziv}</h4>
              <p style={{ margin: '6px 0' }}>
                <strong>Kategorija:</strong> {firma.kategorijaFirme || '-'}{' | '}
                <strong>Dozvoljeno mesta:</strong> {firma.brojMesta ?? '-'}{' | '}
                <strong>Popis:</strong> {firma.popis}{' | '}
                <strong>Ulazi:</strong> {firma.ulaz}{' | '}
                <strong>Izlazi:</strong> {firma.izlaz}
              </p>
              <p style={{ margin: '6px 0' }}>
                <strong>Popis po tipu:</strong>{' '}
                {Object.entries(firma.poTipu).map(([tip, broj]) => `${tip}: ${broj}`).join(' | ') || '-'}
              </p>
              <p style={{ margin: '6px 0' }}>
                <strong>Popis po kategoriji:</strong>{' '}
                {Object.entries(firma.poKategoriji).map(([kategorija, broj]) => `${kategorija}: ${broj}`).join(' | ') || '-'}
              </p>
              {firma.brojMesta !== null && (
                <p style={{ margin: '6px 0', color: firma.ukupnoPrekoracenje > 0 ? '#b91c1c' : '#166534' }}>
                  <strong>Teretna mesečna vozila — maksimum u jednom danu:</strong> {firma.maxTeretnih} / {firma.brojMesta}
                  {firma.ukupnoPrekoracenje > 0
                    ? ` | prekoračenje kroz mesec: ${firma.ukupnoPrekoracenje} vozilo-dana`
                    : ' | nema prekoračenja'}
                </p>
              )}
              <details style={{ marginTop: 10 }}>
                <summary style={{ cursor: 'pointer', fontWeight: 'bold' }}>Vozila na popisu ({firma.vozila.length} jedinstvenih tablica)</summary>
                {firma.vozila.length === 0 ? (
                  <p>Nema vozila na popisu.</p>
                ) : (
                  <div style={{ overflowX: 'auto', marginTop: 8 }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                      <thead>
                        <tr style={{ backgroundColor: '#f3f4f6' }}>
                          <th style={th}>Tablica</th>
                          <th style={th}>Tip vozila</th>
                          <th style={th}>Kategorija</th>
                          <th style={th}>Broj popisa</th>
                        </tr>
                      </thead>
                      <tbody>
                        {firma.vozila.map(vozilo => (
                          <tr key={vozilo.tablica}>
                            <td style={td}><strong>{vozilo.tablica}</strong></td>
                            <td style={td}>{vozilo.tip}</td>
                            <td style={td}>{vozilo.kategorija}</td>
                            <td style={td}>{vozilo.brojPopisa}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </details>
              {firma.prekrseniDani.length > 0 && (
                <details style={{ marginTop: 10 }}>
                  <summary style={{ cursor: 'pointer', color: '#b91c1c', fontWeight: 'bold' }}>
                    Prekoračenja ({firma.prekrseniDani.length} dana)
                  </summary>
                  <ul>
                    {firma.prekrseniDani.map(dan => (
                      <li key={dan.dan}>{dan.dan}: {dan.brojVozila} vozila, prekoračenje +{dan.prekoracenje}</li>
                    ))}
                  </ul>
                </details>
              )}
            </section>
          ))}

          <div style={{ marginBottom: 20 }} className="no-print">
            <button onClick={handleStampa} style={{ padding: '10px 20px', backgroundColor: '#2563eb', color: 'white', border: 'none', borderRadius: 6, cursor: 'pointer' }}>
              🖨️ Štampaj
            </button>
          </div>

          <EmailForma
            subject={`Mesečni izveštaj po firmama — ${mesec}`}
            datum={mesec}
            portir="Admin izveštaj"
            brojVozila={podaci.jedinstveneTablice}
            sadrzaj={pripremiTekst()}
          />
        </>
      )}
    </div>
  )
}

const th = { border: '1px solid #ccc', padding: 8, textAlign: 'left' }
const td = { border: '1px solid #ccc', padding: 8 }