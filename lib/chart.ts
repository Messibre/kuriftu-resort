/** Round numbers for the side of a chart, from 0 to at least max. */
export function niceTicks(max: number, about = 4): number[] {
  if (!(max > 0)) return [0, 1]
  const rough = max / about
  const power = 10 ** Math.floor(Math.log10(rough))
  const step = [1, 2, 2.5, 5, 10].map((unit) => unit * power).find((size) => size >= rough) ?? 10 * power
  const ticks = [0]
  while (ticks.at(-1)! < max - step * 1e-9) ticks.push(Number((ticks.length * step).toPrecision(12)))
  return ticks
}

/** Cuts a list into runs of neighbours that pass the test. A missing day makes a gap, never a guess. */
export function runs<Item>(items: Item[], keep: (item: Item) => boolean): { item: Item; index: number }[][] {
  const result: { item: Item; index: number }[][] = []
  let open = false
  items.forEach((item, index) => {
    if (!keep(item)) {
      open = false
      return
    }
    if (!open) result.push([])
    result.at(-1)!.push({ item, index })
    open = true
  })
  return result
}
