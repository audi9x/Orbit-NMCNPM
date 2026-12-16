const Excel = require('exceljs')
const zip = require('yauzl')
const { parse } = require('csv-parse/sync')

const MAX_ROWS = 2000,
  MAX_COLUMNS = 40,
  MAX_BYTES = 2 * 1024 * 1024
const codes = /^[\p{L}\p{N}][\p{L}\p{M}\p{N}._-]{0,31}$/u
const headers = new Map(
  Object.entries({
    mssv: 'code',
    masosinhvien: 'code',
    masinhvien: 'code',
    hoten: 'name',
    hovaten: 'name',
    lop: 'group',
    email: 'email',
    ghichu: 'note',
  })
)
class RosterFileError extends Error {}
const fail = (message) => {
  throw new RosterFileError(message)
}
function header(value) {
  return headers.get(
    String(value ?? '')
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/\p{M}/gu, '')
      .replace(/\s/g, '')
  )
}
function decode(bytes) {
  const encoding =
    bytes[0] === 255 && bytes[1] === 254
      ? 'utf-16le'
      : bytes[0] === 254 && bytes[1] === 255
        ? 'utf-16be'
        : 'utf-8'
  try {
    return new TextDecoder(encoding, { fatal: true }).decode(bytes)
  } catch {
    fail('CSV cần dùng UTF-8 hoặc UTF-16 có BOM.')
  }
}
function csvRows(bytes) {
  const source = decode(bytes)
  const options = {
    bom: true,
    relax_column_count: true,
    skip_empty_lines: true,
    max_record_size: 32768,
  }
  const delimiter = [',', ';', '\t']
    .map((d) => {
      try {
        const first = parse(source, { ...options, delimiter: d, to: 1 })[0] || []
        return { d, score: first.filter(header).length }
      } catch {
        return { d, score: -1 }
      }
    })
    .sort((a, b) => b.score - a.score)[0].d
  let records
  try {
    records = parse(source, { ...options, delimiter, info: true, raw: true, to: MAX_ROWS + 2 })
  } catch (e) {
    fail(
      'CSV không hợp lệ' +
        (Number.isInteger(e.lines) ? ' tại dòng ' + e.lines : '') +
        '. Kiểm tra dấu phân cách và dấu nháy.'
    )
  }
  if (records.length > MAX_ROWS + 1) fail('Tệp vượt 2.000 dòng sinh viên.')
  let nextLine = 1
  const breaks = (text) => (text.match(/\r\n|\r|\n/g) || []).length
  return records.map(({ record, raw }) => {
    const line = nextLine + breaks(raw.match(/^[\r\n]*/)[0])
    nextLine += breaks(raw)
    return { line, cells: record }
  })
}
async function checkWorkbook(bytes) {
  const file = await zip.fromBufferPromise(bytes)
  let total = 0,
    declared = 0
  try {
    if (file.entryCount > 256) fail('Tệp Excel có quá nhiều thành phần.')
    for await (const entry of file.eachEntry()) {
      if (entry.fileName.endsWith('/')) continue
      declared += entry.uncompressedSize
      if (declared > 16 * 1024 * 1024) fail('Tệp Excel vượt giới hạn 16 MiB sau giải nén.')
      const stream = await file.openReadStreamPromise(entry)
      for await (const chunk of stream) {
        total += chunk.length
        if (total > 16 * 1024 * 1024) fail('Tệp Excel vượt giới hạn 16 MiB sau giải nén.')
      }
    }
  } finally {
    file.close()
  }
}
function excelValue(cell, key) {
  const v = cell.value
  if (v == null) return ''
  if (typeof v === 'string') return v
  if (v.richText) return v.richText.map((x) => x.text).join('')
  if (v.hyperlink && key === 'email') {
    if (typeof v.text === 'string') return v.text
    if (Array.isArray(v.text?.richText)) return v.text.richText.map((x) => x.text).join('')
  }
  if (typeof v === 'number' && key === 'code') {
    if (!Number.isSafeInteger(v) || v < 0 || String(v).length > 15)
      throw Error('MSSV số không bảo toàn chính xác. Lưu ô dưới dạng văn bản.')
    const format = cell.numFmt || 'General'
    if (format === 'General' || format === '@') return String(v)
    if (/^0+$/.test(format) && format.length <= 32) return String(v).padStart(format.length, '0')
    throw Error('Định dạng số của MSSV chưa được hỗ trợ. Chuyển mã đang hiển thị sang văn bản.')
  }
  if (typeof v === 'number' && Number.isFinite(v)) return String(v)
  throw Error('Ô cần là giá trị văn bản, không dùng công thức, ngày hoặc giá trị lỗi.')
}
async function xlsxRows(bytes) {
  await checkWorkbook(bytes)
  const book = new Excel.Workbook()
  await book.xlsx.load(bytes)
  const sheets = book.worksheets.filter((s) => s.actualRowCount)
  if (sheets.length !== 1) fail('Tệp cần đúng một trang tính có dữ liệu.')
  const sheet = sheets[0]
  if (sheet.rowCount > MAX_ROWS + 1) fail('Tệp vượt 2.000 dòng sinh viên.')
  if (sheet.columnCount > MAX_COLUMNS) fail('Tệp vượt 40 cột.')
  const rows = []
  let keys
  sheet.eachRow((row, line) => {
    const errors = [],
      cells = []
    for (let i = 1; i <= row.cellCount; i++) {
      try {
        const cell = row.getCell(i)
        cells.push(
          !keys || keys[i - 1]
            ? excelValue(cell, keys?.[i - 1])
            : i > keys.length && cell.value != null && cell.type !== Excel.ValueType.Merge
              ? String(cell.text ?? cell.value).trim()
              : ''
        )
      } catch (e) {
        cells.push('')
        errors.push('Cột ' + i + ': ' + e.message)
      }
    }
    if (!keys) keys = cells.map(header)
    rows.push({ line, cells, errors })
  })
  return rows
}
async function readRosterFile(bytes, format) {
  if (!Buffer.isBuffer(bytes) || !bytes.length || bytes.length > MAX_BYTES)
    fail('Chọn tệp có dữ liệu, tối đa 2 MiB.')
  if (format !== 'csv' && format !== 'xlsx') fail('Chỉ hỗ trợ tệp .xlsx và .csv.')
  const raw = format === 'xlsx' ? await xlsxRows(bytes) : csvRows(bytes)
  if (!raw.length) fail('Tệp không có dữ liệu.')
  const [first, ...body] = raw,
    keys = first.cells.map(header),
    issues = [...(first.errors || [])]
  if (!keys.includes('code') || !keys.includes('name'))
    issues.push('Thiếu cột bắt buộc MSSV hoặc Họ tên.')
  if (first.cells.length > MAX_COLUMNS) issues.push('Tệp vượt 40 cột.')
  if (new Set(keys.filter(Boolean)).size !== keys.filter(Boolean).length)
    issues.push('Trùng cột thông tin trong tiêu đề.')
  const rows = []
  for (const row of body) {
    const errors = [...(row.errors || [])]
    if (row.cells.length > first.cells.length && row.cells.slice(first.cells.length).some(Boolean))
      errors.push('Dữ liệu nằm ngoài các cột có tiêu đề.')
    const fields = {}
    keys.forEach((k, i) => {
      if (k) fields[k] = String(row.cells[i] ?? '')
    })
    const code = (fields.code || '').normalize('NFC'),
      given = { name: (fields.name || '').trim().normalize('NFC') }
    if (!codes.test(code))
      errors.push('MSSV bắt buộc, tối đa 32 ký tự chữ/số, dấu chấm, gạch ngang hoặc gạch dưới.')
    if (!given.name || given.name.length > 150) errors.push('Họ tên bắt buộc, tối đa 150 ký tự.')
    for (const key of ['group', 'email', 'note'])
      if (Object.hasOwn(fields, key)) given[key] = fields[key].trim().normalize('NFC')
    if (
      given.email &&
      (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(given.email) || given.email.length > 254)
    )
      errors.push('Email không hợp lệ.')
    if ((given.group || '').length > 120 || (given.note || '').length > 500)
      errors.push('Lớp tối đa 120 ký tự, ghi chú tối đa 500 ký tự.')
    if (Object.values(given).some((v) => /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/u.test(v)))
      errors.push('Thông tin có ký tự điều khiển không hợp lệ.')
    rows.push({ line: row.line, code, given, errors })
  }
  if (!rows.length) issues.push('Tệp chưa có dòng sinh viên.')
  const counts = new Map()
  for (const r of rows) counts.set(r.code, (counts.get(r.code) || 0) + 1)
  for (const r of rows)
    if (r.code && counts.get(r.code) > 1) r.errors.push('Trùng MSSV trong cùng tệp.')
  return { issues, rows }
}
module.exports = { readRosterFile, RosterFileError, validCode: (v) => typeof v === 'string' && codes.test(v) }
