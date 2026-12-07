import { ALLOWED_FONTS } from '../../siteDesign/theme.js';

/**
 * Tasarımcı panelindeki form alanları. Her alan: k (anahtar), t (tür), l (etiket).
 * Türler: text, textarea, color, range, select, toggle, image, link, icon, list.
 * "list" türünde item (öğe alanları) ve newItem (yeni öğe şablonu) bulunur.
 * Alan adları sunucu kurallarına uyar: bağlantılar "...Link", görseller "...Image/src/logo".
 */

const linkItem = [
  { k: 'label', t: 'text', l: 'Yazı' },
  { k: 'link', t: 'link', l: 'Bağlantı' },
];

export const THEME_SCHEMA = [
  { group: 'Ana renkler' },
  { k: 'brand', t: 'color', l: 'Marka rengi', hint: 'Butonlar, koyu kartlar, menü vurgusu' },
  { k: 'brandDark', t: 'color', l: 'Koyu marka rengi', hint: 'Koyu bölümlerin zemini' },
  { k: 'accent', t: 'color', l: 'Vurgu rengi', hint: 'Ana çağrı butonları, ikon vurguları' },
  { k: 'accentLight', t: 'color', l: 'Açık vurgu rengi' },
  { group: 'Zemin ve yazı' },
  { k: 'background', t: 'color', l: 'Sayfa zemini' },
  { k: 'surface', t: 'color', l: 'Kart zemini' },
  { k: 'text', t: 'color', l: 'Ana yazı rengi' },
  { k: 'ink', t: 'color', l: 'Koyu metin / koyu bölüm' },
  { k: 'muted', t: 'color', l: 'İkincil yazı rengi' },
  { k: 'mutedStrong', t: 'color', l: 'Güçlü ikincil yazı' },
  { k: 'line', t: 'color', l: 'Çizgi ve kenarlık' },
  { group: 'Yazı tipleri' },
  { k: 'headingFont', t: 'select', l: 'Başlık yazı tipi', options: ALLOWED_FONTS.map((f) => [f, f]), font: true },
  { k: 'bodyFont', t: 'select', l: 'Metin yazı tipi', options: ALLOWED_FONTS.map((f) => [f, f]), font: true },
  { k: 'baseFontSize', t: 'range', l: 'Metin boyutu', min: 13, max: 20, unit: 'px' },
  { k: 'headingWeight', t: 'range', l: 'Başlık kalınlığı', min: 400, max: 900, step: 100 },
  { group: 'Biçim' },
  { k: 'radius', t: 'range', l: 'Kart köşe yuvarlaklığı', min: 0, max: 32, unit: 'px' },
  { k: 'buttonRadius', t: 'range', l: 'Buton köşe yuvarlaklığı', min: 0, max: 40, unit: 'px' },
  { k: 'shadow', t: 'range', l: 'Gölge yoğunluğu', min: 0, max: 3 },
  { k: 'contentWidth', t: 'range', l: 'İçerik genişliği', min: 960, max: 1600, step: 20, unit: 'px' },
  {
    k: 'buttonStyle',
    t: 'select',
    l: 'Buton stili',
    options: [
      ['solid', 'Dolu'],
      ['outline', 'Çerçeveli'],
      ['soft', 'Yumuşak'],
    ],
  },
  {
    k: 'headerStyle',
    t: 'select',
    l: 'Üst menü stili',
    options: [
      ['light', 'Açık'],
      ['dark', 'Koyu'],
      ['transparent', 'Buzlu cam'],
    ],
  },
];

/** Hazır renk paletleri: tek tıkla temaya uygulanır. */
export const THEME_PRESETS = [
  { name: 'Şükran (varsayılan)', values: { brand: '#06402B', brandDark: '#002819', accent: '#D4AF37', accentLight: '#FED65B', background: '#F8F9FA' } },
  { name: 'Gece Mavisi', values: { brand: '#1E3A8A', brandDark: '#0B1A44', accent: '#F59E0B', accentLight: '#FCD34D', background: '#F8FAFC' } },
  { name: 'Bordo', values: { brand: '#7F1D1D', brandDark: '#3F0D0D', accent: '#E0A458', accentLight: '#F5D19A', background: '#FBF7F4' } },
  { name: 'Zeytin', values: { brand: '#3F5E2A', brandDark: '#1F2F14', accent: '#C9A227', accentLight: '#E9D27A', background: '#F7F7F2' } },
  { name: 'Grafit', values: { brand: '#27272A', brandDark: '#09090B', accent: '#22C55E', accentLight: '#86EFAC', background: '#FAFAFA' } },
  { name: 'Terrakota', values: { brand: '#9A3412', brandDark: '#431407', accent: '#0F766E', accentLight: '#5EEAD4', background: '#FFF8F3' } },
];

export const SITE_SCHEMA = [
  { k: 'name', t: 'text', l: 'Site adı' },
  { k: 'logo', t: 'image', l: 'Logo' },
  { group: 'Duyuru şeridi (sayfanın en üstü)' },
  { k: 'announcementText', t: 'text', l: 'Duyuru metni', hint: 'Boş bırakılırsa şerit görünmez' },
  { k: 'announcementLink', t: 'link', l: 'Duyuru bağlantısı' },
];

export const HEADER_SCHEMA = [
  { k: 'nav', t: 'list', l: 'Menü bağlantıları', item: linkItem, newItem: { label: 'Yeni bağlantı', link: '/' }, title: 'label' },
  { group: 'Sağdaki butonlar' },
  { k: 'showLogin', t: 'toggle', l: 'Giriş bağlantısını göster' },
  { k: 'loginLabel', t: 'text', l: 'Giriş yazısı' },
  { k: 'loginLink', t: 'link', l: 'Giriş bağlantısı' },
  { k: 'showCta', t: 'toggle', l: 'Çağrı butonunu göster' },
  { k: 'ctaLabel', t: 'text', l: 'Buton yazısı' },
  { k: 'ctaLink', t: 'link', l: 'Buton bağlantısı' },
];

export const FOOTER_SCHEMA = [
  {
    k: 'style',
    t: 'select',
    l: 'Alt bilgi stili',
    options: [
      ['dark', 'Koyu'],
      ['brand', 'Marka rengi'],
      ['light', 'Açık'],
    ],
  },
  { k: 'description', t: 'textarea', l: 'Kısa açıklama' },
  { k: 'showPaymentBadge', t: 'toggle', l: 'Ödeme rozetini göster' },
  { k: 'showNav', t: 'toggle', l: 'Bağlantılar sütununu göster' },
  { k: 'navTitle', t: 'text', l: 'Bağlantılar sütunu başlığı' },
  { k: 'navLinks', t: 'list', l: 'Bağlantılar', item: linkItem, newItem: { label: 'Yeni bağlantı', link: '/' }, title: 'label' },
  { k: 'legalTitle', t: 'text', l: 'Hukuki sütun başlığı', hint: 'Hukuki bağlantılar zorunludur, kaldırılamaz' },
  {
    k: 'extraColumns',
    t: 'list',
    l: 'Ek sütunlar (en fazla 4)',
    item: [
      { k: 'title', t: 'text', l: 'Sütun başlığı' },
      { k: 'links', t: 'list', l: 'Bağlantılar', item: linkItem, newItem: { label: 'Yeni bağlantı', link: '/' }, title: 'label' },
    ],
    newItem: { title: 'Yeni sütun', links: [{ label: 'Bağlantı', link: '/' }] },
    title: 'title',
  },
  { group: 'İletişim' },
  { k: 'showContact', t: 'toggle', l: 'İletişim sütununu göster' },
  { k: 'contactTitle', t: 'text', l: 'Sütun başlığı' },
  { k: 'email', t: 'text', l: 'E-posta' },
  { k: 'phone', t: 'text', l: 'Telefon (görünen)' },
  { k: 'phoneLink', t: 'link', l: 'Telefon bağlantısı', hint: 'tel:+90...' },
  { k: 'address', t: 'textarea', l: 'Adres' },
  { k: 'showSocials', t: 'toggle', l: 'Sosyal medya simgelerini göster' },
  {
    k: 'socials',
    t: 'list',
    l: 'Sosyal medya',
    item: [
      { k: 'icon', t: 'icon', l: 'Simge' },
      { k: 'label', t: 'text', l: 'Ad' },
      { k: 'link', t: 'link', l: 'Bağlantı' },
    ],
    newItem: { icon: 'link', label: 'Yeni', link: 'https://' },
    title: 'label',
  },
  { group: 'En alt satır' },
  { k: 'copyright', t: 'text', l: 'Telif yazısı' },
  { k: 'tagline', t: 'text', l: 'Slogan' },
];

const headingFields = [
  { k: 'eyebrow', t: 'text', l: 'Üst başlık' },
  { k: 'title', t: 'text', l: 'Başlık' },
  { k: 'description', t: 'textarea', l: 'Açıklama' },
];

const iconTitleText = [
  { k: 'icon', t: 'icon', l: 'Simge' },
  { k: 'title', t: 'text', l: 'Başlık' },
  { k: 'text', t: 'textarea', l: 'Metin' },
];

export const HOME_SCHEMAS = {
  hero: [
    { k: 'eyebrow', t: 'text', l: 'Üst başlık' },
    { k: 'title', t: 'textarea', l: 'Başlık' },
    { k: 'titleHighlight', t: 'text', l: 'Vurgulu kelime', hint: 'Başlığın sonunda vurgu rengiyle görünür' },
    { k: 'description', t: 'textarea', l: 'Açıklama' },
    { group: 'Butonlar' },
    { k: 'primaryLabel', t: 'text', l: 'Ana buton yazısı' },
    { k: 'primaryLink', t: 'link', l: 'Ana buton bağlantısı' },
    { k: 'secondaryLabel', t: 'text', l: 'İkinci buton yazısı' },
    { k: 'secondaryLink', t: 'link', l: 'İkinci buton bağlantısı' },
    { group: 'Görseller' },
    { k: 'backgroundImage', t: 'image', l: 'Arka plan görseli' },
    { k: 'overlayOpacity', t: 'range', l: 'Arka plan karartma', min: 0, max: 100, unit: '%' },
    { k: 'sideImage', t: 'image', l: 'Yan görsel' },
    { k: 'sideImageAlt', t: 'text', l: 'Yan görsel açıklaması (erişilebilirlik)' },
    { k: 'floatingTitle', t: 'text', l: 'Yüzen kart küçük yazı' },
    { k: 'floatingText', t: 'text', l: 'Yüzen kart başlık' },
    {
      k: 'trust',
      t: 'list',
      l: 'Güven maddeleri',
      item: [
        { k: 'icon', t: 'icon', l: 'Simge' },
        { k: 'text', t: 'text', l: 'Metin' },
      ],
      newItem: { icon: 'check_circle', text: 'Yeni madde' },
      title: 'text',
    },
  ],
  divider: [{ k: 'icon', t: 'icon', l: 'Ortadaki simge' }],
  features: [
    ...headingFields,
    {
      k: 'steps',
      t: 'list',
      l: 'Süreç adımları',
      item: [
        { k: 'icon', t: 'icon', l: 'Simge' },
        { k: 'title', t: 'text', l: 'Başlık' },
      ],
      newItem: { icon: 'check', title: 'Yeni adım' },
      title: 'title',
    },
    {
      k: 'cards',
      t: 'list',
      l: 'Kartlar',
      item: [
        { k: 'icon', t: 'icon', l: 'Simge' },
        { k: 'label', t: 'text', l: 'Etiket' },
        { k: 'title', t: 'text', l: 'Başlık' },
        { k: 'text', t: 'textarea', l: 'Metin' },
        { k: 'dark', t: 'toggle', l: 'Koyu ve geniş kart' },
      ],
      newItem: { icon: 'star', label: 'Etiket', title: 'Yeni kart', text: 'Açıklama', dark: false },
      title: 'title',
    },
  ],
  unique: [
    ...headingFields,
    { k: 'items', t: 'list', l: 'Özellikler', item: iconTitleText, newItem: { icon: 'star', title: 'Yeni özellik', text: 'Açıklama' }, title: 'title' },
  ],
  platform: [
    ...headingFields,
    { k: 'image', t: 'image', l: 'Görsel' },
    { k: 'imageAlt', t: 'text', l: 'Görsel açıklaması' },
    { k: 'metricTitle', t: 'text', l: 'Rozet başlığı' },
    { k: 'metricText', t: 'text', l: 'Rozet metni' },
    { k: 'items', t: 'list', l: 'Özellikler', item: iconTitleText, newItem: { icon: 'star', title: 'Yeni', text: 'Açıklama' }, title: 'title' },
  ],
  pricing: [
    ...headingFields,
    { k: 'popularLabel', t: 'text', l: '"Öne çıkan" etiketi' },
    { k: 'monthlyLabel', t: 'text', l: 'Aylık yazısı' },
    { k: 'yearlyLabel', t: 'text', l: 'Yıllık yazısı' },
    { k: 'startLabel', t: 'text', l: 'Kayıt butonu yazısı' },
    { k: 'contactLabel', t: 'text', l: 'Teklif butonu yazısı' },
    { note: 'Paket adları, fiyatlar ve maddeler Süper Admin > Paketler ekranından yönetilir.' },
  ],
  faq: [
    ...headingFields,
    {
      k: 'items',
      t: 'list',
      l: 'Sorular',
      item: [
        { k: 'question', t: 'text', l: 'Soru' },
        { k: 'answer', t: 'textarea', l: 'Yanıt' },
      ],
      newItem: { question: 'Yeni soru?', answer: 'Yanıt' },
      title: 'question',
    },
  ],
  finalCta: [
    ...headingFields,
    { k: 'primaryLabel', t: 'text', l: 'Ana buton yazısı' },
    { k: 'primaryLink', t: 'link', l: 'Ana buton bağlantısı' },
    { k: 'secondaryLabel', t: 'text', l: 'İkinci buton yazısı' },
    { k: 'secondaryLink', t: 'link', l: 'İkinci buton bağlantısı' },
  ],
};

const alignField = {
  k: 'align',
  t: 'select',
  l: 'Hizalama',
  options: [
    ['left', 'Sola'],
    ['center', 'Ortaya'],
    ['right', 'Sağa'],
  ],
};

export const BLOCK_SCHEMAS = {
  hero: [
    { k: 'eyebrow', t: 'text', l: 'Üst başlık' },
    { k: 'title', t: 'textarea', l: 'Başlık' },
    { k: 'text', t: 'textarea', l: 'Metin' },
    { k: 'buttonLabel', t: 'text', l: 'Buton yazısı' },
    { k: 'buttonLink', t: 'link', l: 'Buton bağlantısı' },
    { k: 'secondaryLabel', t: 'text', l: 'İkinci buton yazısı' },
    { k: 'secondaryLink', t: 'link', l: 'İkinci buton bağlantısı' },
    { k: 'backgroundImage', t: 'image', l: 'Arka plan görseli' },
    alignField,
    {
      k: 'tone',
      t: 'select',
      l: 'Renk',
      options: [
        ['dark', 'Koyu'],
        ['light', 'Açık'],
      ],
    },
  ],
  heading: [{ k: 'title', t: 'text', l: 'Başlık' }, { k: 'subtitle', t: 'textarea', l: 'Alt başlık' }, alignField],
  text: [{ k: 'text', t: 'textarea', l: 'Metin', rows: 8 }, alignField],
  image: [
    { k: 'src', t: 'image', l: 'Görsel' },
    { k: 'alt', t: 'text', l: 'Açıklama (erişilebilirlik)' },
    { k: 'caption', t: 'text', l: 'Alt yazı' },
    { k: 'rounded', t: 'toggle', l: 'Yuvarlak köşe' },
    {
      k: 'width',
      t: 'select',
      l: 'Genişlik',
      options: [
        ['narrow', 'Dar'],
        ['wide', 'Geniş'],
        ['full', 'Tam'],
      ],
    },
  ],
  imageText: [
    { k: 'src', t: 'image', l: 'Görsel' },
    { k: 'alt', t: 'text', l: 'Görsel açıklaması' },
    { k: 'title', t: 'text', l: 'Başlık' },
    { k: 'text', t: 'textarea', l: 'Metin' },
    { k: 'buttonLabel', t: 'text', l: 'Buton yazısı' },
    { k: 'buttonLink', t: 'link', l: 'Buton bağlantısı' },
    { k: 'imageRight', t: 'toggle', l: 'Görsel sağda' },
  ],
  features: [
    { k: 'title', t: 'text', l: 'Başlık' },
    {
      k: 'columns',
      t: 'select',
      l: 'Sütun',
      options: [
        [2, '2'],
        [3, '3'],
        [4, '4'],
      ],
      number: true,
    },
    { k: 'items', t: 'list', l: 'Kartlar', item: iconTitleText, newItem: { icon: 'star', title: 'Yeni', text: 'Açıklama' }, title: 'title' },
  ],
  stats: [
    {
      k: 'items',
      t: 'list',
      l: 'Sayılar',
      item: [
        { k: 'value', t: 'text', l: 'Değer' },
        { k: 'label', t: 'text', l: 'Etiket' },
      ],
      newItem: { value: '100+', label: 'Etiket' },
      title: 'value',
    },
  ],
  cta: [
    { k: 'title', t: 'text', l: 'Başlık' },
    { k: 'text', t: 'textarea', l: 'Metin' },
    { k: 'buttonLabel', t: 'text', l: 'Buton yazısı' },
    { k: 'buttonLink', t: 'link', l: 'Buton bağlantısı' },
    { k: 'secondaryLabel', t: 'text', l: 'İkinci buton yazısı' },
    { k: 'secondaryLink', t: 'link', l: 'İkinci buton bağlantısı' },
  ],
  faq: [
    { k: 'title', t: 'text', l: 'Başlık' },
    {
      k: 'items',
      t: 'list',
      l: 'Sorular',
      item: [
        { k: 'question', t: 'text', l: 'Soru' },
        { k: 'answer', t: 'textarea', l: 'Yanıt' },
      ],
      newItem: { question: 'Yeni soru?', answer: 'Yanıt' },
      title: 'question',
    },
  ],
  quote: [
    { k: 'text', t: 'textarea', l: 'Alıntı' },
    { k: 'author', t: 'text', l: 'Kişi' },
    { k: 'role', t: 'text', l: 'Ünvan' },
  ],
  buttons: [
    alignField,
    {
      k: 'items',
      t: 'list',
      l: 'Butonlar',
      item: [
        { k: 'label', t: 'text', l: 'Yazı' },
        { k: 'link', t: 'link', l: 'Bağlantı' },
        {
          k: 'style',
          t: 'select',
          l: 'Stil',
          options: [
            ['primary', 'Vurgu'],
            ['brand', 'Marka'],
            ['secondary', 'Çerçeveli'],
          ],
        },
      ],
      newItem: { label: 'Buton', link: '/', style: 'primary' },
      title: 'label',
    },
  ],
  gallery: [
    {
      k: 'columns',
      t: 'select',
      l: 'Sütun',
      options: [
        [2, '2'],
        [3, '3'],
        [4, '4'],
      ],
      number: true,
    },
    {
      k: 'items',
      t: 'list',
      l: 'Görseller',
      item: [
        { k: 'src', t: 'image', l: 'Görsel' },
        { k: 'alt', t: 'text', l: 'Açıklama' },
      ],
      newItem: { src: '', alt: '' },
      title: 'alt',
    },
  ],
  video: [
    { k: 'src', t: 'link', l: 'YouTube adresi', hint: 'https://www.youtube.com/watch?v=...' },
    { k: 'title', t: 'text', l: 'Başlık' },
  ],
  spacer: [{ k: 'size', t: 'range', l: 'Yükseklik', min: 0, max: 200, step: 4, unit: 'px' }],
  divider: [],
};

export const PAGE_SCHEMA = [
  { k: 'title', t: 'text', l: 'Sayfa başlığı' },
  { k: 'published', t: 'toggle', l: 'Yayında', hint: 'Kapalıysa yalnızca önizlemede görünür' },
  { k: 'showInNav', t: 'toggle', l: 'Üst menüde göster' },
  { k: 'seoTitle', t: 'text', l: 'Arama motoru başlığı' },
  { k: 'seoDescription', t: 'textarea', l: 'Arama motoru açıklaması' },
];

/** Önizlemede gezilebilecek sabit sayfalar. */
export const PREVIEW_PAGES = [
  ['/', 'Ana Sayfa'],
  ['/hizmetler', 'Hizmetler'],
  ['/hakkimizda', 'Hakkımızda'],
  ['/iletisim', 'İletişim'],
  ['/giris-yap', 'Giriş ekranı'],
  ['/kayit-ol', 'Kayıt ekranı'],
  ['/kvkk', 'KVKK'],
];

export const DEVICES = {
  desktop: { label: 'Masaüstü', icon: 'web', width: '100%' },
  tablet: { label: 'Tablet', icon: 'devices', width: 820 },
  mobile: { label: 'Telefon', icon: 'smartphone', width: 390 },
};

/* ---------- Giriş ve kayıt ekranları ---------- */

const authShowcase = [
  { group: 'Sol tanıtım alanı' },
  { k: 'showcaseImage', t: 'image', l: 'Arka plan görseli' },
  { k: 'overlayOpacity', t: 'range', l: 'Karartma', min: 40, max: 100, unit: '%' },
  { k: 'badge', t: 'text', l: 'Rozet yazısı' },
  { k: 'eyebrow', t: 'text', l: 'Üst başlık' },
  { k: 'title', t: 'textarea', l: 'Başlık' },
  { k: 'titleAccent', t: 'text', l: 'Vurgulu satır' },
  { k: 'description', t: 'textarea', l: 'Açıklama' },
];

export const AUTH_SCHEMAS = {
  login: [
    ...authShowcase,
    {
      k: 'features',
      t: 'list',
      l: 'Özellik maddeleri',
      item: [
        { k: 'icon', t: 'icon', l: 'Simge' },
        { k: 'text', t: 'text', l: 'Metin' },
      ],
      newItem: { icon: 'check_circle', text: 'Yeni madde' },
      title: 'text',
    },
    { k: 'showStatus', t: 'toggle', l: 'Sistem durumu satırını göster' },
    { k: 'statusText', t: 'text', l: 'Sistem durumu yazısı' },
    { group: 'Form başlığı' },
    { k: 'formEyebrow', t: 'text', l: 'Üst yazı' },
    { k: 'formTitle', t: 'text', l: 'Başlık' },
    { k: 'formSubtitle', t: 'text', l: 'Alt yazı' },
    { k: 'registerPrompt', t: 'text', l: 'Kayıt sorusu' },
    { k: 'registerLabel', t: 'text', l: 'Kayıt bağlantısı yazısı' },
    { group: 'Formun altı' },
    { k: 'roleHint', t: 'textarea', l: 'Rol bilgilendirmesi' },
    { k: 'supportText', t: 'text', l: 'Destek sorusu' },
    { k: 'supportLabel', t: 'text', l: 'Destek bağlantısı yazısı' },
    { k: 'supportLink', t: 'link', l: 'Destek bağlantısı' },
    { k: 'secureNote', t: 'text', l: 'Güvenlik notu' },
    { k: 'homeLabel', t: 'text', l: '"Ana sayfaya dön" yazısı' },
  ],
  register: [
    ...authShowcase,
    {
      k: 'benefits',
      t: 'list',
      l: 'Avantaj kartları',
      item: [
        { k: 'icon', t: 'icon', l: 'Simge' },
        { k: 'title', t: 'text', l: 'Başlık' },
        { k: 'text', t: 'textarea', l: 'Açıklama' },
      ],
      newItem: { icon: 'check_circle', title: 'Yeni avantaj', text: '' },
      title: 'title',
    },
    { k: 'showcaseNote', t: 'text', l: 'Alt not' },
    { group: 'Form başlığı' },
    { k: 'formEyebrow', t: 'text', l: 'Üst yazı' },
    { k: 'formTitle', t: 'text', l: 'Başlık' },
    { k: 'formSubtitle', t: 'text', l: 'Alt yazı' },
    { k: 'loginPrompt', t: 'text', l: 'Giriş sorusu' },
    { k: 'loginLabel', t: 'text', l: 'Giriş bağlantısı yazısı' },
    { k: 'secureNote', t: 'text', l: 'Güvenlik notu' },
    { k: 'homeLabel', t: 'text', l: '"Ana sayfaya dön" yazısı' },
  ],
};

export const AUTH_SCREENS = [
  ['login', 'Giriş ekranı', '/giris-yap'],
  ['register', 'Kayıt ekranı', '/kayit-ol'],
];

/* ---------- Hazır sayfalar (Hizmetler, Hakkımızda, İletişim) ---------- */

const buttonPair = [
  { group: 'Butonlar' },
  { k: 'primaryLabel', t: 'text', l: 'Ana buton yazısı' },
  { k: 'primaryLink', t: 'link', l: 'Ana buton bağlantısı' },
  { k: 'secondaryLabel', t: 'text', l: 'İkinci buton yazısı' },
  { k: 'secondaryLink', t: 'link', l: 'İkinci buton bağlantısı' },
];

const splitTitle = [
  { k: 'titleBefore', t: 'text', l: 'Başlık (baş)' },
  { k: 'titleAccent', t: 'text', l: 'Başlık (vurgulu kısım)' },
  { k: 'titleAfter', t: 'text', l: 'Başlık (son)' },
];

const heroImages = [
  { group: 'Arka plan' },
  { k: 'backgroundImage', t: 'image', l: 'Arka plan görseli' },
  { k: 'overlayOpacity', t: 'range', l: 'Karartma', min: 0, max: 100, unit: '%' },
];

const iconCards = (k, l, extra = []) => ({
  k,
  t: 'list',
  l,
  item: [{ k: 'icon', t: 'icon', l: 'Simge' }, { k: 'title', t: 'text', l: 'Başlık' }, { k: 'text', t: 'textarea', l: 'Metin' }, ...extra],
  newItem: { icon: 'star', title: 'Yeni kart', text: '' },
  title: 'title',
});

const numberedSteps = (k, l, withIcon) => ({
  k,
  t: 'list',
  l,
  item: [
    { k: 'number', t: 'text', l: 'Numara' },
    ...(withIcon ? [{ k: 'icon', t: 'icon', l: 'Simge' }] : []),
    { k: 'title', t: 'text', l: 'Başlık' },
    { k: 'text', t: 'textarea', l: 'Metin' },
  ],
  newItem: { number: '', ...(withIcon ? { icon: 'check' } : {}), title: 'Yeni adım', text: '' },
  title: 'title',
});

const heading = [
  { k: 'eyebrow', t: 'text', l: 'Üst başlık' },
  { k: 'title', t: 'textarea', l: 'Başlık' },
  { k: 'description', t: 'textarea', l: 'Açıklama' },
];

export const BUILTIN_SCHEMAS = {
  services: {
    hero: [
      { k: 'eyebrow', t: 'text', l: 'Üst başlık' },
      ...splitTitle,
      { k: 'description', t: 'textarea', l: 'Açıklama' },
      ...buttonPair,
      {
        k: 'tags',
        t: 'list',
        l: 'Etiketler',
        item: [{ k: 'text', t: 'text', l: 'Etiket' }],
        newItem: { text: 'Yeni etiket' },
        title: 'text',
      },
      { group: 'Görseller' },
      { k: 'visualImage', t: 'image', l: 'Sağdaki görsel' },
      { k: 'visualAlt', t: 'text', l: 'Görsel açıklaması (erişilebilirlik)' },
      ...heroImages,
    ],
    divider: [{ k: 'icon', t: 'icon', l: 'Ortadaki simge' }],
    management: [
      { k: 'eyebrow', t: 'text', l: 'Üst başlık' },
      { k: 'title', t: 'text', l: 'Başlık' },
      { k: 'titleAccent', t: 'text', l: 'Vurgulu kısım' },
      { k: 'description', t: 'textarea', l: 'Açıklama' },
      { k: 'screenImage', t: 'image', l: 'Panel ekran görüntüsü', hint: 'Boş bırakılırsa hazır ekran görüntüsü kullanılır' },
      {
        k: 'stats',
        t: 'list',
        l: 'Görsel üzerindeki rakamlar (en fazla 3)',
        item: [
          { k: 'label', t: 'text', l: 'Etiket' },
          { k: 'value', t: 'text', l: 'Değer' },
        ],
        newItem: { label: 'Etiket', value: '0' },
        title: 'label',
      },
      iconCards('items', 'Özellik kartları'),
      ...buttonPair,
    ],
    process: [
      ...heading,
      {
        k: 'steps',
        t: 'list',
        l: 'Adımlar',
        item: [
          { k: 'number', t: 'text', l: 'Numara' },
          { k: 'icon', t: 'icon', l: 'Simge' },
          { k: 'eyebrow', t: 'text', l: 'Üst yazı' },
          { k: 'title', t: 'text', l: 'Başlık' },
          { k: 'text', t: 'textarea', l: 'Metin' },
          { k: 'benefits', t: 'textarea', l: 'Maddeler', hint: 'Her satır bir madde' },
        ],
        newItem: { number: '05', icon: 'check', eyebrow: '', title: 'Yeni adım', text: '', benefits: '' },
        title: 'title',
      },
    ],
    pricing: [
      ...heading,
      { k: 'popularLabel', t: 'text', l: 'Öne çıkan paket rozeti' },
      { k: 'monthlyLabel', t: 'text', l: '"Aylık" yazısı' },
      { k: 'yearlyLabel', t: 'text', l: '"Yıllık" yazısı' },
      { k: 'startLabel', t: 'text', l: 'Paket butonu yazısı' },
      { k: 'quoteLabel', t: 'text', l: 'Teklif paketi butonu yazısı', hint: 'Paket adları ve fiyatlar SuperAdmin > Paketler ekranından gelir' },
    ],
  },
  about: {
    hero: [
      { k: 'eyebrow', t: 'text', l: 'Üst başlık' },
      ...splitTitle,
      { k: 'description', t: 'textarea', l: 'Açıklama' },
      ...buttonPair,
      { group: 'Görseller' },
      { k: 'visualImage', t: 'image', l: 'Sağdaki görsel' },
      { k: 'visualAlt', t: 'text', l: 'Görsel açıklaması (erişilebilirlik)' },
      { k: 'labelSmall', t: 'text', l: 'Görsel etiketi (küçük)' },
      { k: 'labelStrong', t: 'text', l: 'Görsel etiketi (kalın)' },
      ...heroImages,
    ],
    who: [
      { k: 'eyebrow', t: 'text', l: 'Üst başlık' },
      { k: 'title', t: 'text', l: 'Başlık' },
      { k: 'lead', t: 'textarea', l: 'Giriş paragrafı' },
      { k: 'columnOne', t: 'textarea', l: 'Birinci sütun' },
      { k: 'columnTwo', t: 'textarea', l: 'İkinci sütun' },
    ],
    story: [
      { k: 'eyebrow', t: 'text', l: 'Üst başlık' },
      { k: 'title', t: 'text', l: 'Başlık' },
      { k: 'text', t: 'textarea', l: 'Metin' },
      {
        k: 'metrics',
        t: 'list',
        l: 'Rakamlar',
        item: [
          { k: 'value', t: 'text', l: 'Değer' },
          { k: 'label', t: 'text', l: 'Etiket' },
        ],
        newItem: { value: '0', label: 'Etiket' },
        title: 'label',
      },
    ],
    vision: [
      { group: 'Vizyon' },
      { k: 'visionIcon', t: 'icon', l: 'Simge' },
      { k: 'visionEyebrow', t: 'text', l: 'Üst yazı' },
      { k: 'visionTitle', t: 'text', l: 'Başlık' },
      { k: 'visionText', t: 'textarea', l: 'Metin' },
      { group: 'Misyon' },
      { k: 'missionIcon', t: 'icon', l: 'Simge' },
      { k: 'missionEyebrow', t: 'text', l: 'Üst yazı' },
      { k: 'missionTitle', t: 'text', l: 'Başlık' },
      { k: 'missionText', t: 'textarea', l: 'Metin' },
    ],
    problems: [
      ...heading,
      { k: 'solutionLabel', t: 'text', l: '"Çözüm" etiketi' },
      iconCards('items', 'Problem kartları', [
        { k: 'solution', t: 'textarea', l: 'Çözüm metni' },
        {
          k: 'size',
          t: 'select',
          l: 'Kart boyutu',
          options: [
            ['small', 'Küçük'],
            ['medium', 'Orta'],
            ['large', 'Büyük'],
            ['wide', 'Geniş'],
            ['full', 'Tam satır'],
          ],
        },
        { k: 'dark', t: 'toggle', l: 'Koyu kart' },
      ]),
    ],
    values: [
      { k: 'eyebrow', t: 'text', l: 'Üst başlık' },
      { k: 'title', t: 'text', l: 'Başlık' },
      numberedSteps('items', 'Değerler', false),
    ],
    businesses: [{ k: 'eyebrow', t: 'text', l: 'Üst başlık' }, ...splitTitle, iconCards('items', 'İşletme türleri')],
    working: [...heading, numberedSteps('steps', 'Adımlar', false)],
    manifesto: [
      { k: 'textBefore', t: 'textarea', l: 'Alıntı (baş)' },
      { k: 'textAccent', t: 'text', l: 'Alıntı (vurgulu kelime)' },
      { k: 'textAfter', t: 'text', l: 'Alıntı (son)' },
      { k: 'signature', t: 'text', l: 'İmza' },
    ],
    finalCta: [...heading, ...buttonPair],
  },
  contact: {
    hero: [
      { k: 'eyebrow', t: 'text', l: 'Üst başlık' },
      { k: 'title', t: 'textarea', l: 'Başlık' },
      { k: 'titleAccent', t: 'text', l: 'Vurgulu satır' },
      { k: 'description', t: 'textarea', l: 'Açıklama' },
      {
        k: 'trust',
        t: 'list',
        l: 'Güven maddeleri',
        item: [{ k: 'text', t: 'text', l: 'Metin' }],
        newItem: { text: 'Yeni madde' },
        title: 'text',
      },
      { group: 'Yardım kutusu' },
      { k: 'helpEyebrow', t: 'text', l: 'Üst yazı' },
      { k: 'helpTitle', t: 'text', l: 'Başlık' },
      {
        k: 'topics',
        t: 'list',
        l: 'Konular (tıklanınca forma kaydırır)',
        item: [
          { k: 'icon', t: 'icon', l: 'Simge' },
          { k: 'title', t: 'text', l: 'Başlık' },
        ],
        newItem: { icon: 'help', title: 'Yeni konu' },
        title: 'title',
      },
      ...heroImages,
    ],
    cards: [
      {
        k: 'items',
        t: 'list',
        l: 'İletişim kartları',
        item: [
          { k: 'icon', t: 'icon', l: 'Simge' },
          { k: 'title', t: 'text', l: 'Başlık' },
          { k: 'text', t: 'text', l: 'Açıklama' },
          { k: 'value', t: 'text', l: 'Değer (e-posta, telefon...)' },
          { k: 'link', t: 'link', l: 'Bağlantı', hint: 'mailto:, tel: veya boş' },
        ],
        newItem: { icon: 'mail', title: 'Yeni kart', text: '', value: '', link: '' },
        title: 'title',
      },
    ],
    form: [
      ...heading,
      { k: 'submitLabel', t: 'text', l: 'Gönder butonu yazısı' },
      { k: 'successTitle', t: 'text', l: 'Başarı başlığı' },
      { k: 'successText', t: 'text', l: 'Başarı metni', hint: 'Form alanları sabittir; yalnızca yazılar değişir' },
      { group: 'Yan kutu' },
      { k: 'asideEyebrow', t: 'text', l: 'Üst yazı' },
      { k: 'asideTitle', t: 'textarea', l: 'Başlık' },
      { k: 'asideText', t: 'textarea', l: 'Açıklama' },
      iconCards('advantages', 'Avantajlar'),
      { k: 'responseLabel', t: 'text', l: 'Geri dönüş etiketi' },
      { k: 'responseValue', t: 'text', l: 'Geri dönüş süresi' },
    ],
    process: [...heading, numberedSteps('steps', 'Adımlar', true)],
    location: [
      ...heading,
      { k: 'addressTitle', t: 'text', l: 'Adres başlığı' },
      { k: 'address', t: 'textarea', l: 'Adres' },
      { k: 'hoursTitle', t: 'text', l: 'Saatler başlığı' },
      { k: 'hours', t: 'textarea', l: 'Çalışma saatleri', hint: 'Her satır ayrı gösterilir' },
      { group: 'Harita' },
      { k: 'mapQuery', t: 'text', l: 'Haritada aranacak yer', hint: 'Örn: Eyyübiye, Şanlıurfa' },
      { k: 'mapButtonLabel', t: 'text', l: 'Harita butonu yazısı' },
      { k: 'markerTitle', t: 'text', l: 'Harita etiketi başlığı' },
      { k: 'markerSubtitle', t: 'text', l: 'Harita etiketi alt yazısı' },
    ],
    faq: [
      { k: 'eyebrow', t: 'text', l: 'Üst başlık' },
      { k: 'title', t: 'text', l: 'Başlık' },
      {
        k: 'items',
        t: 'list',
        l: 'Sorular',
        item: [
          { k: 'question', t: 'text', l: 'Soru' },
          { k: 'answer', t: 'textarea', l: 'Yanıt' },
        ],
        newItem: { question: 'Yeni soru?', answer: '' },
        title: 'question',
      },
    ],
    finalCta: [...heading, ...buttonPair],
  },
};
