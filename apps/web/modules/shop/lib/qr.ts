/**
 * A QR code for a link, drawn here so that nobody's shop address is sent to an
 * outside service. Byte mode at error correction level M (15% may be damaged),
 * versions 1 to 10: up to 213 bytes, far more than a shop address needs.
 * Follows ISO/IEC 18004.
 */

/** Per version: check bytes in each block, then data bytes of every block. */
const BLOCKS: Array<{ ecc: number; data: number[] }> = [
  { ecc: 10, data: [16] },
  { ecc: 16, data: [28] },
  { ecc: 26, data: [44] },
  { ecc: 18, data: [32, 32] },
  { ecc: 24, data: [43, 43] },
  { ecc: 16, data: [27, 27, 27, 27] },
  { ecc: 18, data: [31, 31, 31, 31] },
  { ecc: 22, data: [38, 38, 39, 39] },
  { ecc: 22, data: [36, 36, 36, 37, 37] },
  { ecc: 26, data: [43, 43, 43, 43, 44] },
]

const ALIGNMENT = [
  [],
  [6, 18],
  [6, 22],
  [6, 26],
  [6, 30],
  [6, 34],
  [6, 22, 38],
  [6, 24, 42],
  [6, 26, 46],
  [6, 28, 50],
]

/* ── error correction ──────────────────────────────────────────────────── */

const EXP: number[] = []
const LOG: number[] = []

for (let power = 0, value = 1; power < 255; power += 1) {
  EXP[power] = value
  LOG[value] = power
  value = value & 128 ? (value << 1) ^ 0x11d : value << 1
}

const multiply = (left: number, right: number) =>
  left && right ? EXP[(LOG[left]! + LOG[right]!) % 255]! : 0

const generatorOf = (degree: number) => {
  let polynomial = [1]

  for (let power = 0; power < degree; power += 1) {
    const next = [...polynomial, 0]
    polynomial.forEach((term, index) => {
      next[index + 1]! ^= multiply(term, EXP[power]!)
    })
    polynomial = next
  }

  return polynomial.slice(1)
}

const checkBytes = (data: number[], degree: number) => {
  const generator = generatorOf(degree)
  const rest = Array<number>(degree).fill(0)

  for (const byte of data) {
    const factor = byte ^ rest.shift()!
    rest.push(0)
    generator.forEach((term, index) => {
      rest[index]! ^= multiply(term, factor)
    })
  }

  return rest
}

/* ── the bits ──────────────────────────────────────────────────────────── */

const encode = (text: string) => {
  const bytes = Array.from(new TextEncoder().encode(text))
  const lengthBits = (version: number) => (version < 10 ? 8 : 16)
  const capacity = (version: number) =>
    BLOCKS[version - 1]!.data.reduce((sum, size) => sum + size, 0)
  const version = BLOCKS.findIndex(
    (_, index) =>
      4 + lengthBits(index + 1) + bytes.length * 8 <= capacity(index + 1) * 8
  )

  if (version < 0) {
    throw new Error("The link is too long for a QR code.")
  }

  const bits: number[] = []
  const push = (value: number, length: number) => {
    for (let bit = length - 1; bit >= 0; bit -= 1) {
      bits.push((value >> bit) & 1)
    }
  }
  const total = capacity(version + 1)

  push(0b0100, 4)
  push(bytes.length, lengthBits(version + 1))
  bytes.forEach((byte) => push(byte, 8))
  push(0, Math.min(4, total * 8 - bits.length))
  push(0, (8 - (bits.length % 8)) % 8)

  const data: number[] = []
  for (let index = 0; index < bits.length; index += 8) {
    data.push(parseInt(bits.slice(index, index + 8).join(""), 2))
  }
  for (let pad = 0xec; data.length < total; pad ^= 0xec ^ 0x11) {
    data.push(pad)
  }

  // Blocks are woven together so that one scratch is spread over all of them.
  const { ecc, data: sizes } = BLOCKS[version]!
  let offset = 0
  const blocks = sizes.map((size) => data.slice(offset, (offset += size)))
  const checks = blocks.map((block) => checkBytes(block, ecc))
  const weave = (parts: number[][]) =>
    Array.from(
      { length: Math.max(...parts.map((part) => part.length)) },
      (_, index) =>
        parts.flatMap((part) => (index < part.length ? [part[index]!] : []))
    ).flat()

  return {
    version: version + 1,
    codewords: [...weave(blocks), ...weave(checks)],
  }
}

/* ── the picture ───────────────────────────────────────────────────────── */

const MASKS: Array<(row: number, column: number) => boolean> = [
  (row, column) => (row + column) % 2 === 0,
  (row) => row % 2 === 0,
  (_row, column) => column % 3 === 0,
  (row, column) => (row + column) % 3 === 0,
  (row, column) => (Math.floor(row / 2) + Math.floor(column / 3)) % 2 === 0,
  (row, column) => ((row * column) % 2) + ((row * column) % 3) === 0,
  (row, column) => (((row * column) % 2) + ((row * column) % 3)) % 2 === 0,
  (row, column) => (((row + column) % 2) + ((row * column) % 3)) % 2 === 0,
]

const withRemainder = (value: number, length: number, divisor: number) => {
  let rest = value
  for (let index = 0; index < length; index += 1) {
    rest = (rest << 1) ^ ((rest >> (length - 1)) * divisor)
  }
  return (value << length) | rest
}

/** How hard a pattern is to scan; the standard's four rules. */
const penaltyOf = (grid: boolean[][]) => {
  const size = grid.length
  let penalty = 0
  let dark = 0

  for (const lines of [
    grid,
    grid.map((_, column) => grid.map((row) => row[column]!)),
  ]) {
    for (const line of lines) {
      let run = 0
      line.forEach((cell, index) => {
        run = index && cell === line[index - 1] ? run + 1 : 1
        penalty += run === 5 ? 3 : run > 5 ? 1 : 0
      })
      const text = line.map((cell) => (cell ? "1" : "0")).join("")
      for (let index = 0; index + 11 <= size; index += 1) {
        const part = text.slice(index, index + 11)
        penalty += part === "10111010000" || part === "00001011101" ? 40 : 0
      }
    }
  }

  grid.forEach((row, y) =>
    row.forEach((cell, x) => {
      dark += cell ? 1 : 0
      if (
        y + 1 < size &&
        x + 1 < size &&
        cell === row[x + 1] &&
        cell === grid[y + 1]![x] &&
        cell === grid[y + 1]![x + 1]
      ) {
        penalty += 3
      }
    })
  )

  return (
    penalty + Math.floor(Math.abs((dark * 100) / (size * size) - 50) / 5) * 10
  )
}

/** The code as rows of cells, true for dark, without its quiet border. */
export const createQrCode = (text: string): boolean[][] => {
  const { version, codewords } = encode(text)
  const size = 17 + version * 4
  const grid = Array.from({ length: size }, () =>
    Array<boolean>(size).fill(false)
  )
  const fixed = grid.map((row) => [...row])
  const set = (row: number, column: number, dark: boolean) => {
    if (row >= 0 && column >= 0 && row < size && column < size) {
      grid[row]![column] = dark
      fixed[row]![column] = true
    }
  }

  for (let index = 0; index < size; index += 1) {
    set(6, index, index % 2 === 0)
    set(index, 6, index % 2 === 0)
  }

  for (const [top, left] of [
    [3, 3],
    [3, size - 4],
    [size - 4, 3],
  ] as const) {
    for (let y = -4; y <= 4; y += 1) {
      for (let x = -4; x <= 4; x += 1) {
        const ring = Math.max(Math.abs(y), Math.abs(x))
        set(top + y, left + x, ring !== 2 && ring !== 4)
      }
    }
  }

  const centres = ALIGNMENT[version - 1]!
  const last = centres.length - 1
  centres.forEach((row, i) =>
    centres.forEach((column, j) => {
      // Three corners already hold the big squares.
      if (
        (i === 0 && j === 0) ||
        (i === 0 && j === last) ||
        (i === last && j === 0)
      ) {
        return
      }
      for (let y = -2; y <= 2; y += 1) {
        for (let x = -2; x <= 2; x += 1) {
          set(row + y, column + x, Math.max(Math.abs(y), Math.abs(x)) !== 1)
        }
      }
    })
  )

  if (version >= 7) {
    const bits = withRemainder(version, 12, 0x1f25)
    for (let index = 0; index < 18; index += 1) {
      const dark = ((bits >> index) & 1) === 1
      const far = size - 11 + (index % 3)
      const near = Math.floor(index / 3)
      set(near, far, dark)
      set(far, near, dark)
    }
  }

  const drawFormat = (mask: number) => {
    // Level M is 00, so the five bits are the mask's number alone.
    const bits = withRemainder(mask, 10, 0x537) ^ 0x5412
    const bit = (index: number) => ((bits >> index) & 1) === 1

    for (let index = 0; index <= 5; index += 1) set(index, 8, bit(index))
    set(7, 8, bit(6))
    set(8, 8, bit(7))
    set(8, 7, bit(8))
    for (let index = 9; index < 15; index += 1) set(8, 14 - index, bit(index))
    for (let index = 0; index < 8; index += 1) {
      set(8, size - 1 - index, bit(index))
    }
    for (let index = 8; index < 15; index += 1) {
      set(size - 15 + index, 8, bit(index))
    }
    set(size - 8, 8, true)
  }

  drawFormat(0)

  let position = 0
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5
    for (let step = 0; step < size; step += 1) {
      for (const column of [right, right - 1]) {
        const isUpward = ((right + 1) & 2) === 0
        const row = isUpward ? size - 1 - step : step
        if (!fixed[row]![column] && position < codewords.length * 8) {
          grid[row]![column] =
            ((codewords[position >> 3]! >> (7 - (position & 7))) & 1) === 1
          position += 1
        }
      }
    }
  }

  const dataCells = fixed.map((row) => row.map((cell) => !cell))
  const masked = (mask: number) => {
    drawFormat(mask)
    return grid.map((row, y) =>
      row.map((cell, x) =>
        dataCells[y]![x] ? cell !== MASKS[mask]!(y, x) : cell
      )
    )
  }

  return MASKS.map((_, mask) => masked(mask))
    .map((candidate) => ({ candidate, penalty: penaltyOf(candidate) }))
    .sort((left, right) => left.penalty - right.penalty)[0]!.candidate
}
