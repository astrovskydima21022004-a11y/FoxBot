const { app, safeStorage } = require('electron')
const fs = require('node:fs')
const path = require('node:path')

const targets = [
  'C:\\Users\\Дмитрий\\AppData\\Roaming\\foxbot-launcher',
  'C:\\Users\\Дмитрий\\AppData\\Roaming\\FoxBot'
]

const payload = JSON.stringify({
  url: 'https://bot-1796904170-3258-denbravo.bothost.tech',
  key: 'c40a4fecbac03306b4baf12aa77b44359ea7474c0e844c0f692669243e25bcd4'
})

app.whenReady().then(() => {
  const data = safeStorage.isEncryptionAvailable()
    ? safeStorage.encryptString(payload)
    : Buffer.from(payload, 'utf8')
  for (const dir of targets) {
    try {
      fs.mkdirSync(dir, { recursive: true })
      const file = path.join(dir, 'remote-config.bin')
      fs.writeFileSync(file, data)
      console.log('written', file, data.length)
    } catch (error) {
      console.error('failed', dir, error.message)
    }
  }
  app.quit()
})
