const fs = require('fs')
const dir = 'dist/assets'
const file = fs.readdirSync(dir).find(name => name.endsWith('.css'))
const css = fs.readFileSync(`${dir}/${file}`, 'utf8')

const tokens = [
  '.text-white\\/35',
  '.text-white\\/30',
  '.text-white\\/25',
  '.border-white\\/6',
  '.border-white\\/8',
  '.bg-white\\/6',
  '.bg-white\\/\\[0\\.018\\]',
]

for (const token of tokens) {
  const index = css.indexOf(token)
  console.log(token, '=>', index)
  if (index >= 0) console.log('   ', css.slice(index, index + 170))
}
