import { useEffect, useRef } from 'react'
import { supabase } from './supabaseClient'

export function useAutomatskoPopunjavanje(tablica, setFirmaId, setTipVozila, setKategorija) {
  const timerRef = useRef(null)
  const poslednjaTablicaRef = useRef('')

  useEffect(() => {
    if (timerRef.current) clearTimeout(timerRef.current)

    if (!tablica || tablica.length < 4) return
    if (tablica === 'NEPOZNATO') return
    if (tablica === poslednjaTablicaRef.current) return

    timerRef.current = setTimeout(async () => {
      poslednjaTablicaRef.current = tablica

      const { data, error } = await supabase
        .from('vozila')
        .select('firma_id, tip_vozila, kategorija')
        .eq('tablica', tablica)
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