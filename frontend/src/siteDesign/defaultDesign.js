/**
 * Sitenin varsayılan tasarımı: Tasarımcı hiçbir şey değiştirmediğinde görünen hâl.
 * Bugünkü sitenin birebir içeriğidir. Yayındaki tasarım bunun ÜZERİNE birleştirilir
 * (eksik alanlar buradan gelir), bu yüzden yeni bir alan eklendiğinde eski kayıtlar bozulmaz.
 *
 * Kurallar (sunucu da doğrular: SiteDesignRules.cs):
 * - Alan adı "...Link"/"...Href" ile bitiyorsa bağlantıdır: /yol, #çapa, https://, mailto:, tel:.
 * - "...Image"/"...Logo"/"...Src" ile bitiyorsa görseldir: /yol veya https://.
 * - "icon" alanları Material Symbols adıdır (index.html'deki listede olmalı).
 * - Metinler düz metindir; HTML işlenmez.
 */

import { ABOUT_DEFAULTS, CONTACT_DEFAULTS, SERVICES_DEFAULTS } from './pageDefaults.js';

export const THEME_DEFAULTS = {
  brand: '#06402B',
  brandDark: '#002819',
  accent: '#D4AF37',
  accentLight: '#FED65B',
  background: '#F8F9FA',
  surface: '#FFFFFF',
  text: '#191C1D',
  ink: '#1A1A1A',
  muted: '#59635D',
  mutedStrong: '#404943',
  line: '#DFE4E0',
  headingFont: 'Montserrat',
  bodyFont: 'Inter',
  radius: 12,
  buttonRadius: 8,
  baseFontSize: 16,
  headingWeight: 700,
  contentWidth: 1280,
  shadow: 1,
  buttonStyle: 'solid',
  headerStyle: 'light',
};

/** Ana sayfa bölümleri ve Tasarımcı panelindeki adları. */
export const HOME_SECTIONS = [
  { key: 'hero', label: 'Karşılama (Hero)' },
  { key: 'divider', label: 'Dekoratif ayraç' },
  { key: 'features', label: 'Süreç ve özellik kartları' },
  { key: 'unique', label: 'Neden Şükran App?' },
  { key: 'platform', label: 'Platform tanıtımı' },
  { key: 'pricing', label: 'Paketler (fiyatlar sunucudan)' },
  { key: 'faq', label: 'Sık sorulan sorular' },
  { key: 'finalCta', label: 'Son çağrı (CTA)' },
];

export const DEFAULT_DESIGN = {
  theme: THEME_DEFAULTS,

  site: {
    name: 'Şükran App',
    logo: '/sukranapp.webp?v=3',
    announcementText: '',
    announcementLink: '',
  },

  header: {
    nav: [
      { label: 'Ana Sayfa', link: '/' },
      { label: 'Hizmetler', link: '/hizmetler' },
      { label: 'Hakkımızda', link: '/hakkimizda' },
      { label: 'İletişim', link: '/iletisim' },
    ],
    loginLabel: 'Giriş Yap',
    loginLink: '/giris-yap',
    ctaLabel: 'Kayıt Ol',
    ctaLink: '/kayit-ol',
    showLogin: true,
    showCta: true,
  },

  footer: {
    /** dark: koyu gri, brand: marka rengi, light: açık zemin. */
    style: 'dark',
    showNav: true,
    showContact: true,
    showSocials: true,
    /** Ek bağlantı sütunları: { title, links: [{ label, link }] } */
    extraColumns: [],
    /** Tüm genel sayfalarda alt bilginin hemen üstünde gösterilen bloklar (ör. kampanya şeridi). */
    topBlocks: [],
    description:
      'Restoran operasyonlarını daha hızlı, güvenli ve yönetilebilir hale getiren yeni nesil dijital çözüm ortağınız.',
    showPaymentBadge: true,
    navTitle: 'Navigasyon',
    navLinks: [
      { label: 'Ana Sayfa', link: '/' },
      { label: 'Hizmetler', link: '/hizmetler' },
      { label: 'Hakkımızda', link: '/hakkimizda' },
      { label: 'İletişim', link: '/iletisim' },
    ],
    legalTitle: 'Hukuki',
    contactTitle: 'İletişim',
    email: 'info@sukranapp.com',
    phone: '+90 538 946 96 80',
    phoneLink: 'tel:+905389469680',
    address: 'Eyüp Nebi Mahallesi, 3563. Sokak\nNo: 33/1\nEyyübiye / Şanlıurfa',
    socials: [
      { icon: 'photo_camera', label: 'Instagram', link: 'https://www.instagram.com/sukran_app' },
      {
        icon: 'business_center',
        label: 'LinkedIn',
        link: 'https://www.linkedin.com/in/%C5%9F%C3%BCkran-a-71ba70223',
      },
      { icon: 'mail', label: 'E-posta', link: 'mailto:info@sukranapp.com' },
    ],
    copyright: '© 2026 Şükran App. Tüm hakları saklıdır.',
    tagline: 'Restoran teknolojileri, sadeleştirildi.',
  },

  home: {
    sectionOrder: HOME_SECTIONS.map((section) => section.key),
    hidden: [],

    hero: {
      eyebrow: 'Yeni Nesil Restoran Yönetimi',
      title: 'QR Menü ve Güvenli Ödeme ile Restoranınızı',
      titleHighlight: 'Dijitalleştirin',
      description:
        'Şükran App ile müşterileriniz QR menüye saniyeler içinde ulaşır, siparişlerini kolayca oluşturur ve ödemelerini güvenle tamamlar. Siz de siparişleri, masaları ve tüm operasyon sürecini tek panelden yönetirsiniz.',
      primaryLabel: 'Ücretsiz Demo İncele',
      primaryLink: '/kayit-ol',
      secondaryLabel: 'Paketleri Gör',
      secondaryLink: '#paketler',
      backgroundImage: '/images/ana-sayfa-restoran.webp',
      sideImage: '/images/sukran-panel-cihazlar.jpg',
      sideImageAlt: 'Şükran App restoran yönetim paneli',
      overlayOpacity: 80,
      trust: [
        { icon: 'verified_user', text: 'Güvenli online ödeme' },
        { icon: 'qr_code_scanner', text: 'QR menü ile temassız deneyim' },
        { icon: 'monitoring', text: 'Anlık operasyon takibi' },
      ],
      floatingTitle: 'Günlük operasyon',
      floatingText: 'Tek merkezden kontrol',
    },

    divider: { icon: 'restaurant' },

    features: {
      eyebrow: 'Uçtan Uca Operasyon',
      title: 'Siparişten Ödemeye, Tüm Süreç Anında Yönetilir',
      description:
        'Müşterileriniz QR menü üzerinden sipariş verir, ödemesini güvenle tamamlar ve sipariş anında mutfak ekranına ulaşır.',
      steps: [
        { icon: 'qr_code_scanner', title: 'QR Kod Tara' },
        { icon: 'menu_book', title: 'Menüyü İncele' },
        { icon: 'touch_app', title: 'Sipariş Ver' },
        { icon: 'payments', title: 'Ödemeyi Tamamla' },
        { icon: 'restaurant', title: 'Mutfağa İlet' },
      ],
      cards: [
        {
          icon: 'qr_code_2',
          label: 'Temassız Deneyim',
          title: 'QR Menü ile Hızlı Erişim',
          text: 'Müşteriler masadaki QR kodu okutarak saniyeler içinde menüye ulaşır, ürünleri inceler ve kolayca sipariş oluşturmaya başlar.',
          dark: true,
        },
        {
          icon: 'shield_with_heart',
          label: 'Ödeme Güvencesi',
          title: 'Güvenli Online Tahsilat',
          text: 'Ödemeler lisanslı ödeme altyapısı üzerinden güvenli, hızlı ve sorunsuz şekilde tamamlanır.',
          dark: false,
        },
        {
          icon: 'notifications_active',
          label: 'Anlık Sipariş Akışı',
          title: 'Siparişler Doğrudan Mutfağa Ulaşır',
          text: 'Ödeme sonrasında sipariş anında mutfak ekranına düşer ve hazırlık süreci başlar.',
          dark: false,
        },
        {
          icon: 'speed',
          label: 'Operasyonel Hız',
          title: 'Daha Hızlı, Daha Düzenli, Daha Verimli',
          text: 'Sipariş, ödeme, mutfak ve servis süreçlerini tek sistemde birleştirerek personel yükünü azaltın.',
          dark: true,
        },
      ],
    },

    unique: {
      eyebrow: 'Neden Şükran App?',
      title: 'Sıradan Bir QR Menü Değil',
      description:
        'Menü göstermenin ötesinde: ödemeyi masada böler, yorumları doğrular, boş saatlerinizi doldurur ve servis hiç durmaz.',
      items: [
        {
          icon: 'payments',
          title: 'Masada hesabı bölüp kartla ödeme',
          text: 'Masadaki herkes aynı hesabı kendi telefonunda görür: kendi siparişlerini, seçtiği ürünleri ya da kişi başı eşit payını kartla öder. Para, komisyon ve vergi kesintisi yapılarak doğrudan işletmenize aktarılır.',
        },
        {
          icon: 'verified',
          title: 'Sadece gerçekten yiyenlerden yorum',
          text: 'Yorumu yalnızca masada QR menüden sipariş vermiş müşteri yazabilir. Rakiplerden veya hiç gelmemiş kişilerden sahte yorum gelmez.',
        },
        {
          icon: 'sell',
          title: 'Sakin saat indirimi',
          text: 'Restoran yoğun değilken açılan masalara otomatik indirim uygulanır, salon dolunca kendiliğinden kapanır. Boş saatlerde müşteri çeker, yoğun saatte kazancınızdan vazgeçmezsiniz.',
        },
        {
          icon: 'undo',
          title: 'Masadan iade talebi',
          text: 'Müşteri yaşadığı sorunu masadan bildirir, iade yöntemini seçer. Talep anında panelinize düşer, sonuç müşterinin telefonuna bildirim olarak gider.',
        },
        {
          icon: 'notifications_active',
          title: 'Uygulama indirmeden bildirim',
          text: 'Müşteri yalnızca QR okutur, “Siparişiniz hazır” bildirimini telefonunda alır. Garson ve mutfak çağrıları ve yeni siparişleri anında görür.',
        },
        {
          icon: 'verified_user',
          title: 'Yoğun akşamda bile kesintisiz',
          text: 'Ana sunucuda sorun olursa sistem kendiliğinden yedek sunucuya geçer. Mutfak ekranı siparişi kaçırmaz, servis durmaz.',
        },
      ],
    },

    platform: {
      eyebrow: 'Tek Platformda Tam Kontrol',
      title: 'Restoran Operasyonunun Tüm Gücü Tek Sistemde',
      description:
        'Şükran App; mutfak, admin ve garson panellerini tek bir sistemde birleştirerek işletmenizin günlük operasyonunu sadeleştirir.',
      image: '/images/kayit-restoran.jpg',
      imageAlt: 'Şükran App kullanan bir restoran',
      metricTitle: 'Hızlı kurulum',
      metricText: '1–2 iş gününde kullanıma hazır',
      items: [
        {
          icon: 'soup_kitchen',
          title: 'Mutfak Paneli',
          text: 'Siparişleri anlık görüntüleyin, hazırlık sürecini yönetin ve mutfak akışını düzenli şekilde takip edin.',
        },
        {
          icon: 'admin_panel_settings',
          title: 'Yönetim Paneli',
          text: 'Masaları, ürünleri, kategorileri, personelleri ve sipariş geçmişini tek merkezden yönetin.',
        },
        {
          icon: 'room_service',
          title: 'Garson Paneli',
          text: 'Masa çağrılarını, teslimat bekleyen siparişleri ve servis sürecini daha hızlı yönetin.',
        },
        {
          icon: 'monitoring',
          title: 'Sistem Takibi',
          text: 'İşletmenizde gerçekleşen sipariş hareketlerini ve operasyonel süreci anlık olarak izleyin.',
        },
        {
          icon: 'payments',
          title: 'Anlık Kazanç Takibi',
          text: 'Günlük gelir, sipariş yoğunluğu ve genel işletme performansını kolayca görüntüleyin.',
        },
        {
          icon: 'bolt',
          title: 'Kolay Kurulum',
          text: 'Teknik karmaşayla uğraşmadan sisteminizi kısa sürede kullanmaya başlayın.',
        },
      ],
    },

    pricing: {
      eyebrow: 'Yatırım Planları',
      title: 'Sizin İçin En Doğru Seçim',
      description:
        'İşletmenizin ölçeğine göre başlayın, ihtiyaçlarınız arttığında paketinizi kolayca büyütün.',
      popularLabel: 'En Çok Tercih Edilen',
      monthlyLabel: 'Aylık',
      yearlyLabel: 'Yıllık',
      startLabel: 'Hemen Başla',
      contactLabel: 'İletişime Geç',
    },

    faq: {
      eyebrow: 'Merak Edilenler',
      title: 'Zihninizdeki Sorular',
      description: 'Şükran App hakkında en sık sorulan soruların yanıtlarını inceleyin.',
      items: [
        {
          question: 'Kurulum süreci ne kadar sürer?',
          answer:
            'İşletme ve menü bilgileriniz hazırsa sistem ortalama 1–2 iş günü içerisinde kullanıma alınabilir. Kurulum boyunca gerekli tanımlamalar konusunda ekibimiz size destek olur.',
        },
        {
          question: 'Ek bir donanım satın almam gerekir mi?',
          answer:
            'Hayır. Şükran App modern telefon, tablet ve bilgisayarlarda tarayıcı üzerinden çalışır. Mevcut cihazlarınızı kullanarak sistemi yönetebilirsiniz.',
        },
        {
          question: 'Müşteri ödemeleri güvenli mi?',
          answer: 'Evet. Kartlı ödemeler lisanslı bir ödeme kuruluşunun altyapısı üzerinden, 3D Secure ile alınır.',
        },
        {
          question: 'Menü ve fiyat bilgilerini kendim değiştirebilir miyim?',
          answer:
            'Evet. Yönetim panelinden ürünlerinizi, kategorilerinizi, fiyatlarınızı, stok durumlarını ve ürün görsellerini istediğiniz zaman güncelleyebilirsiniz.',
        },
      ],
    },

    finalCta: {
      eyebrow: 'Dönüşüm Bugün Başlıyor',
      title: 'Restoranınızı Geleceğe Taşıyın',
      description:
        'Operasyonunuzu sadeleştiren, ekibinizin hızını artıran ve müşterilerinize modern bir deneyim sunan Şükran App ile tanışın.',
      primaryLabel: 'Hemen Başla',
      primaryLink: '/kayit-ol',
      secondaryLabel: 'Özel Sunum Talebi',
      secondaryLink: '/iletisim',
    },

    /** Ana sayfanın en altına eklenen serbest bloklar (özel sayfalardaki blokların aynısı). */
    extraBlocks: [],
  },

  /** Hazır sayfalar: bölüm sırası, gizlenenler, metinler ve sayfa sonu blokları. */
  services: SERVICES_DEFAULTS,
  about: ABOUT_DEFAULTS,
  contact: CONTACT_DEFAULTS,

  /** Giriş ve kayıt ekranları: sol tanıtım alanı ve form başlıkları. Form alanları sabittir. */
  auth: {
    login: {
      showcaseImage: '/images/giris-restoran.jpg',
      overlayOpacity: 100,
      badge: 'Güvenli Yönetim Paneli',
      eyebrow: 'Restoran Yönetim Merkezi',
      title: 'İşletmenizin kontrolü',
      titleAccent: 'yeniden elinizde.',
      description:
        'Siparişlerinizi, masalarınızı, ürünlerinizi ve ekip operasyonunuzu tek panelden yönetmeye devam edin.',
      features: [
        { icon: 'verified_user', text: 'Güvenli hesap erişimi' },
        { icon: 'badge', text: 'Rol bazlı panel yönetimi' },
        { icon: 'devices', text: 'Tüm cihazlardan tam kontrol' },
      ],
      showStatus: true,
      statusText: 'Tüm sistemler çalışıyor',
      formEyebrow: 'Tekrar hoş geldiniz',
      formTitle: 'Şükran App’e giriş yapın',
      formSubtitle: 'İşletme hesabınıza güvenli şekilde erişin.',
      registerPrompt: 'Henüz hesabınız yok mu?',
      registerLabel: 'Kayıt ol',
      roleHint: 'Hesabınızın rolüne göre Yönetim, Mutfak veya Garson paneline yönlendirilirsiniz.',
      supportText: 'Giriş yapmakta sorun mu yaşıyorsunuz?',
      supportLabel: 'Destek ekibine ulaşın',
      supportLink: '/iletisim',
      secureNote: 'Bağlantınız güvenli şekilde şifrelenmektedir',
      homeLabel: 'Ana sayfaya dön',
    },
    register: {
      showcaseImage: '/images/kayit-restoran.jpg',
      overlayOpacity: 100,
      badge: 'Yeni Nesil Restoran Yönetimi',
      eyebrow: 'İşletmenizi Geleceğe Taşıyın',
      title: 'Restoranınızın Dijital Dönüşümünü',
      titleAccent: 'Bugün Başlatın',
      description:
        'QR menü, güvenli ödeme, mutfak ve garson panelleriyle işletmenizin bütün operasyonunu tek sistemde yönetin.',
      benefits: [
        { icon: 'speed', title: 'Hızlı Kurulum', text: 'Teknik karmaşayla uğraşmadan kısa sürede kullanıma başlayın.' },
        { icon: 'qr_code_2', title: 'QR Menü', text: 'Müşterilerinize temassız ve modern bir menü deneyimi sunun.' },
        { icon: 'account_balance_wallet', title: 'Güvenli Online Ödeme', text: 'Sipariş ödemelerini güvenli altyapı üzerinden alın.' },
        { icon: 'soup_kitchen', title: 'Mutfak ve Garson Panelleri', text: 'Sipariş hazırlama ve servis sürecini tek sistemde yönetin.' },
        { icon: 'monitoring', title: 'Anlık Raporlama', text: 'Gelir, sipariş ve işletme performansınızı kolayca takip edin.' },
      ],
      showcaseNote: 'Bilgileriniz güvenli şekilde korunur.',
      formEyebrow: 'İşletme Hesabı Oluşturun',
      formTitle: 'Şükran App’e Kayıt Olun',
      formSubtitle: 'İşletme bilgilerinizi girerek hesabınızı oluşturun.',
      loginPrompt: 'Zaten hesabınız var mı?',
      loginLabel: 'Giriş Yap',
      secureNote: 'Bağlantınız güvenli şekilde şifrelenmektedir.',
      homeLabel: 'Ana Sayfaya Dön',
    },
  },

  /** Tasarımcının oluşturduğu sayfalar: /sayfa/{slug} adresinde yayınlanır. */
  pages: [],
};

/** Yeni blok şablonları (Tasarımcı "Blok ekle" dediğinde). */
export const BLOCK_TEMPLATES = {
  hero: {
    type: 'hero',
    eyebrow: 'Yeni',
    title: 'Büyük başlık',
    text: 'Kısa bir açıklama yazın.',
    buttonLabel: 'Hemen Başla',
    buttonLink: '/kayit-ol',
    backgroundImage: '',
    align: 'center',
    tone: 'dark',
  },
  heading: { type: 'heading', title: 'Bölüm başlığı', subtitle: '', align: 'center' },
  text: { type: 'text', text: 'Paragraf metni. Boş satır bırakarak yeni paragraf açabilirsiniz.', align: 'left' },
  image: { type: 'image', src: '', alt: '', caption: '', rounded: true, width: 'wide' },
  imageText: {
    type: 'imageText',
    src: '',
    alt: '',
    title: 'Görsel ve metin',
    text: 'Görselin yanında duran açıklama.',
    buttonLabel: '',
    buttonLink: '',
    imageRight: false,
  },
  features: {
    type: 'features',
    title: 'Özellikler',
    columns: 3,
    items: [
      { icon: 'bolt', title: 'Hızlı', text: 'Açıklama' },
      { icon: 'shield', title: 'Güvenli', text: 'Açıklama' },
      { icon: 'star', title: 'Kaliteli', text: 'Açıklama' },
    ],
  },
  stats: {
    type: 'stats',
    items: [
      { value: '1-2 gün', label: 'Kurulum' },
      { value: '7/24', label: 'Erişim' },
      { value: '%100', label: 'Tarayıcıdan' },
    ],
  },
  cta: {
    type: 'cta',
    title: 'Hemen başlayın',
    text: 'Kısa bir çağrı metni.',
    buttonLabel: 'Kayıt Ol',
    buttonLink: '/kayit-ol',
    secondaryLabel: '',
    secondaryLink: '',
  },
  faq: { type: 'faq', title: 'Sık sorulan sorular', items: [{ question: 'Soru?', answer: 'Yanıt.' }] },
  quote: { type: 'quote', text: 'Bir alıntı veya müşteri görüşü.', author: 'Ad Soyad', role: 'Restoran sahibi' },
  buttons: {
    type: 'buttons',
    align: 'center',
    items: [{ label: 'Birinci buton', link: '/kayit-ol', style: 'primary' }],
  },
  gallery: { type: 'gallery', columns: 3, items: [] },
  video: { type: 'video', src: '', title: 'Tanıtım videosu' },
  spacer: { type: 'spacer', size: 48 },
  divider: { type: 'divider' },
};

export const BLOCK_LABELS = {
  hero: 'Büyük karşılama',
  heading: 'Başlık',
  text: 'Metin',
  image: 'Görsel',
  imageText: 'Görsel + metin',
  features: 'Özellik kartları',
  stats: 'Sayılar',
  cta: 'Çağrı kutusu',
  faq: 'Soru-cevap',
  quote: 'Alıntı',
  buttons: 'Butonlar',
  gallery: 'Galeri',
  video: 'Video (YouTube)',
  spacer: 'Boşluk',
  divider: 'Çizgi',
};

export function newPage(slug, title) {
  return {
    slug,
    title,
    published: true,
    showInNav: false,
    seoTitle: title,
    seoDescription: '',
    blocks: [structuredClone(BLOCK_TEMPLATES.hero), structuredClone(BLOCK_TEMPLATES.text)],
  };
}
