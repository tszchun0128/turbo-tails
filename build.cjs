// Produce a portable game with no file, server or network dependencies.
const { readFileSync, writeFileSync } = require('node:fs')
const path = require('node:path')
const read = file => readFileSync(path.join(__dirname, file), 'utf8')
const css = read('style.css').replace(/url\((vendor\/[^)]+\.woff2)\)/g, (_,file) => {
  const encoded = readFileSync(path.join(__dirname,file)).toString('base64')
  return 'url(data:font/woff2;base64,' + encoded + ')'
})
const notices = ['three','lilita-one','rubik'].map(name=>read('vendor/'+name+'.LICENSE.txt')).join('\n')
const html = read('index.html')
  .replace('<link rel="stylesheet" href="style.css">', () => '<style>\n'+css+'\n</style>')
  .replace(/<script src="([^"]+)"><\/script>/g, (_,file) =>
    '<script>\n'+read(file).replace(/<\/script/gi,'<\\/script')+'\n</script>')
  .replace('</body>', () => '<!-- Bundled software and font licenses\n'+notices+'-->\n</body>')
writeFileSync(path.join(__dirname,'Turbo Tails.html'), html)
console.log('Built Turbo Tails.html (' + Math.round(Buffer.byteLength(html)/1024) + ' KiB)')
