import { withCheckDigit } from './ean13'

export type Product = {
  id: string
  name: string
  unit: string
  price: number
  /** 13-digit EAN, check digit computed. */
  code: string
}

export const PRODUCTS: Product[] = [
  { id: 'urea', name: 'ปุ๋ยยูเรีย 46-0-0', unit: 'กระสอบ 50 กก.', price: 890, code: withCheckDigit('885012345601') },
  { id: 'npk', name: 'ปุ๋ยสูตร 15-15-15', unit: 'กระสอบ 50 กก.', price: 1050, code: withCheckDigit('885098762210') },
  { id: 'seed', name: 'เมล็ดพันธุ์ข้าวหอมมะลิ 105', unit: 'ถุง 25 กก.', price: 650, code: withCheckDigit('885044419032') },
  { id: 'trich', name: 'ไตรโคเดอร์มา ชนิดผง', unit: 'ถุง 1 กก.', price: 180, code: withCheckDigit('885077008815') },
  { id: 'bio', name: 'ปุ๋ยอินทรีย์ชีวภาพ', unit: 'กระสอบ 25 กก.', price: 290, code: withCheckDigit('885031850427') },
]

export const START_TOTAL = 12480
