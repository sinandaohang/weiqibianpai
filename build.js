const fs = require('node:fs')
const pages = process.argv.includes('--pages')
if (!pages && fs.existsSync('.env')) process.loadEnvFile()
const config = pages ? require('./pages-public.json') : {}
if (pages && !/^sb_publishable_[A-Za-z0-9_-]+$/.test(config.publishableKey)) {
  throw Error('Pages 只允许 Supabase publishable key')
}
const dir = pages ? 'dist' : '.'

require('esbuild').buildSync({
  entryPoints: ['src/main.jsx'],
  outfile: dir + '/app.js',
  bundle: true,
  minify: true,
  define: {
    SUPA_URL: JSON.stringify(pages ? config.supabaseUrl : process.env.NEXT_PUBLIC_SUPABASE_URL || ''),
    SUPA_KEY: JSON.stringify(pages ? config.publishableKey : process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || ''),
    NEON_DATA_API: JSON.stringify(config.dataApi || ''),
    'process.env.NODE_ENV': '"production"',
  },
})
if (pages) {
  for (const file of ['index.html', 'style.css', 'landscape.svg']) {
    fs.copyFileSync(file, dir + '/' + file)
  }
  fs.writeFileSync(dir + '/.nojekyll', '')
}
