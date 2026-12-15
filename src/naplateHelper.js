export function sumirajNaplate(naplate) {
  return naplate.reduce(
    (zbir, naplata) => ({
      broj: zbir.broj + 1,
      iznos: zbir.iznos + Number(naplata.iznos),
    }),
    { broj: 0, iznos: 0 },
  )
}
