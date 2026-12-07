const CENA_PO_PERIODU = 1000
const SAT = 60 * 60 * 1000
const DAN = 24 * SAT

export function izracunajCenu(vremeUlaska, trenutnoVreme) {
  const protekloVreme = Math.max(0, trenutnoVreme - new Date(vremeUlaska).getTime())
  const dodatniPeriodi = Math.max(0, Math.ceil((protekloVreme - 25 * SAT) / DAN))
  return CENA_PO_PERIODU * (1 + dodatniPeriodi)
}
