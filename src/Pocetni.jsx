import { useState, useEffect } from 'react'
import { supabase } from './supabaseClient'
import FormaVozila from './FormaVozila'
import FormaFirma from './FormaFirma'
import FormaNovoVozilo from './FormaNovoVozilo'
import FormaUlazIzlaz from './FormaUlazIzlaz'
import Izvestaj from './Izvestaj'
import DnevnaVozila from './DnevnaVozila'
import Prekoracenja from './Prekoracenja'
import AdminPanel from './AdminPanel'
import PretragaFirmi from './PretragaFirmi'
import { ocistiTablicu } from './tablicaHelper'
import { nadjiAktivnuSmenu, nadjiKorisnika, nadjiIliKreirajSmenu, zavrsiSmenu } from './smenaHelper'

export default function Pocetni({ session, onOdjava }) {
  const [mod, setMod] = useState(null)
  const [podmod, setPodmod] = useState(null)
  const [prikaziFormu, setPrikaziFormu] = useState(false)
  const [prikaziFormuFirme, setPrikaziFormuFirme] = useState(false)
  const [prikaziFormuVozila, setPrikaziFormuVozila] = useState(false)
  const [prikaziPrekoracenja, setPrikaziPrekoracenja] = useState(false)
  const [prikaziAdmin, setPrikaziAdmin] = useState(false)
  const [prikaziDnevnaVozila, setPrikaziDnevnaVozila] = useState(false)
  const [brojPrisutnihDnevnihVozila, setBrojPrisutnihDnevnihVozila] = useState(null)
  const [greskaBrojaDnevnihVozila, setGreskaBrojaDnevnihVozila] = useState(null)
  const [popis, setPopis] = useState([])
  const [ulaziIzlazi, setUlaziIzlazi] = useState([])
  const [greska, setGreska] = useState(null)
  const [korisnik, setKorisnik] = useState(null)
  const [smena, setSmena] = useState(null)
  const [ucitavam, setUcitavam] = useState(false)
  const [prikaziIzvestaj, setPrikaziIzvestaj] = useState(false)
  const [prikaziIzvestajSmena, setPrikaziIzvestajSmena] = useState(false)
  const [popisZavrsen, setPopisZavrsen] = useState(false)
  const [aktivnaSmena, setAktivnaSmena] = useState(null)
  const [izmenaUnosa, setIzmenaUnosa] = useState(null)
  const [formaIzmene, setFormaIzmene] = useState({
    tablica: '',
    firma_id: '',
    tip_vozila: '',
    kategorija: 'mesecni',
    napomena: '',
  })
  const [cuvamIzmenu, setCuvamIzmenu] = useState(false)

  const jeAdmin = korisnik?.uloga === 'admin'

  useEffect(() => {
    async function ucitaj() {
      try {
        const k = await nadjiKorisnika(session.user.id)
        setKorisnik(k)
        if (k) {
          const aktivna = await nadjiAktivnuSmenu(k.id)
          setAktivnaSmena(aktivna)
        }
      } catch (e) {
        setGreska('Greška pri učitavanju korisnika: ' + e.message)
      }
    }
    ucitaj()
  }, [session])

  useEffect(() => {
    let aktivan = true

    if (!smena || mod || prikaziDnevnaVozila) {
      return () => {
        aktivan = false
      }
    }

    async function ucitajBrojPrisutnihDnevnihVozila() {
      const { count, error } = await supabase
        .from('dnevna_vozila_status')
        .select('id', { count: 'exact', head: true })
        .eq('prisutan', true)

      if (!aktivan) return
      if (error) {
        setGreskaBrojaDnevnihVozila(`Greška pri učitavanju broja dnevnih vozila: ${error.message}`)
        return
      }

      setBrojPrisutnihDnevnihVozila(count ?? 0)
      setGreskaBrojaDnevnihVozila(null)
    }

    ucitajBrojPrisutnihDnevnihVozila()
    return () => {
      aktivan = false
    }
  }, [smena, mod, prikaziDnevnaVozila])

  const ucitajPodatke = async (smenaId) => {
    if (!smenaId) return

    const { data: popisData, error: errPopis } = await supabase
      .from('evidencija')
      .select('*, firme(naziv, broj_mesta)')
      .eq('tip_unosa', 'popis')
      .eq('smena_id', smenaId)
      .order('vreme', { ascending: false })

    if (errPopis) setGreska(errPopis.message)
    else setPopis(popisData || [])

    const { data: uiData, error: errUI } = await supabase
      .from('evidencija')
      .select('*, firme(naziv, broj_mesta)')
      .in('tip_unosa', ['ulaz', 'izlaz'])
      .eq('smena_id', smenaId)
      .order('vreme', { ascending: false })

    if (errUI) setGreska(errUI.message)
    else setUlaziIzlazi(uiData || [])
  }

  const handlePreuzmiSmenu = async () => {
    setGreska(null)
    setUcitavam(true)
    try {
      if (!korisnik) throw new Error('Korisnik nije pronađen u tabeli korisnici.')
      const nadjenaSmena = aktivnaSmena || await nadjiIliKreirajSmenu(korisnik.id)
      setAktivnaSmena(nadjenaSmena)
      setSmena(nadjenaSmena)
      setPopisZavrsen(localStorage.getItem(`popis-zavrsen-${nadjenaSmena.id}`) === 'da')
      await ucitajPodatke(nadjenaSmena.id)
    } catch (e) {
      setGreska(e.message)
    }
    setUcitavam(false)
  }

  const handleZavrsiSmenu = async () => {
    if (!smena) return
    if (!confirm('Da li želiš da završiš smenu?')) return
    try {
      await zavrsiSmenu(smena.id)
      localStorage.removeItem(`popis-zavrsen-${smena.id}`)
      setPopisZavrsen(false)
      setAktivnaSmena(null)
      setSmena({ ...smena, status: 'zavrsena', vreme_kraja: new Date().toISOString() })
      setPrikaziIzvestaj(true)
    } catch (e) {
      setGreska(e.message)
    }
  }

  const handleSacuvano = () => {
    setPrikaziFormu(false)
    ucitajPodatke(smena?.id)
  }

  const handleZatvoriIzvestaj = () => {
    setPrikaziIzvestaj(false)
    setSmena(null)
    setMod(null)
    setPodmod(null)
    setPopis([])
    setUlaziIzlazi([])
  }

  const handleZavrsiPopis = () => {
    if (!confirm('Da li želite da završite popis? Moći ćete ponovo da ga nastavite u istoj smeni.')) return
    setPopisZavrsen(true)
    if (smena?.id) localStorage.setItem(`popis-zavrsen-${smena.id}`, 'da')
  }

  const handleNastaviPopis = () => {
    setPopisZavrsen(false)
    if (smena?.id) localStorage.removeItem(`popis-zavrsen-${smena.id}`)
  }

  const handleIzmeniUnos = (unos) => {
    setIzmenaUnosa(unos)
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
    if (!izmenaUnosa) return

    const tablica = ocistiTablicu(formaIzmene.tablica)
    if (!tablica) {
      setGreska('Tablica je obavezna.')
      return
    }
    if (!formaIzmene.tip_vozila) {
      setGreska('Tip vozila je obavezan.')
      return
    }

    setCuvamIzmenu(true)
    setGreska(null)

    const podaci = {
      tablica,
      firma_id: formaIzmene.firma_id || null,
      tip_vozila: formaIzmene.tip_vozila,
      kategorija: formaIzmene.kategorija,
      napomena: formaIzmene.napomena.trim() || null,
    }

    const { error } = await supabase
      .from('evidencija')
      .update(podaci)
      .eq('id', izmenaUnosa.id)

    if (error) {
      setGreska(error.message)
      setCuvamIzmenu(false)
      return
    }

    if (tablica !== 'NEPOZNATO') {
      const { data: postojeceVozilo } = await supabase
        .from('vozila')
        .select('id')
        .eq('tablica', tablica)
        .maybeSingle()

      if (postojeceVozilo) {
        await supabase
          .from('vozila')
          .update({
            firma_id: podaci.firma_id,
            tip_vozila: podaci.tip_vozila,
            kategorija: podaci.kategorija,
            napomena: podaci.napomena,
          })
          .eq('id', postojeceVozilo.id)
      } else {
        await supabase.from('vozila').insert({
          ...podaci,
          aktivan: true,
        })
      }
    }

    setCuvamIzmenu(false)
    setIzmenaUnosa(null)
    await ucitajPodatke(smena.id)
  }

  const handlePocetniEkran = () => {
    setMod(null)
    setPodmod(null)
    setPrikaziFormu(false)
    setSmena(null)
  }

  if (!korisnik && !greska) return <p style={{ padding: 20 }}>Učitavam korisnika...</p>

  if (prikaziIzvestaj && smena) {
    return <Izvestaj smena={smena} popis={popis} ulaziIzlazi={ulaziIzlazi} korisnik={korisnik} onZatvori={handleZatvoriIzvestaj} />
  }

  if (prikaziIzvestajSmena && smena) {
    return (
      <Izvestaj
        smena={smena}
        popis={popis}
        ulaziIzlazi={ulaziIzlazi}
        korisnik={korisnik}
        onZatvori={() => setPrikaziIzvestajSmena(false)}
      />
    )
  }

  if (prikaziDnevnaVozila && smena) {
    return (
      <DnevnaVozila
        smenaId={smena.id}
        portirId={korisnik?.id}
        uloga={korisnik?.uloga}
        jeAdmin={jeAdmin}
        onZatvori={() => setPrikaziDnevnaVozila(false)}
      />
    )
  }

  if (prikaziPrekoracenja) {
    if (!jeAdmin) {
      return (
        <div style={{ padding: 20 }}>
          <p style={{ color: 'red' }}>⛔ Nemate pristup ovoj stranici.</p>
          <button onClick={() => setPrikaziPrekoracenja(false)}>Nazad</button>
        </div>
      )
    }
    return <Prekoracenja onZatvori={() => setPrikaziPrekoracenja(false)} />
  }

  if (prikaziAdmin) {
    if (!jeAdmin) {
      return (
        <div style={{ padding: 20 }}>
          <p style={{ color: 'red' }}>⛔ Nemate pristup ovoj stranici.</p>
          <button onClick={() => setPrikaziAdmin(false)}>Nazad</button>
        </div>
      )
    }
    return <AdminPanel onZatvori={() => setPrikaziAdmin(false)} />
  }

  return (
    <div style={{ padding: 20, maxWidth: 600, margin: 'auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 20 }}>
        <div>
          <strong>{korisnik?.ime || session.user.email}</strong>
          {korisnik?.uloga && <span style={{ color: '#666' }}> ({korisnik.uloga})</span>}
        </div>
        <button onClick={onOdjava} style={{ padding: '6px 12px' }}>Odjavi se</button>
      </div>

      <hr />
      {greska && <p style={{ color: 'red' }}>{greska}</p>}

      {!smena && (
        <div style={{ marginTop: 30 }}>
          <h2>Izaberi mod rada</h2>
          <button
            onClick={handlePreuzmiSmenu}
            disabled={ucitavam}
            style={{ display: 'block', width: '100%', padding: 20, marginBottom: 15, fontSize: 18, backgroundColor: aktivnaSmena ? '#16a34a' : '#2563eb', color: 'white', border: 'none', borderRadius: 8, cursor: 'pointer' }}
          >
            {ucitavam
              ? (aktivnaSmena ? 'Nastavljam smenu...' : 'Kreiram smenu...')
              : aktivnaSmena
                ? '▶️ Nastavi smenu'
                : '🔵 Preuzmi smenu (Popis + Evidencija)'}
          </button>

          <hr style={{ margin: '30px 0' }} />
          <h3>Baza podataka</h3>
          <p style={{ fontSize: 14, color: '#666' }}>Dodaj novu firmu ili vozilo u bazu (opciono):</p>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button onClick={() => setPrikaziFormuFirme(!prikaziFormuFirme)} style={{ padding: '10px 20px', backgroundColor: '#2563eb', color: 'white', border: 'none', borderRadius: 6, cursor: 'pointer' }}>
              ➕ Dodaj firmu
            </button>
            <button onClick={() => setPrikaziFormuVozila(!prikaziFormuVozila)} style={{ padding: '10px 20px', backgroundColor: '#16a34a', color: 'white', border: 'none', borderRadius: 6, cursor: 'pointer' }}>
              ➕ Dodaj vozilo
            </button>
            {jeAdmin && (
              <button onClick={() => setPrikaziPrekoracenja(true)} style={{ padding: '10px 20px', backgroundColor: '#dc2626', color: 'white', border: 'none', borderRadius: 6, cursor: 'pointer' }}>
                📊 Proveri prekoračenja
              </button>
            )}
            {jeAdmin && (
              <button onClick={() => setPrikaziAdmin(true)} style={{ padding: '10px 20px', backgroundColor: '#7c3aed', color: 'white', border: 'none', borderRadius: 6, cursor: 'pointer' }}>
                ⚙️ Admin panel
              </button>
            )}
          </div>

          {prikaziFormuFirme && (
            <FormaFirma onSacuvano={() => setPrikaziFormuFirme(false)} onOtkazi={() => setPrikaziFormuFirme(false)} />
          )}
          {prikaziFormuVozila && (
            <FormaNovoVozilo onSacuvano={() => setPrikaziFormuVozila(false)} onOtkazi={() => setPrikaziFormuVozila(false)} />
          )}
        </div>
      )}

      {smena && (
        <div style={{ marginTop: 30 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
            <h2>Smena u toku</h2>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
              <button onClick={handlePocetniEkran} style={{ padding: '6px 12px', backgroundColor: '#6b7280', color: 'white', border: 'none', borderRadius: 6 }}>
                Početni ekran
              </button>
              <button onClick={() => setPrikaziIzvestajSmena(true)} style={{ padding: '6px 12px', backgroundColor: '#2563eb', color: 'white', border: 'none', borderRadius: 6 }}>
                Izveštaj smene
              </button>
              <button onClick={handleZavrsiSmenu} style={{ padding: '6px 12px', backgroundColor: '#dc2626', color: 'white', border: 'none', borderRadius: 6 }}>
                Završi smenu
              </button>
            </div>
          </div>

          <p style={{ color: '#666', fontSize: 14 }}>
            Smena počela: {new Date(smena.vreme_pocetka).toLocaleString('sr-RS')}
            {smena.tip_smene && <span> — <strong>{smena.tip_smene === 'dnevna' ? '☀️ Dnevna' : '🌙 Noćna'}</strong></span>}
          </p>

          {!mod && (
            <div style={{ marginBottom: 20 }}>
              <h3>Izaberi šta radiš:</h3>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <button onClick={() => setMod('popis')} style={{ padding: '15px 25px', fontSize: 16, backgroundColor: '#2563eb', color: 'white', border: 'none', borderRadius: 8, cursor: 'pointer' }}>
                  📋 Popis (zatečeno stanje)
                </button>
                <button onClick={() => setMod('evidencija')} style={{ padding: '15px 25px', fontSize: 16, backgroundColor: '#16a34a', color: 'white', border: 'none', borderRadius: 8, cursor: 'pointer' }}>
                  🔄 Evidencija (Ulaz/Izlaz)
                </button>
              </div>
              <button
                onClick={() => setPrikaziDnevnaVozila(true)}
                style={{ display: 'block', width: '100%', padding: 15, marginTop: 10, fontSize: 16, fontWeight: 'bold', color: '#166534', backgroundColor: '#f0fdf4', border: '2px solid #22c55e', borderRadius: 8, cursor: 'pointer', textAlign: 'left' }}
              >
                🚚 Prisutna dnevna vozila ({brojPrisutnihDnevnihVozila ?? '...'})
              </button>
              {greskaBrojaDnevnihVozila && <p role="alert" style={{ color: '#b91c1c' }}>{greskaBrojaDnevnihVozila}</p>}
            </div>
          )}

          {izmenaUnosa && (
            <div
              role="dialog"
              aria-modal="true"
              onMouseDown={(e) => {
                if (e.target === e.currentTarget) setIzmenaUnosa(null)
              }}
              style={{ position: 'fixed', inset: 0, zIndex: 1000, backgroundColor: 'rgba(0,0,0,0.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}
            >
              <form
                onSubmit={handleSacuvajIzmenu}
                style={{ width: 'min(560px, 100%)', maxHeight: '90vh', overflowY: 'auto', backgroundColor: 'white', padding: 20, borderRadius: 10, boxShadow: '0 10px 30px rgba(0,0,0,0.25)' }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 15 }}>
                  <h4 style={{ margin: 0 }}>Izmena unosa: {izmenaUnosa.tablica}</h4>
                  <button type="button" onClick={() => setIzmenaUnosa(null)} style={{ border: 'none', background: 'transparent', fontSize: 22, cursor: 'pointer' }}>×</button>
                </div>
                <div style={{ display: 'grid', gap: 10 }}>
                  <div>
                    <label style={{ display: 'block', marginBottom: 5 }}>Tablica *</label>
                    <input
                      value={formaIzmene.tablica}
                      onChange={(e) => setFormaIzmene({ ...formaIzmene, tablica: e.target.value })}
                      onBlur={() => setFormaIzmene({ ...formaIzmene, tablica: ocistiTablicu(formaIzmene.tablica) })}
                      required
                      style={{ width: '100%', boxSizing: 'border-box', padding: 10, textTransform: 'uppercase' }}
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', marginBottom: 5 }}>Firma</label>
                    <PretragaFirmi
                      vrednost={formaIzmene.firma_id}
                      onPromena={(firmaId) => setFormaIzmene({ ...formaIzmene, firma_id: firmaId })}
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
                    <button type="button" onClick={() => setIzmenaUnosa(null)} style={{ padding: '10px 16px' }}>Otkaži</button>
                    <button type="submit" disabled={cuvamIzmenu} style={{ padding: '10px 16px', backgroundColor: '#16a34a', color: 'white', border: 'none', borderRadius: 6 }}>
                      {cuvamIzmenu ? 'Čuvam...' : 'Sačuvaj izmenu'}
                    </button>
                  </div>
                </div>
              </form>
            </div>
          )}

          {mod === 'popis' && (
            <div style={{ marginBottom: 20 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h3>📋 Popis vozila</h3>
                <button onClick={() => { setMod(null); setPrikaziFormu(false) }} style={{ padding: '4px 10px' }}>← Nazad</button>
              </div>

              {!popisZavrsen && !prikaziFormu && (
                <button onClick={() => setPrikaziFormu(true)} style={{ display: 'block', width: '100%', padding: 15, fontSize: 16, backgroundColor: '#2563eb', color: 'white', border: 'none', borderRadius: 8, cursor: 'pointer', marginBottom: 20 }}>
                  ➕ Dodaj vozilo u popis
                </button>
              )}

              {prikaziFormu && !popisZavrsen && (
                <FormaVozila smenaId={smena.id} portirId={korisnik?.id} onSacuvano={handleSacuvano} onOtkazi={() => setPrikaziFormu(false)} />
              )}

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 20 }}>
                {!popisZavrsen ? (
                  <button onClick={handleZavrsiPopis} disabled={popis.length === 0} style={{ padding: '10px 20px', backgroundColor: '#16a34a', color: 'white', border: 'none', borderRadius: 6, cursor: popis.length === 0 ? 'not-allowed' : 'pointer' }}>
                    ✅ Završi popis
                  </button>
                ) : (
                  <>
                    <button disabled style={{ padding: '10px 20px', backgroundColor: '#e5e7eb', color: '#166534', border: '1px solid #16a34a', borderRadius: 6, fontWeight: 'bold' }}>
                      ✅ Popis završen
                    </button>
                    <button onClick={handleNastaviPopis} style={{ padding: '10px 20px', backgroundColor: '#2563eb', color: 'white', border: 'none', borderRadius: 6 }}>
                      Nastavi popis
                    </button>
                    <button onClick={() => setPrikaziIzvestajSmena(true)} style={{ padding: '10px 20px', backgroundColor: '#7c3aed', color: 'white', border: 'none', borderRadius: 6 }}>
                      📋 Izveštaj popisa
                    </button>
                  </>
                )}
              </div>

              <h4>Popisana vozila ({popis.length})</h4>
              {popis.length === 0 ? (
                <p style={{ color: '#666' }}>Još nema popisanih vozila.</p>
              ) : (
                <ul style={{ listStyle: 'none', padding: 0 }}>
                  {popis.map((v) => (
                    <li
                      key={v.id}
                      style={{
                        padding: 10,
                        paddingLeft: v.kategorija === 'dnevni' ? 8 : 10,
                        borderBottom: '1px solid #eee',
                        borderLeft: v.kategorija === 'dnevni' ? '4px solid #22c55e' : '4px solid transparent',
                        borderRadius: 4,
                        backgroundColor: v.kategorija === 'dnevni' ? '#f0fdf4' : 'transparent',
                        fontSize: 18,
                      }}
                    >
                      <strong style={{ fontSize: 18 }}>{v.tablica}</strong> — <span style={{ fontSize: 18 }}>{v.tip_vozila}</span>
                      {v.firme?.naziv && <> — {v.firme.naziv}</>}
                      {v.kategorija === 'dnevni' && (
                        <span style={{ display: 'inline-block', marginLeft: 8, padding: '2px 8px', borderRadius: 999, backgroundColor: '#dcfce7', color: '#166534', fontSize: 12, fontWeight: 'bold', verticalAlign: 'middle' }}>
                          DNEVNO
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => handleIzmeniUnos(v)}
                        style={{ marginLeft: 10, padding: '4px 8px' }}
                      >
                        Izmeni
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {mod === 'evidencija' && (
            <div style={{ marginBottom: 20 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h3>🔄 Evidencija ulaza/izlaza</h3>
                <button onClick={() => { setMod(null); setPodmod(null); setPrikaziFormu(false) }} style={{ padding: '4px 10px' }}>← Nazad</button>
              </div>

              {!podmod && (
                <div style={{ display: 'flex', gap: 10, marginBottom: 20 }}>
                  <button onClick={() => { setPodmod('ulaz'); setPrikaziFormu(true) }} style={{ flex: 1, padding: 20, fontSize: 18, backgroundColor: '#16a34a', color: 'white', border: 'none', borderRadius: 8, cursor: 'pointer' }}>
                    ⬅️ ULAZ
                  </button>
                  <button onClick={() => { setPodmod('izlaz'); setPrikaziFormu(true) }} style={{ flex: 1, padding: 20, fontSize: 18, backgroundColor: '#dc2626', color: 'white', border: 'none', borderRadius: 8, cursor: 'pointer' }}>
                    ➡️ IZLAZ
                  </button>
                </div>
              )}

              {podmod && prikaziFormu && (
                <FormaUlazIzlaz
                  smenaId={smena.id}
                  portirId={korisnik?.id}
                  tipUnosa={podmod}
                  onSacuvano={handleSacuvano}
                  onOtkazi={() => { setPodmod(null); setPrikaziFormu(false) }}
                />
              )}

              <h4>Ulazi i izlazi ({ulaziIzlazi.length})</h4>
              {ulaziIzlazi.length === 0 ? (
                <p style={{ color: '#666' }}>Još nema ulaza/izlaza.</p>
              ) : (
                <ul style={{ listStyle: 'none', padding: 0 }}>
                  {ulaziIzlazi.map((v) => (
                    <li
                      key={v.id}
                      style={{
                        padding: 10,
                        paddingLeft: v.kategorija === 'dnevni' ? 8 : 10,
                        borderBottom: '1px solid #eee',
                        borderLeft: v.kategorija === 'dnevni' ? '4px solid #22c55e' : '4px solid transparent',
                        borderRadius: 4,
                        backgroundColor: v.kategorija === 'dnevni' ? '#f0fdf4' : 'transparent',
                      }}
                    >
                      <span style={{ color: v.tip_unosa === 'ulaz' ? '#16a34a' : '#dc2626', fontWeight: 'bold' }}>
                        {v.tip_unosa === 'ulaz' ? '⬅️ ULAZ' : '➡️ IZLAZ'}
                      </span>
                      {' '}— <strong>{v.tablica}</strong> — {v.tip_vozila}
                      {v.firme?.naziv && <> — {v.firme.naziv}</>}
                      {v.kategorija === 'dnevni' && (
                        <span style={{ display: 'inline-block', marginLeft: 8, padding: '2px 8px', borderRadius: 999, backgroundColor: '#dcfce7', color: '#166534', fontSize: 12, fontWeight: 'bold', verticalAlign: 'middle' }}>
                          DNEVNO
                        </span>
                      )}
                      <div style={{ fontSize: 12, color: '#666' }}>
                        {new Date(v.vreme).toLocaleString('sr-RS')}
                      </div>
                      {v.napomena && (
                        <div style={{ marginTop: 4, color: v.napomena.includes('PREKORAČENJE POTVRĐENO') ? '#b45309' : '#666', fontSize: 13 }}>
                          {v.napomena.includes('PREKORAČENJE POTVRĐENO') && <strong>⚠️ </strong>}
                          {v.napomena}
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() => handleIzmeniUnos(v)}
                        style={{ marginTop: 6, padding: '4px 8px' }}
                      >
                        Izmeni
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  )
}