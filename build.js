const fs = require('node:fs')
const pages = process.argv.includes('--pages')
if (!pages && fs.existsSync('.env')) process.loadEnvFile()
const dir = pages ? 'dist' : '.'

require('esbuild').buildSync({
  entryPoints: ['src/main.jsx'],
  outfile: dir + '/app.js',
  bundle: true,
  minify: true,
  define: {
    SUPA_URL: JSON.stringify(pages ? '' : process.env.NEXT_PUBLIC_SUPABASE_URL || ''),
    SUPA_KEY: JSON.stringify(pages ? '' : process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || ''),
    'process.env.NODE_ENV': '"production"',
  },
})
if (pages) {
  for (const file of ['index.html', 'style.css', 'landscape.svg']) {
    fs.copyFileSync(file, dir + '/' + file)
  }
  fs.writeFileSync(dir + '/.nojekyll', '')
}
