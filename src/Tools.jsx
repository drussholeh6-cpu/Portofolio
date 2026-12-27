import { useId, useState } from 'react'
import Chat from './Chat.jsx'
import './tools.css'

const URL_ = import.meta.env.VITE_SUPABASE_URL, KEY = import.meta.env.VITE_SUPABASE_ANON_KEY
export async function rpc(fn, body) {
  if (!URL_ || !KEY) throw new Error('Shortlink belum diaktifkan (Supabase belum diisi).')
  const r = await fetch(`${URL_}/rest/v1/rpc/${fn}`, { method: 'POST', headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  if (!r.ok) throw new Error('Permintaan shortlink gagal.')
  return r.json()
}

const save = (data, name) => {
  const a = document.createElement('a'); a.href = URL.createObjectURL(data); a.download = name; a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
const kb = n => Math.round(n / 1024) + ' KB'
const base = f => f.name.replace(/\.[^.]+$/, '')

async function toImage(file, type, quality, max = 4096) {
  const img = await createImageBitmap(file), s = Math.min(1, max / Math.max(img.width, img.height))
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

function Card({ title, note, children, run }) {
  const [msg, setMsg] = useState(''), [busy, setBusy] = useState(false)
  const submit = async e => {
    e.preventDefault(); setBusy(true); setMsg('Memproses…')
    try { setMsg(await run(new FormData(e.currentTarget))) } catch (err) { setMsg('Gagal: ' + err.message) }
    setBusy(false)
  }
  return <form className="tool" onSubmit={submit}><h2>{title}</h2><p>{note}</p>{children}<button disabled={busy}>Proses</button><output aria-live="polite">{msg}</output></form>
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

const MENU = [
  ['qr', 'Generator QR'],
  ['shortlink', 'Shortlink'],
  ['gambar', 'Kompres & ubah gambar'],
  ['kompres-pdf', 'Kompres PDF'],
  ['foto-ke-pdf', 'Foto ke PDF'],
  ['gabung-pdf', 'Gabung PDF'],
]

export default function Tools({ page }) {
  const [qr, setQr] = useState('')
  const [qrType, setQrType] = useState('url')
  const toggleTheme = () => {
    const root = document.documentElement
    const isDark = root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches
    root.dataset.theme = isDark ? 'light' : 'dark'
  }
  const pages = {
    'qr': (
      <Card title="Generator QR" note="Pilih jenis konten dan tambahkan logo opsional." run={async f => {
        const QR = (await import('qrcode')).default
        const logo = f.get('logo')
        const data = await QR.toDataURL(qrPayload(qrType, f), { width: 800, margin: 2, errorCorrectionLevel: logo && logo.size ? 'H' : 'M' })
        setQr(await addQrLogo(data, logo)); return 'QR siap.'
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
        <FileField name="logo" accept="image/*" label="Unggah logo QR (opsional)" />
        {qr && <a className="qr-download" href={qr} download="qr.png"><img src={qr} alt="Kode QR" />Unduh PNG</a>}
      </Card>
    ),
    'shortlink': (
      <Card title="Shortlink" note="Tautan bersifat publik. Jangan untuk data rahasia." run={async f => {
        const code = await rpc('create_link', { target: f.get('u') })
        return `${location.origin}/?s=${code}`
      }}>
        <input name="u" type="url" required pattern="https?://.+" maxLength={2000} placeholder="https://…" aria-label="Tautan panjang" />
      </Card>
    ),
    'gambar': (
      <Card title="Kompres & ubah gambar" note="Ubah ke JPG, PNG, atau WebP. Kualitas tidak berlaku untuk PNG." run={async f => {
        const file = f.get('f'), out = await toImage(file, f.get('type'), +f.get('q'), +f.get('max'))
        const ext = out.type.split('/')[1].replace('jpeg', 'jpg')
        save(out, `${base(file)}-baru.${ext}`); return `${kb(file.size)} → ${kb(out.size)}`
      }}>
        <FileField name="f" accept="image/*" required label="Pilih gambar" />
        <label>Format <select name="type"><option value="image/jpeg">JPG</option><option value="image/webp">WebP</option><option value="image/png">PNG</option></select></label>
        <label>Kualitas <input name="q" type="range" min="0.3" max="0.95" step="0.05" defaultValue="0.7" /></label>
        <label>Sisi terpanjang <select name="max" defaultValue="1920"><option>4096</option><option>1920</option><option>1280</option><option>800</option></select></label>
      </Card>
    ),
    'kompres-pdf': (
      <Card title="Kompres PDF" note="Cocok untuk hasil scan. Teks berubah jadi gambar (tidak bisa disalin)." run={async f => {
        const file = f.get('f'), out = await compressPdf(file, +f.get('q'))
        if (out.size >= file.size) return 'Hasilnya tidak lebih kecil, pakai file aslimu.'
        save(out, `${base(file)}-kecil.pdf`); return `${kb(file.size)} → ${kb(out.size)}`
      }}>
        <FileField name="f" accept="application/pdf" required label="Pilih PDF" />
        <label>Kualitas <input name="q" type="range" min="0.3" max="0.9" step="0.1" defaultValue="0.6" /></label>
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
  }
  return (
    <>
      <header className="tools-topbar">
        <a className="tools-brand" href="/" aria-label="Kembali ke portofolio">
          <svg viewBox="0 0 40 40" fill="none" aria-hidden="true"><circle cx="20" cy="20" r="17.5" stroke="currentColor" strokeWidth=".8" /><path d="M13 26V14l7 8 7-8v12" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" /></svg>
          <span>Mukhamad Badrus Sholeh</span>
        </a>
        <button className="tools-theme" type="button" onClick={toggleTheme} aria-label="Ganti tema terang/gelap">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z" /></svg>
        </button>
      </header>
      <main className="tools">
        <a className="tools-back" href="/">← Kembali ke portofolio</a>
        <nav aria-label="Daftar alat">
          <a href="/alat" aria-current={page ? undefined : 'page'}>Semua alat</a>
          {MENU.map(([k, n]) => <a key={k} href={`/alat/${k}`} aria-current={page === k ? 'page' : undefined}>{n}</a>)}
        </nav>
        {pages[page] || <>
          <h1>Alat gratis untuk mahasiswa</h1>
          <p>File diproses di perangkatmu dan tidak diunggah. Hanya shortlink yang disimpan di server.</p>
          {MENU.map(([k, n]) => <a className="tool" key={k} href={`/alat/${k}`}>{n} →</a>)}
        </>}
      </main>
      <Chat />
    </>
  )
}
