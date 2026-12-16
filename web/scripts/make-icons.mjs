import sharp from 'sharp'

const art = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <rect width="512" height="512" fill="#4a5d23"/>
  <g transform="translate(96 101) scale(3.2)">
    <rect x="12" y="20" width="76" height="68" rx="11" fill="#f5f7ef"/>
    <path d="M12 31a11 11 0 0 1 11-11h54a11 11 0 0 1 11 11v10H12z" fill="#b5c77a"/>
    <rect x="29" y="9" width="9" height="20" rx="4.5" fill="#f5f7ef" stroke="#4a5d23" stroke-width="3"/>
    <rect x="62" y="9" width="9" height="20" rx="4.5" fill="#f5f7ef" stroke="#4a5d23" stroke-width="3"/>
    <path d="M32 64l12 12 24-27" stroke="#4a5d23" stroke-width="9" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
  </g>
</svg>`

const badge = `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96">
  <g fill="none" stroke="#ffffff" stroke-width="7" stroke-linecap="round" stroke-linejoin="round">
    <rect x="14" y="22" width="68" height="60" rx="10"/>
    <path d="M14 42h68"/>
    <path d="M32 12v16M64 12v16"/>
    <path d="M32 62l11 11 21-24"/>
  </g>
</svg>`

async function png(svg, size, file) {
  await sharp(Buffer.from(svg), { density: 384 }).resize(size, size).png().toFile(file)
  console.log('made', file)
}

await png(art, 192, 'public/icons/icon-192.png')
await png(art, 512, 'public/icons/icon-512.png')
await png(art, 180, 'public/apple-touch-icon.png')
await png(badge, 96, 'public/icons/badge-96.png')
