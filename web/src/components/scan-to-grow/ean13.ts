// A real EAN-13 encoder: every product in the demo carries a valid,
// scannable barcode (Thailand's GS1 prefix, 885), and its bars become the field.

const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011']
const G = ['0100111', '0110011', '0011011', '0100001', '0011101', '0111001', '0000101', '0010001', '0001001', '0010111']
const R = ['1110010', '1100110', '1101100', '1000010', '1011100', '1001110', '1010000', '1000100', '1001000', '1110100']
const PARITY = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL']

/** Modules (narrowest bar widths) across an EAN-13 symbol, guards included. */
export const MODULES = 95

export type Bar = { start: number; width: number }

export function withCheckDigit(code12: string): string {
  let sum = 0
  for (let i = 0; i < 12; i++) sum += Number(code12[i]) * (i % 2 === 0 ? 1 : 3)
  return code12 + ((10 - (sum % 10)) % 10)
}

/** The 30 bars of a 13-digit code, in modules from the symbol's left edge. */
export function encodeEan13(code13: string): Bar[] {
  const d = code13.split('').map(Number)
  const parity = PARITY[d[0]]
  let modules = '101'
  for (let i = 1; i <= 6; i++) modules += (parity[i - 1] === 'L' ? L : G)[d[i]]
  modules += '01010'
  for (let i = 7; i <= 12; i++) modules += R[d[i]]
  modules += '101'

  const bars: Bar[] = []
  for (let i = 0; i < modules.length; ) {
    if (modules[i] !== '1') {
      i++
      continue
    }
    let j = i
    while (modules[j] === '1') j++
    bars.push({ start: i, width: j - i })
    i = j
  }
  return bars
}

/** Where each of the 13 human-readable digits is printed, in modules. */
export const DIGIT_CENTERS = [
  -5, // the first digit sits in the left quiet zone
  ...Array.from({ length: 6 }, (_, i) => 3 + 7 * i + 3.5),
  ...Array.from({ length: 6 }, (_, i) => 50 + 7 * i + 3.5),
]
