export function sumirajNaplate(naplate) {
  const zbir = {
    broj: 0,
    iznos: 0,
    kes: { broj: 0, iznos: 0 },
    kartica: { broj: 0, iznos: 0 },
  }

  for (const naplata of naplate) {
    const iznos = Number(naplata.iznos)
    zbir.broj += 1
    zbir.iznos += iznos

    if (naplata.nacin_placanja === 'kes' || naplata.nacin_placanja === 'kartica') {
      zbir[naplata.nacin_placanja].broj += 1
      zbir[naplata.nacin_placanja].iznos += iznos
    }
  }

  return zbir
}
