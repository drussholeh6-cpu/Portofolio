import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import Tools, { rpc } from './Tools.jsx'
import './style.css'

const root = createRoot(document.getElementById('root'))
const path = location.pathname.split('/')
const code = new URLSearchParams(location.search).get('s')
if (code) {
  root.render(<p>Mengalihkan…</p>)
  rpc('get_link', { link_code: code })
    .then(url => { if (/^https?:\/\//i.test(url || '')) location.replace(url); else root.render(<p>Tautan tidak ditemukan. <a href="/">Beranda</a></p>) })
    .catch(e => root.render(<p>{e.message} <a href="/">Beranda</a></p>))
} else {
  root.render(path[1] === 'alat' ? <Tools page={path[2]} /> : <App />)
}
