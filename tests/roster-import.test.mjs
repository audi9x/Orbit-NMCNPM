import test from 'node:test'
import assert from 'node:assert/strict'
import Excel from 'exceljs'
import parser from '../apps/api/src/roster-file.cjs'
const read = (data, format = 'csv') => parser.readRosterFile(Buffer.from(data), format)

test('CSV giữ mã, NFC, vị trí dòng thật, cột vắng và ô rỗng', async () => {
  const { issues, rows } = await read(
    '\uFEFFMSSV;Họ tên;Ghi chú\r\n001A;' +
      'Nguyễn Ánh'.normalize('NFD') +
      ';"Hai\r\ndòng"\r\n001a;Ấn;\r\n'
  )
  assert.deepEqual(issues, [])
  assert.deepEqual(
    rows.map((r) => [r.code, r.line, r.errors]),
    [
      ['001A', 2, []],
      ['001a', 4, []],
    ]
  )
  assert.deepEqual(rows[0].given, { name: 'Nguyễn Ánh', note: 'Hai\r\ndòng' })
  assert.deepEqual(rows[1].given, { name: 'Ấn', note: '' })
  const utf16 = await read(Buffer.from('\uFEFFMSSV\tHọ tên\n0001\tDiễm', 'utf16le'))
  assert.equal(utf16.rows[0].code, '0001')
})
test('CSV báo tất cả dòng trùng, cột lỗi và giới hạn', async () => {
  const { rows } = await read('MSSV,Họ tên,Email\n004,An,\n004,An,\n,,bad\n A,Vi,\n')
  assert.ok(rows.slice(0, 2).every((r) => r.errors.some((x) => x.includes('Trùng'))))
  assert.equal(rows[2].errors.length, 3)
  assert.ok(rows[3].errors.length)
  const blank = await read('MSSV,Họ tên\r\n\r\n,\r\n001,Bình\r\n')
  assert.deepEqual(
    blank.rows.map((r) => [r.line, r.errors.length]),
    [
      [3, 2],
      [4, 0],
    ]
  )
  assert.ok((await read('MSSV,Email\n003,\n')).issues.length)
  assert.ok((await read('MSSV,Họ tên,Họ và tên\n003,A,B\n')).issues.length)
  await assert.rejects(
    read('MSSV,Họ tên\n' + Array.from({ length: 2001 }, (_, i) => i + ',An').join('\n')),
    /2.000/
  )
  await assert.rejects(read(Buffer.alloc(2 * 1024 * 1024 + 1)), /2 MiB/)
  await assert.rejects(read(Buffer.from([255, 127])), /UTF-8/)
})
test('XLSX bảo toàn ô text và mặt nạ 0, báo công thức và mã số không thể biểu diễn chắc chắn', async () => {
  const book = new Excel.Workbook(),
    sheet = book.addWorksheet('Lớp')
  sheet.addRows([
    ['MSSV', 'Họ tên'],
    ['0007', 'Kiều'],
    [42, 'Thư'],
    [7, 'Sơn'],
    [{ formula: '1+1', result: 2 }, 'Như'],
    [42.3, 'Hà'],
  ])
  sheet.getCell('A3').numFmt = '000000'
  const r = await read(await book.xlsx.writeBuffer(), 'xlsx')
  assert.deepEqual(
    r.rows.slice(0, 3).map((x) => [x.code, x.errors]),
    [
      ['0007', []],
      ['000042', []],
      ['7', []],
    ]
  )
  assert.ok(r.rows.slice(3).every((x) => x.errors.length))
  await assert.rejects(read('not an xlsx', 'xlsx'))
})
test('XLSX báo dữ liệu ngoài cột tiêu đề và bỏ qua cột phụ có tiêu đề', async () => {
  const book = new Excel.Workbook(),
    sheet = book.addWorksheet('Lớp')
  sheet.addRows([
    ['STT', 'MSSV', 'Họ tên'],
    [1, '001', 'An'],
    [2, '002', 'Bình', 'thừa'],
    [3, '003', 'Chi', null, '  '],
    [4, '004', 'Dũng', null, 5],
    [5, '005', 'Em'],
  ])
  sheet.mergeCells('C6:D6')
  const r = await read(await book.xlsx.writeBuffer(), 'xlsx')
  assert.deepEqual(r.issues, [])
  assert.deepEqual(
    r.rows.map((x) => [x.line, x.code, x.errors]),
    [
      [2, '001', []],
      [3, '002', ['Dữ liệu nằm ngoài các cột có tiêu đề.']],
      [4, '003', []],
      [5, '004', ['Dữ liệu nằm ngoài các cột có tiêu đề.']],
      [6, '005', []],
    ]
  )
})
test('XLSX đọc email hyperlink mailto dạng chuỗi và richText', async () => {
  const book = new Excel.Workbook(),
    sheet = book.addWorksheet('Lớp')
  sheet.addRows([
    ['MSSV', 'Họ tên', 'Email'],
    ['001', 'An', { text: 'an@example.com', hyperlink: 'mailto:an@example.com' }],
    [
      '002',
      'Bình',
      {
        text: { richText: [{ text: 'binh@' }, { font: { bold: true }, text: 'example.com' }] },
        hyperlink: 'mailto:binh@example.com',
      },
    ],
  ])
  const r = await read(await book.xlsx.writeBuffer(), 'xlsx')
  assert.deepEqual(
    r.rows.map((x) => [x.given.email, x.errors]),
    [
      ['an@example.com', []],
      ['binh@example.com', []],
    ]
  )
})
test('CSV UTF-16BE có BOM, chuẩn hóa NFC cho MSSV và từ chối khoảng trắng dư', async () => {
  const utf16be = await read(Buffer.from('\uFEFFMSSV,Họ tên\n0001,Diễm\n', 'utf16le').swap16())
  assert.deepEqual(
    utf16be.rows.map((r) => [r.code, r.given.name, r.errors]),
    [['0001', 'Diễm', []]]
  )
  const { rows } = await read(
    'MSSV,Họ tên\n' + 'Ấn01'.normalize('NFD') + ',An\nẤn02,Bình\nẤn01,Chi\n Ấn03,Dũng\nẤn04 ,Hà\n'
  )
  assert.deepEqual(
    rows.map((r) => r.code),
    ['Ấn01', 'Ấn02', 'Ấn01', ' Ấn03', 'Ấn04 ']
  )
  assert.ok([rows[0], rows[2]].every((r) => r.errors.some((x) => x.includes('Trùng'))))
  assert.deepEqual(rows[1].errors, [])
  assert.ok(rows.slice(3).every((r) => r.errors.some((x) => x.startsWith('MSSV'))))
})
