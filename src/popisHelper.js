export function izracunajMaksimumPoDanuISmeni(zapisi) {
  const poDanu = new Map()

  for (const zapis of zapisi) {
    const dan = zapis.vreme?.slice(0, 10)
    if (!dan || !zapis.tablica) continue

    if (!poDanu.has(dan)) poDanu.set(dan, new Map())
    const smene = poDanu.get(dan)
    const smenaId = zapis.smena_id ?? 'bez-smene'
    if (!smene.has(smenaId)) smene.set(smenaId, new Set())
    smene.get(smenaId).add(zapis.tablica)
  }

  return new Map(
    [...poDanu.entries()].map(([dan, smene]) => [
      dan,
      Math.max(0, ...[...smene.values()].map(tablice => tablice.size)),
    ]),
  )
}
