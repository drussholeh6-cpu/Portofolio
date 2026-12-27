import { Link } from 'react-router-dom'

const EMAIL = 'sholehbadrus278@email.com'

export default function Layanan() {
  return (
    <main className="subpage">
      <nav className="subpage-nav" aria-label="Navigasi halaman">
        <Link to="/">← Kembali ke portofolio</Link>
        <Link to="/produk/smart-tahfidz">Smart Tahfidz →</Link>
      </nav>
      <section className="subpage-hero">
        <span className="service-kicker">Layanan</span>
        <h1>Sistem digital untuk lembaga dan organisasi</h1>
        <p>Saya membantu lembaga mengubah kebutuhan administrasi atau pencatatan menjadi website/aplikasi yang responsif dan mudah digunakan.</p>
      </section>
      <section className="service-grid">
        <div className="service-card service-featured">
          <span className="service-kicker">Paket unggulan</span>
          <h2>Sistem Digital Lembaga</h2>
          <p>Pengembangan website/aplikasi khusus untuk pencatatan, rekap, atau administrasi lembaga.</p>
          <ul>
            <li>Analisis kebutuhan dan alur kerja</li>
            <li>Desain tampilan responsif</li>
            <li>Pengembangan modul inti</li>
            <li>Deploy dan sesi penggunaan</li>
            <li>Estimasi 3–8 minggu, tergantung scope</li>
          </ul>
          <strong className="service-price">Mulai dari Rp3 juta*</strong>
          <small>*Harga awal; ditentukan ulang setelah scope, fitur, integrasi, dan data disepakati.</small>
          <div className="cta-row">
            <a href={`mailto:${EMAIL}?subject=${encodeURIComponent('Konsultasi Paket Sistem Digital Lembaga')}`} className="btn btn-primary">Minta Penawaran <span>↗</span></a>
            <a href="/CV/CV_Mukhamad_Badrus_Sholeh.pdf" className="btn btn-ghost" download="CV_Mukhamad_Badrus_Sholeh.pdf">Unduh CV <span>↓</span></a>
          </div>
        </div>
        <div className="service-notes">
          <h2>Tidak termasuk otomatis</h2>
          <p>Domain, hosting berbayar, SMS/email gateway, API pihak ketiga, migrasi data kompleks, dan pemeliharaan bulanan dihitung terpisah setelah kebutuhan dikonfirmasi.</p>
          <h2>Proses kerja</h2>
          <p>Diskusi kebutuhan → proposal scope & estimasi → implementasi bertahap → uji penerimaan → deploy & handover.</p>
        </div>
      </section>
      <Link className="subpage-back" to="/produk/smart-tahfidz">Lihat studi kasus Smart Tahfidz</Link>
    </main>
  )
}
