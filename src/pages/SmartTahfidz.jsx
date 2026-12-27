import { Link } from 'react-router-dom'

export default function SmartTahfidz() {
  return (
    <main className="subpage">
      <nav className="subpage-nav" aria-label="Navigasi halaman">
        <Link to="/">← Kembali ke portofolio</Link>
        <Link to="/layanan">Layanan →</Link>
      </nav>
      <section className="subpage-hero">
        <span className="flagship-kicker">Flagship product</span>
        <h1>Smart Tahfidz</h1>
        <p>Aplikasi pencatatan dan rekap hafalan santri untuk membantu lembaga tahfidz mengelola setoran, ujian, laporan, dan pemantauan perkembangan.</p>
        <div className="cta-row">
          <a href="https://smart-tahfidz.web.id" className="btn btn-primary" target="_blank" rel="noopener">Lihat Aplikasi <span>↗</span></a>
          <Link to="/layanan" className="btn btn-ghost">Tanya Paket Serupa</Link>
        </div>
      </section>
      <section className="case-study-page">
        <article><span>Masalah</span><h2>Pencatatan terpusat</h2><p>Pencatatan dan rekap perkembangan hafalan sulit dipantau secara terpusat.</p></article>
        <article><span>Solusi</span><h2>Aplikasi web/PWA</h2><p>Aplikasi untuk pencatatan setoran, ujian, dan rekap lembaga.</p></article>
        <article><span>Peran</span><h2>Product & development</h2><p>Perancangan produk, pengembangan web, dan implementasi sistem.</p></article>
        <article><span>Bukti terverifikasi</span><h2>Aktif dan dapat diakses</h2><p>Domain aktif dan dapat diakses publik; aplikasi memuat manifest PWA.</p></article>
      </section>
      <section className="process-strip">
        <div><b>01</b><span>Analisis kebutuhan lembaga</span></div>
        <div><b>02</b><span>Desain alur dan prototipe</span></div>
        <div><b>03</b><span>Implementasi dan uji alur utama</span></div>
        <div><b>04</b><span>Deploy, training, dan iterasi</span></div>
      </section>
    </main>
  )
}
