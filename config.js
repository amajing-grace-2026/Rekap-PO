// ===== Pengaturan landing page Rekap PO =====
// Ubah nilai di sini saja; tidak perlu menyentuh file lain.
window.REKAP_CONFIG = {
  // Nama produk (masih placeholder, boleh diganti)
  APP_NAME: 'Amajing Rekap PO',

  // URL Web App Apps Script (lihat PANDUAN-TES.md langkah 1).
  // Kosong = mode uji lokal: pendaftar hanya disimpan di browser ini.
  WAITLIST_URL: '',

  // Opsional: ID Meta Pixel untuk optimasi iklan IG/FB. Kosong = tidak dimuat.
  META_PIXEL_ID: '',

  // Opsional: link grup WA tester yang ditampilkan setelah daftar.
  TESTER_GROUP_URL: '',

  // Harga yang diuji (angka saja, rupiah)
  PRICE_EARLY: 49000,     // per tahun, early-bird
  PRICE_MONTHLY: 29000,   // per bulan, harga normal
  EARLY_SLOTS: 100,       // kuota early-bird
  FREE_ORDER_LIMIT: 20    // batas order per PO di paket gratis
};
