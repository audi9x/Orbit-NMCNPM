import { BadRequestException, UnprocessableEntityException } from '@nestjs/common'

const viUnits = 'khong mot hai ba bon nam sau bay tam chin'.split(' ')
const enUnits = 'zero one two three four five six seven eight nine'.split(' ')
const words = new Map<string, number>()
for (const names of [viUnits.join(' ') + ' muoi', enUnits.join(' ') + ' ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen']) {
  names.split(' ').forEach((name, value) => words.set(name, value))
}
words.set('tu', 4)
words.set('lam', 5)
const tens = ['','','twenty','thirty','forty','fifty','sixty','seventy','eighty','ninety']
for (let ten = 1; ten < 10; ten++) {
  const prefix = ten === 1 ? 'muoi' : viUnits[ten] + ' muoi'
  words.set(prefix, ten * 10)
  if (ten > 1) words.set(tens[ten], ten * 10)
  for (let unit = 1; unit < 10; unit++) {
    const value = ten * 10 + unit
    words.set(prefix + ' ' + viUnits[unit], value)
    if (unit === 4) words.set(prefix + ' tu', value)
    if (unit === 5) words.set(prefix + ' lam', value)
    if (ten > 1) words.set(tens[ten] + ' ' + enUnits[unit], value)
  }
}
words.set('hundred', 100)
words.set('tram', 100)

const numeral = '(?:[+-]?\\d+(?:[.,]\\d+)?|' + [...words.keys()].sort((a,b) => b.length-a.length).join('|') + ')'
const unit = '(?:slides?|trang(?: (?:trinh )?chieu)?)'
const beforeUnit = new RegExp('(?<![\\w.,])(' + numeral + ')\\s+' + unit + '\\b', 'g')
const labelled = new RegExp('\\b(?:so (?:luong )?' + unit + '|(?:total )?slide count|number of slides)\\s*(?:(?:la|of|is)\\s+|[:=]\\s*)?(' + numeral + ')\\b')
const quantity = new RegExp('\\b' + numeral + '\\b')
export type SlideTarget = { expected: number; defaulted: boolean }

function checked(expected: number): SlideTarget {
  if (!Number.isSafeInteger(expected) || expected < 2 || expected > 20) throw new BadRequestException('AI_REQUEST_COUNT_RANGE')
  return { expected, defaulted: false }
}
export function requestedSlideCount(instruction: string): SlideTarget | undefined {
  const text = instruction.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/gi, 'd')
    .toLowerCase().replace(/([a-z\d])-(?=[a-z])/g, '$1 ').replace(/\s+/g, ' ')
  const label = labelled.exec(text)
  const counts = label ? [label[1]] : [...text.matchAll(beforeUnit)].map(m => m[1])
  const values = new Set(counts.map(n => words.get(n) ?? Number(n.replace(',', '.'))))
  if (label || (values.size === 1 && !/\b(each|every|moi|per|thay vi|instead of|nguon|source)\b/.test(text)))
    return checked([...values][0])
  if (values.size || (quantity.test(text) && /\b(slides?|trang|tong cong|in total)\b/.test(text)))
    return undefined // Multiple totals, a distribution, or a count separated from its unit.
  return { expected: 5, defaulted: true }
}

export function interpretedSlideCount(intent: {quote?: unknown; count?: unknown} | null, instruction: string): SlideTarget {
  if (intent?.count === 0 && intent.quote === '') return {expected:5, defaulted:true}
  // Require evidence in the request, independently of the number of generated slides.
  if (typeof intent?.quote !== 'string' || !intent.quote.trim() || !instruction.includes(intent.quote)
      || typeof intent.count !== 'number' || !Number.isSafeInteger(intent.count) || intent.count < 1)
    throw new UnprocessableEntityException('AI_INVALID_OUTPUT')
  return checked(intent.count)
}
