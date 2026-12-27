import { useEffect, useId, useState } from 'react'
import Chat from './Chat.jsx'
import './tools.css'

const URL_ = import.meta.env.VITE_SUPABASE_URL, KEY = import.meta.env.VITE_SUPABASE_ANON_KEY
let mediaFfmpeg
const shortLinkOrigin = ['badrussholeh.my.id', 'portofolio.badrussholeh.my.id'].includes(location.hostname)
  ? 'https://badrussholeh.my.id'
  : location.origin

async function getMediaFfmpeg() {
  if (mediaFfmpeg) return mediaFfmpeg
  const { FFmpeg } = await import('@ffmpeg/ffmpeg')
  const { toBlobURL } = await import('@ffmpeg/util')
  mediaFfmpeg = new FFmpeg()
  const baseURL = 'https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.10/dist/umd'
  await mediaFfmpeg.load({
    coreURL: await toBlobURL(`${baseURL}/ffmpeg-core.js`, 'text/javascript'),
    wasmURL: await toBlobURL(`${baseURL}/ffmpeg-core.wasm`, 'application/wasm'),
  })
  return mediaFfmpeg
}

async function runMedia(ffmpegArgs, inputFile, outputName, mimeType) {
  const { fetchFile } = await import('@ffmpeg/util')
  const ffmpeg = await getMediaFfmpeg()
  const inputName = `input-${Date.now()}-${inputFile.name}`
  await ffmpeg.writeFile(inputName, await fetchFile(inputFile))
  await ffmpeg.exec(ffmpegArgs(inputName, outputName))
  const data = await ffmpeg.readFile(outputName)
  await ffmpeg.deleteFile(inputName).catch(() => {})
  await ffmpeg.deleteFile(outputName).catch(() => {})
  return new Blob([data], { type: mimeType })
}

export async function rpc(fn, body) {
  if (!URL_ || !KEY) throw new Error('Shortlink belum diaktifkan (Supabase belum diisi).')
  const r = await fetch(`${URL_}/rest/v1/rpc/${fn}`, { method: 'POST', headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  if (!r.ok) {
    let message = 'Permintaan shortlink gagal.'
    try { const error = await r.json(); message = error.message || error.details || message } catch {}
    throw new Error(message)
  }
  return r.json()
}

const save = (data, name) => {
  const a = document.createElement('a'); a.href = URL.createObjectURL(data); a.download = name; a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
const kb = n => Math.round(n / 1024) + ' KB'
const base = f => f.name.replace(/\.[^.]+$/, '')

async function copyText(text) {
  if (!text) return
  if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(text)
  else {
    const input = document.createElement('textarea')
    input.value = text
    input.style.position = 'fixed'
    input.style.opacity = '0'
    document.body.appendChild(input)
    input.select()
    document.execCommand('copy')
    input.remove()
  }
}

async function toImage(file, type, quality) {
  const img = await createImageBitmap(file), s = 1
  const c = document.createElement('canvas'); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s)
  const x = c.getContext('2d')
  if (type === 'image/jpeg') { x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height) }
  x.drawImage(img, 0, 0, c.width, c.height)
  return new Promise(res => c.toBlob(res, type, quality))
}

async function imagesToPdf(files) {
  const { PDFDocument } = await import('pdf-lib'), doc = await PDFDocument.create()
  for (const f of files) {
    const im = await doc.embedJpg(await (await toImage(f, 'image/jpeg', 0.9)).arrayBuffer())
    doc.addPage([im.width, im.height]).drawImage(im, { x: 0, y: 0 })
  }
  return new Blob([await doc.save()], { type: 'application/pdf' })
}
async function mergePdf(files) {
  const { PDFDocument } = await import('pdf-lib'), out = await PDFDocument.create()
  for (const f of files) {
    const src = await PDFDocument.load(await f.arrayBuffer())
    for (const p of await out.copyPages(src, src.getPageIndices())) out.addPage(p)
  }
  return new Blob([await out.save()], { type: 'application/pdf' })
}
async function compressPdf(file, quality) {
  const pdfjs = await import('pdfjs-dist'), { PDFDocument } = await import('pdf-lib')
  pdfjs.GlobalWorkerOptions.workerSrc = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default
  const src = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise, out = await PDFDocument.create()
  for (let i = 1; i <= src.numPages; i++) {
    const page = await src.getPage(i), size = page.getViewport({ scale: 1 }), viewport = page.getViewport({ scale: 1.5 })
    const c = document.createElement('canvas'); c.width = viewport.width; c.height = viewport.height
    await page.render({ canvasContext: c.getContext('2d'), viewport }).promise
    const jpg = await new Promise(res => c.toBlob(res, 'image/jpeg', quality))
    out.addPage([size.width, size.height]).drawImage(await out.embedJpg(await jpg.arrayBuffer()), { x: 0, y: 0, width: size.width, height: size.height })
  }
  return new Blob([await out.save()], { type: 'application/pdf' })
}

function Card({ title, note, children, run, actions }) {
  const [msg, setMsg] = useState(''), [busy, setBusy] = useState(false)
  const submit = async e => {
    e.preventDefault(); setBusy(true); setMsg('Memproses…')
    try { setMsg(await run(new FormData(e.currentTarget))) } catch (err) { setMsg('Gagal: ' + err.message) }
    setBusy(false)
  }
  return <form className="tool" onSubmit={submit}>
    <h2>{title}</h2><p>{note}</p>{children}
    <div className="tool-actions"><button disabled={busy}>Proses</button>{actions}</div>
    <output aria-live="polite">{msg}</output>
  </form>
}

function FileField({ name, accept, multiple = false, required = false, label = 'Pilih file' }) {
  const id = useId()
  const [names, setNames] = useState('')
  return (
    <div className="file-field">
      <input id={id} name={name} type="file" accept={accept} multiple={multiple} required={required}
        onChange={e => setNames(Array.from(e.currentTarget.files || []).map(file => file.name).join(', '))} />
      <label htmlFor={id}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 16V5m0 0L8 9m4-4 4 4M5 15v4h14v-4" /></svg>
        <span>{label}</span>
        <small>{names || 'Belum ada file dipilih'}</small>
      </label>
    </div>
  )
}

const qrPayload = (type, f) => {
  if (type === 'url') return f.get('qr-value') || ''
  if (type === 'text') return f.get('qr-text') || ''
  if (type === 'wifi') return `WIFI:T:${f.get('wifi-security') || 'WPA'};S:${f.get('wifi-name') || ''};P:${f.get('wifi-password') || ''};;`
  if (type === 'email') return `MATMSG:TO:${f.get('email-address') || ''};SUB:${f.get('email-subject') || ''};BODY:${f.get('email-body') || ''};;`
  if (type === 'phone') return `tel:${f.get('phone-number') || ''}`
  if (type === 'sms') return `sms:${f.get('sms-number') || ''}${f.get('sms-message') ? `?body=${encodeURIComponent(f.get('sms-message'))}` : ''}`
  return `BEGIN:VCARD\nVERSION:3.0\nFN:${f.get('vcard-name') || ''}\nTEL:${f.get('vcard-phone') || ''}\nEMAIL:${f.get('vcard-email') || ''}\nEND:VCARD`
}

async function addQrLogo(qrDataUrl, logoFile) {
  if (!logoFile || !logoFile.size) return qrDataUrl
  const [qrImage, logoImage] = await Promise.all([
    new Promise((resolve, reject) => { const image = new Image(); image.onload = () => resolve(image); image.onerror = reject; image.src = qrDataUrl }),
    createImageBitmap(logoFile),
  ])
  const canvas = document.createElement('canvas')
  canvas.width = qrImage.width
  canvas.height = qrImage.height
  const ctx = canvas.getContext('2d')
  ctx.drawImage(qrImage, 0, 0)
  const size = canvas.width * .22
  const x = (canvas.width - size) / 2
  const y = (canvas.height - size) / 2
  ctx.fillStyle = '#fff'
  ctx.beginPath(); ctx.roundRect(x - 8, y - 8, size + 16, size + 16, size * .16); ctx.fill()
  ctx.drawImage(logoImage, x, y, size, size)
  return canvas.toDataURL('image/png')
}

async function renderStyledQr(payload, style, logo) {
  const QR = (await import('qrcode')).default
  const matrix = QR.create(payload, { errorCorrectionLevel: logo && logo.size ? 'H' : 'M' }).modules
  const size = matrix.size
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 800
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, 800, 800)
  const margin = 64
  const moduleSize = (800 - margin * 2) / size
  const dark = '#111827'
  const isFinder = (r, c) =>
    (r < 9 && c < 9) ||
    (r < 9 && c >= size - 8) ||
    (r >= size - 8 && c < 9)

  ctx.fillStyle = dark
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (!matrix.get(r, c) || isFinder(r, c)) continue
      const x = margin + c * moduleSize
      const y = margin + r * moduleSize
      if (style === 'dots') {
        ctx.beginPath()
        ctx.arc(x + moduleSize / 2, y + moduleSize / 2, moduleSize * .38, 0, Math.PI * 2)
        ctx.fill()
      } else if (style === 'rounded' || style === 'fluid') {
        ctx.beginPath()
        ctx.roundRect(x + moduleSize * .08, y + moduleSize * .08, moduleSize * .84, moduleSize * .84, moduleSize * (style === 'fluid' ? .5 : .28))
        ctx.fill()
      } else {
        ctx.fillRect(x, y, moduleSize + .15, moduleSize + .15)
      }
    }
  }

  const drawFinder = (top, left) => {
    const px = p => margin + p * moduleSize
    ctx.fillStyle = dark
    ctx.fillRect(px(left), px(top), moduleSize * 7, moduleSize * 7)
    ctx.fillStyle = '#fff'
    ctx.fillRect(px(left + 1), px(top + 1), moduleSize * 5, moduleSize * 5)
    ctx.fillStyle = dark
    ctx.fillRect(px(left + 2), px(top + 2), moduleSize * 3, moduleSize * 3)
  }
  drawFinder(0, 0)
  drawFinder(0, size - 7)
  drawFinder(size - 7, 0)
  const data = canvas.toDataURL('image/png')
  return addQrLogo(data, logo)
}

const TOOL_GROUPS = [
  ['Tautan & kode', [
    ['qr', 'Generator QR'],
    ['shortlink', 'Shortlink'],
  ]],
  ['Gambar', [
    ['gambar', 'Kompres & ubah gambar'],
    ['foto-ke-pdf', 'Foto ke PDF'],
  ]],
  ['PDF', [
    ['kompres-pdf', 'Kompres PDF'],
    ['gabung-pdf', 'Gabung PDF'],
  ]],
  ['Video & musik', [
    ['mp4-ke-mp3', 'MP4 ke MP3'],
    ['kompres-video', 'Kompres video'],
    ['kompres-musik', 'Kompres musik'],
  ]],
]
const MENU = TOOL_GROUPS.flatMap(([, items]) => items)

export default function Tools({ page }) {
  const [qr, setQr] = useState('')
  const [qrType, setQrType] = useState('url')
  const [qrStyle, setQrStyle] = useState('rounded')
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [shortLinkUrl, setShortLinkUrl] = useState('')
  const [shortLinkTarget, setShortLinkTarget] = useState('')
  const [shortLinkCopied, setShortLinkCopied] = useState(false)
  const [copiedCode, setCopiedCode] = useState('')
  const [shortLinks, setShortLinks] = useState([])
  const refreshShortLinkStats = async (links = shortLinks) => {
    if (!URL_ || !KEY || !links.length) return
    const updated = await Promise.all(links.map(async item => {
      try {
        const stats = await rpc('get_link_stats', { link_code: item.code })
        const value = Array.isArray(stats) ? stats[0] : stats
        return value ? { ...item, clicks: Number(value.clicks || 0), expiresAt: value.expires_at } : item
      } catch { return item }
    }))
    setShortLinks(updated)
    localStorage.setItem('shortlinks-local', JSON.stringify(updated))
  }
  useEffect(() => {
    let links = []
    try { links = JSON.parse(localStorage.getItem('shortlinks-local') || '[]') } catch { links = [] }
    if (!Array.isArray(links)) links = []
    links = links.map(item => ({ ...item, shortUrl: `${shortLinkOrigin}/${item.code}` }))
    setShortLinks(links)
    if (page === 'shortlink') refreshShortLinkStats(links)
  }, [page])
  const toggleTheme = () => {
    const root = document.documentElement
    const isDark = root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches
    root.dataset.theme = isDark ? 'light' : 'dark'
  }
  const pages = {
    'qr': (
      <Card title="Generator QR" note="Pilih jenis konten dan tambahkan logo opsional." actions={qr && <a className="tool-secondary-action" href={qr} download="qr.png">Unduh PNG</a>} run={async f => {
        const logo = f.get('logo')
        setQr(await renderStyledQr(qrPayload(qrType, f), qrStyle, logo)); return 'QR siap.'
      }}>
        <label>Jenis QR
          <select name="qr-type" value={qrType} onChange={e => setQrType(e.target.value)}>
            <option value="url">URL / tautan</option>
            <option value="text">Teks</option>
            <option value="wifi">Wi-Fi</option>
            <option value="email">Email</option>
            <option value="phone">Telepon</option>
            <option value="sms">SMS</option>
            <option value="vcard">Kontak (vCard)</option>
          </select>
        </label>
        {qrType === 'url' && <input name="qr-value" type="url" required pattern="https?://.+" placeholder="https://…" aria-label="Tautan" />}
        {qrType === 'text' && <textarea name="qr-text" required placeholder="Tulis teks…" aria-label="Teks" />}
        {qrType === 'wifi' && <>
          <input name="wifi-name" required placeholder="Nama Wi-Fi" aria-label="Nama Wi-Fi" />
          <input name="wifi-password" placeholder="Password Wi-Fi" aria-label="Password Wi-Fi" />
          <label>Keamanan <select name="wifi-security"><option>WPA</option><option>WEP</option><option>nopass</option></select></label>
        </>}
        {qrType === 'email' && <>
          <input name="email-address" type="email" required placeholder="Alamat email" aria-label="Alamat email" />
          <input name="email-subject" placeholder="Subjek" aria-label="Subjek" />
          <textarea name="email-body" placeholder="Isi pesan" aria-label="Isi pesan" />
        </>}
        {qrType === 'phone' && <input name="phone-number" required placeholder="+628…" aria-label="Nomor telepon" />}
        {qrType === 'sms' && <>
          <input name="sms-number" required placeholder="+628…" aria-label="Nomor SMS" />
          <textarea name="sms-message" placeholder="Isi pesan" aria-label="Isi pesan" />
        </>}
        {qrType === 'vcard' && <>
          <input name="vcard-name" required placeholder="Nama lengkap" aria-label="Nama lengkap" />
          <input name="vcard-phone" placeholder="+628…" aria-label="Nomor telepon" />
          <input name="vcard-email" type="email" placeholder="Email" aria-label="Email" />
        </>}
        <label>Gaya modul
          <select value={qrStyle} onChange={e => setQrStyle(e.target.value)}>
            <option value="square">Kotak klasik</option>
            <option value="rounded">Sudut lengkung</option>
            <option value="fluid">Bulat/squircle</option>
            <option value="dots">Titik</option>
          </select>
        </label>
        <FileField name="logo" accept="image/*" label="Unggah logo QR (opsional)" />
        {qr && <div className="qr-result"><strong>Hasil QR</strong><img src={qr} alt="Kode QR hasil" /></div>}
      </Card>
    ),
    'shortlink': (
      <Card title="Shortlink" note="Nama opsional; jika sudah dipakai akan ditolak." run={async f => {
        const target = f.get('u')
        const custom = String(f.get('code') || '').trim()
        const code = await rpc('create_link', { target, link_code: custom || null })
        const shortUrl = `${shortLinkOrigin}/${code}`
        setShortLinkUrl(shortUrl)
        setShortLinkTarget(target)
        const record = { code, url: target, shortUrl, createdAt: new Date().toISOString() }
        try { const stats = await rpc('get_link_stats', { link_code: code }); record.clicks = stats?.clicks || 0 } catch {}
        const next = [record, ...shortLinks.filter(item => item.code !== code)].slice(0, 20)
        setShortLinks(next)
        localStorage.setItem('shortlinks-local', JSON.stringify(next))
        return `${shortUrl} · ${record.clicks || 0} klik`
      }}>
        <input name="u" type="url" required pattern="https?://.+" maxLength={2000} placeholder="https://…" aria-label="Tautan panjang" />
        <input name="code" pattern="[A-Za-z0-9_-]{3,64}" minLength={3} maxLength={64} placeholder="Nama custom (opsional, 3-64 karakter)" aria-label="Nama shortlink" />
        {shortLinkUrl && <div className="shortlink-result">
          <strong>Shortlink hasil</strong>
          <div className="shortlink-result-row">
            <a href={shortLinkUrl} target="_blank" rel="noreferrer">{shortLinkUrl}</a>
            <button type="button" className="shortlink-copy" onClick={async () => { await copyText(shortLinkUrl); setShortLinkCopied(true); setTimeout(() => setShortLinkCopied(false), 1800) }}>{shortLinkCopied ? 'Tersalin!' : 'Salin'}</button>
          </div>
          {shortLinkTarget && <small className="shortlink-target">Tautan tujuan: <a href={shortLinkTarget} target="_blank" rel="noreferrer">{shortLinkTarget}</a></small>}
        </div>}
        {shortLinks.length > 0 && <div className="shortlink-history">
          <div className="shortlink-history-head"><strong>Shortlink di perangkat ini</strong><button type="button" onClick={() => refreshShortLinkStats()}>Perbarui trafik</button></div>
          {shortLinks.map(item => <div className="shortlink-history-item" key={item.code}>
            <div className="shortlink-history-row">
              <a className="shortlink-history-url" href={item.shortUrl} target="_blank" rel="noreferrer">{item.shortUrl}</a>
              <button type="button" className="shortlink-copy" onClick={async () => { await copyText(item.shortUrl); setCopiedCode(item.code); setTimeout(() => setCopiedCode(current => current === item.code ? '' : current), 1800) }}>{copiedCode === item.code ? 'Tersalin!' : 'Salin'}</button>
            </div>
            <small className="shortlink-target">Tautan tujuan: <a href={item.url} target="_blank" rel="noreferrer">{item.url}</a></small>
            <small>{item.clicks || 0} klik{item.expiresAt ? ` · aktif sampai ${new Date(item.expiresAt).toLocaleDateString('id-ID')}` : ''}</small>
          </div>)}
        </div>}
      </Card>
    ),
    'gambar': (
      <Card title="Kompres & ubah gambar" note="Ubah ke JPG, PNG, atau WebP. Kualitas tidak berlaku untuk PNG." run={async f => {
        const file = f.get('f'), out = await toImage(file, f.get('type'), +f.get('q'))
        const ext = out.type.split('/')[1].replace('jpeg', 'jpg')
        save(out, `${base(file)}-baru.${ext}`); return `${kb(file.size)} → ${kb(out.size)}`
      }}>
        <FileField name="f" accept="image/*" required label="Pilih gambar" />
        <label>Format <select name="type"><option value="image/jpeg">JPG</option><option value="image/webp">WebP</option><option value="image/png">PNG</option></select></label>
        <div className="quality-field"><label htmlFor="image-quality">Kualitas</label><input id="image-quality" name="q" type="range" min="0.3" max="0.95" step="0.05" defaultValue="0.7" /><div className="quality-scale"><span>Rendah</span><span>Sedang</span><span>Tinggi</span></div></div>
      </Card>
    ),
    'kompres-pdf': (
      <Card title="Kompres PDF" note="Cocok untuk hasil scan." run={async f => {
        const file = f.get('f'), out = await compressPdf(file, +f.get('q'))
        if (out.size >= file.size) return 'Hasilnya tidak lebih kecil, pakai file aslimu.'
        save(out, `${base(file)}-kecil.pdf`); return `${kb(file.size)} → ${kb(out.size)}`
      }}>
        <FileField name="f" accept="application/pdf" required label="Pilih PDF" />
        <div className="quality-field"><label htmlFor="pdf-quality">Kualitas</label><input id="pdf-quality" name="q" type="range" min="0.3" max="0.9" step="0.1" defaultValue="0.6" /><div className="quality-scale"><span>Rendah</span><span>Sedang</span><span>Tinggi</span></div></div>
      </Card>
    ),
    'foto-ke-pdf': (
      <Card title="Foto ke PDF" note="Pilih beberapa foto, urut sesuai pilihan." run={async f => { save(await imagesToPdf(f.getAll('f')), 'foto.pdf'); return 'PDF diunduh.' }}>
        <FileField name="f" accept="image/*" multiple required label="Pilih foto" />
      </Card>
    ),
    'gabung-pdf': (
      <Card title="Gabung PDF" note="Pilih dua file atau lebih." run={async f => {
        const files = f.getAll('f'); if (files.length < 2) throw new Error('pilih minimal 2 PDF')
        save(await mergePdf(files), 'gabungan.pdf'); return 'PDF diunduh.'
      }}>
        <FileField name="f" accept="application/pdf" multiple required label="Pilih PDF" />
      </Card>
    ),
    'mp4-ke-mp3': (
      <Card title="MP4 ke MP3" note="Konversi diproses di perangkat melalui FFmpeg WASM." run={async f => {
        const file = f.get('f'), output = 'audio.mp3'
        const out = await runMedia((input, name) => ['-i', input, '-vn', '-codec:a', 'libmp3lame', '-b:a', '192k', name], file, output, 'audio/mpeg')
        save(out, `${base(file)}.mp3`); return 'MP3 berhasil dibuat.'
      }}>
        <FileField name="f" accept="video/mp4,video/*" required label="Pilih video MP4" />
      </Card>
    ),
    'kompres-video': (
      <Card title="Kompres video" note="Output MP4. Kualitas tinggi menghasilkan file yang lebih besar." run={async f => {
        const file = f.get('f'), output = 'compressed.mp4'
        const crf = f.get('quality') === 'tinggi' ? '22' : f.get('quality') === 'sedang' ? '28' : '34'
        const out = await runMedia((input, name) => ['-i', input, '-vcodec', 'libx264', '-crf', crf, '-preset', 'ultrafast', '-acodec', 'aac', '-b:a', '128k', '-movflags', '+faststart', name], file, output, 'video/mp4')
        save(out, `${base(file)}-kompres.mp4`); return `${kb(file.size)} → ${kb(out.size)}`
      }}>
        <FileField name="f" accept="video/*" required label="Pilih video" />
        <label>Kualitas <select name="quality"><option value="tinggi">Tinggi</option><option value="sedang" selected>Sedang</option><option value="rendah">Rendah</option></select></label>
      </Card>
    ),
    'kompres-musik': (
      <Card title="Kompres musik" note="Audio dikonversi menjadi MP3 dengan bitrate pilihan." run={async f => {
        const file = f.get('f'), output = 'compressed.mp3', bitrate = f.get('bitrate') || '128k'
        const out = await runMedia((input, name) => ['-i', input, '-vn', '-codec:a', 'libmp3lame', '-b:a', bitrate, name], file, output, 'audio/mpeg')
        save(out, `${base(file)}-kompres.mp3`); return `${kb(file.size)} → ${kb(out.size)}`
      }}>
        <FileField name="f" accept="audio/*" required label="Pilih musik/audio" />
        <label>Bitrate <select name="bitrate"><option value="64k">64 kbps</option><option value="96k">96 kbps</option><option value="128k" selected>128 kbps</option><option value="192k">192 kbps</option></select></label>
      </Card>
    ),
  }
  return (
    <>
      <header className="tools-topbar">
        <button className="tools-menu-toggle" type="button" aria-expanded={mobileMenuOpen} aria-controls="tools-sidebar" onClick={() => setMobileMenuOpen(open => !open)}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
          <span>Alat</span>
        </button>
        <a className="tools-brand" href="/" aria-label="Kembali ke portofolio">
          <svg viewBox="0 0 40 40" fill="none" aria-hidden="true"><circle cx="20" cy="20" r="17.5" stroke="currentColor" strokeWidth=".8" /><path d="M13 26V14l7 8 7-8v12" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" /></svg>
          <span>Mukhamad Badrus Sholeh</span>
        </a>
        <button className="tools-theme" type="button" onClick={toggleTheme} aria-label="Ganti tema terang/gelap">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z" /></svg>
        </button>
      </header>
      <div className="tools-shell">
        <aside id="tools-sidebar" className={`tools-sidebar${mobileMenuOpen ? ' is-open' : ''}`} aria-label="Navigasi alat">
          <button className="tools-sidebar-close" type="button" onClick={() => setMobileMenuOpen(false)}>Tutup ×</button>
          <a className="tools-back" href="/">← Kembali ke portofolio</a>
          <a className="sidebar-all" href="/alat" aria-current={page ? undefined : 'page'}>Semua alat</a>
          {TOOL_GROUPS.map(([group, items]) => (
            <div className="sidebar-group" key={group}>
              <strong>{group}</strong>
              {items.map(([key, label]) => <a key={key} href={`/alat/${key}`} aria-current={page === key ? 'page' : undefined}>{label}</a>)}
            </div>
          ))}
        </aside>
        <main className="tools">
          {pages[page] || <>
            <h1>Alat gratis untuk mahasiswa</h1>
            <p>File diproses di perangkatmu dan tidak diunggah. Hanya shortlink yang disimpan di server.</p>
            <div className="tool-grid">{MENU.map(([k, n]) => <a className="tool" key={k} href={`/alat/${k}`}><span>{n}</span><b>→</b></a>)}</div>
          </>}
        </main>
      </div>
      <Chat />
    </>
  )
}
