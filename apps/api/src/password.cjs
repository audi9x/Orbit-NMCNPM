const { argon2, randomBytes, timingSafeEqual } = require('node:crypto')
const { promisify } = require('node:util')

const derive = promisify(argon2)
const format = /^[a-f0-9]{32}\.[a-f0-9]{64}$/i
const dummyHash = '00'.repeat(16) + '.' + '00'.repeat(32)

/** @param {string} password @param {Buffer} salt @returns {Promise<Buffer>} */
function digest(password, salt) {
  return derive('argon2id', {
    message: password,
    nonce: salt,
    parallelism: 1,
    memory: 19456,
    passes: 2,
    tagLength: 32,
  })
}

/** @param {string} password */
async function hashPassword(password) {
  const salt = randomBytes(16)
  return salt.toString('hex') + '.' + (await digest(password, salt)).toString('hex')
}

/** @param {string} password @param {unknown} stored */
async function verifyPassword(password, stored) {
  const valid = typeof stored === 'string' && format.test(stored)
  const [salt, expected] = (valid ? stored : dummyHash).split('.')
  const actual = await digest(password, Buffer.from(salt, 'hex'))
  return timingSafeEqual(actual, Buffer.from(expected, 'hex')) && valid
}

module.exports = { hashPassword, verifyPassword }
