const { app } = require('electron')
const { setDataDir } = require('../bot/data-dir.cjs')

setDataDir(() => app.getPath('userData'))

module.exports = require('../bot/bot.cjs')