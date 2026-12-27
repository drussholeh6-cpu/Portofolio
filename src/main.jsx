import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import Tools, { rpc } from './Tools.jsx'
import './style.css'

const root = createRoot(document.getElementById('root'))
const path = location.pathname.split('/').filter(Boolean)
const pathCode = path.length === 1 && path[0] !== 'alat' && /^[A-Za-z0-9_-]{3,64}$/.test(path[0]) ? path[0] : null
const isApexDomain = location.hostname === 'badrussholeh.my.id' || location.hostname === 'www.badrussholeh.my.id'
const code = (isApexDomain ? pathCode : null) || new URLSearchParams(location.search).get('s')
if (code) {
  root.render(<div className="redirect-loading"><div className="redirect-spinner" /><strong>Membuka shortlink…</strong><small>Memuat tautan tujuan</small></div>)
  rpc('get_link', { link_code: code })
    .then(url => { if (/^https?:\/\//i.test(url || '')) location.replace(url); else root.render(<p>Tautan tidak ditemukan. <a href="/">Beranda</a></p>) })
    .catch(e => root.render(<p>{e.message} <a href="/">Beranda</a></p>))
} else {
  root.render(path[0] === 'alat' ? <Tools page={path[1]} /> : <App />)
}
