import { supabase } from './supabaseClient'

// Nađi korisnika po auth_id
export async function nadjiKorisnika(authId) {
  const { data, error } = await supabase
    .from('korisnici')
    .select('id, ime, uloga')
    .eq('auth_id', authId)
    .maybeSingle()

  if (error) throw error
  return data
}

// Odredi koja je smena aktivna na osnovu trenutnog vremena
export function odrediAktivnuSmenu() {
  const sada = new Date()
  const sat = sada.getHours()
  const vreme = sat + sada.getMinutes() / 60

  // Dnevna: 06:00–20:00 (primarna 07–19, tolerancija 1h)
  if (vreme >= 6 && vreme < 20) {
    return { tip: 'dnevna', datum: sada.toISOString().slice(0, 10) }
  }

  // Noćna: 18:00–08:00
  if (vreme >= 18) {
    return { tip: 'nocna', datum: sada.toISOString().slice(0, 10) }
  }
  if (vreme < 8) {
    const juce = new Date(sada)
    juce.setDate(juce.getDate() - 1)
    return { tip: 'nocna', datum: juce.toISOString().slice(0, 10) }
  }

  return { tip: 'dnevna', datum: sada.toISOString().slice(0, 10) }
}

export async function nadjiAktivnuSmenu(portirId) {
  const { data, error } = await supabase
    .from('smene')
    .select('id, vreme_pocetka, status, tip_smene, datum')
    .eq('portir_id', portirId)
    .eq('status', 'u_toku')
    .order('vreme_pocetka', { ascending: false })
    .limit(1)

  if (error) throw error
  return data?.[0] || null
}

// Nađi ili kreiraj smenu — automatski zatvori suprotnu, ponovo otvori završenu
export async function nadjiIliKreirajSmenu(portirId) {
  const aktivna = odrediAktivnuSmenu()
  if (!aktivna) {
    throw new Error('Trenutno nije vreme ni za jednu smenu.')
  }

  const suprotna = aktivna.tip === 'dnevna' ? 'nocna' : 'dnevna'

  // 1. Zatvori sve smene suprotnog tipa koje su još u_toku
  const { error: errZatvori } = await supabase
    .from('smene')
    .update({
      status: 'zavrsena',
      vreme_kraja: new Date().toISOString()
    })
    .eq('status', 'u_toku')
    .eq('tip_smene', suprotna)

  if (errZatvori) throw errZatvori

  // 2. Proveri da li ta smena već postoji za tog portira i taj datum
  const { data: postojeca, error: errPretraga } = await supabase
    .from('smene')
    .select('id, vreme_pocetka, status, tip_smene, datum')
    .eq('portir_id', portirId)
    .eq('datum', aktivna.datum)
    .eq('tip_smene', aktivna.tip)
    .maybeSingle()

  if (errPretraga) throw errPretraga

  if (postojeca) {
    if (postojeca.status === 'zavrsena') {
      // Ako je završena, ali smo još uvek u vremenskom okviru — ponovo otvori
      const { data: ponovoOtvorena, error: errOtvori } = await supabase
        .from('smene')
        .update({
          status: 'u_toku',
          vreme_kraja: null
        })
        .eq('id', postojeca.id)
        .select()
        .single()

      if (errOtvori) throw errOtvori
      return ponovoOtvorena
    }
    return postojeca
  }

  // 3. Kreiraj novu smenu
  const { data, error } = await supabase
    .from('smene')
    .insert({
      portir_id: portirId,
      datum: aktivna.datum,
      tip_smene: aktivna.tip,
      status: 'u_toku'
    })
    .select()
    .single()

  if (error) throw error
  return data
}

// Završi smenu
export async function zavrsiSmenu(smenaId) {
  const { error } = await supabase
    .from('smene')
    .update({
      status: 'zavrsena',
      vreme_kraja: new Date().toISOString()
    })
    .eq('id', smenaId)

  if (error) throw error
}