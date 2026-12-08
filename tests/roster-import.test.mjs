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
