import { useEffect, useRef } from 'react'
import { supabase } from './supabaseClient'
import { ocistiTablicu } from './tablicaHelper'

export function useAutomatskoPopunjavanje(tablica, setFirmaId, setTipVozila, setKategorija) {
  const timerRef = useRef(null)
  const poslednjaTablicaRef = useRef('')

  useEffect(() => {
    if (timerRef.current) clearTimeout(timerRef.current)

    if (!tablica || tablica.length < 4) return

    // Očisti tablicu pre pretrage (ukloni razmake, crtice, velika slova)
    const ociscena = ocistiTablicu(tablica)
    if (ociscena === 'NEPOZNATO') return
    if (ociscena === poslednjaTablicaRef.current) return

    timerRef.current = setTimeout(async () => {
      poslednjaTablicaRef.current = ociscena

      const { data, error } = await supabase
        .from('vozila')
        .select('firma_id, tip_vozila, kategorija')
        .eq('tablica', ociscena)
        .maybeSingle()

      if (error || !data) return

      if (data.firma_id) setFirmaId(data.firma_id)
      if (data.tip_vozila) setTipVozila(data.tip_vozila)
      if (data.kategorija) setKategorija(data.kategorija)
    }, 500)

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current)
    }
  }, [tablica, setFirmaId, setTipVozila, setKategorija])
}