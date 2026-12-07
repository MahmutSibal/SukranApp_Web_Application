/**
 * Hazır sayfaların (Hizmetler, Hakkımızda, İletişim) varsayılan içeriği: bugünkü sitenin birebir metni.
 * Tasarımcının değiştirdiği alanlar bunun üzerine birleştirilir (theme.js > mergeDesign).
 * Kurallar defaultDesign.js'deki ile aynıdır (…Link: bağlantı, …Image: görsel, icon: simge adı).
 */

export const SERVICES_SECTIONS = [
  { key: 'hero', label: 'Karşılama (Hero)' },
  { key: 'divider', label: 'Dekoratif ayraç' },
  { key: 'management', label: 'Yönetim merkezi' },
  { key: 'process', label: 'Dijital sipariş süreci' },
  { key: 'pricing', label: 'Paketler (fiyatlar sunucudan)' },
];

export const ABOUT_SECTIONS = [
  { key: 'hero', label: 'Karşılama (Hero)' },
  { key: 'who', label: 'Biz kimiz?' },
  { key: 'story', label: 'Hikâyemiz ve rakamlar' },
  { key: 'vision', label: 'Vizyon ve misyon' },
  { key: 'problems', label: 'Operasyonel problemler' },
  { key: 'values', label: 'Kurumsal değerler' },
  { key: 'businesses', label: 'Kimler için' },
  { key: 'working', label: 'Nasıl çalışıyoruz?' },
  { key: 'manifesto', label: 'Manifesto' },
  { key: 'finalCta', label: 'Son çağrı (CTA)' },
];

export const CONTACT_SECTIONS = [
  { key: 'hero', label: 'Karşılama (Hero)' },
  { key: 'cards', label: 'İletişim kartları' },
  { key: 'form', label: 'Form ve avantajlar' },
  { key: 'process', label: 'Süreç adımları' },
  { key: 'location', label: 'Konum ve harita' },
  { key: 'faq', label: 'Sık sorulan sorular' },
  { key: 'finalCta', label: 'Son çağrı (CTA)' },
];

/** Hazır sayfalar: anahtar, adres, ad ve bölüm listesi (Tasarımcı paneli ve önizleme kullanır). */
export const BUILTIN_PAGES = [
  { key: 'services', path: '/hizmetler', label: 'Hizmetler', sections: SERVICES_SECTIONS },
  { key: 'about', path: '/hakkimizda', label: 'Hakkımızda', sections: ABOUT_SECTIONS },
  { key: 'contact', path: '/iletisim', label: 'İletişim', sections: CONTACT_SECTIONS },
];

export const SERVICES_DEFAULTS = {
  sectionOrder: SERVICES_SECTIONS.map((section) => section.key),
  hidden: [],
  hero: {
    backgroundImage: '/images/hizmetler-restoran.jpg',
    overlayOpacity: 100,
    eyebrow: 'Restoran Teknolojileri',
    titleBefore: 'Restoranınız İçin',
    titleAccent: 'Uçtan Uca',
    titleAfter: 'Dijital Hizmetler',
    description:
      'Şükran App; QR menü, güvenli online ödeme, garson çağırma, mutfak paneli ve admin yönetim araçlarıyla işletmenizin ihtiyaç duyduğu tüm dijital hizmetleri tek sistemde sunar.',
    primaryLabel: 'Hizmetleri İncele',
    primaryLink: '#yonetim-merkezi',
    secondaryLabel: 'Özel Sunum Talep Et',
    secondaryLink: '/iletisim',
    tags: [
      { text: 'QR Menü' },
      { text: 'Güvenli Ödeme' },
      { text: 'Garson Çağır' },
      { text: 'Mutfak Paneli' },
      { text: 'Yönetim Paneli' },
    ],
    visualImage: '/sukranapp.webp?v=3',
    visualAlt: 'Şükran App restoran teknolojileri',
  },
  divider: { icon: 'restaurant_menu' },
  management: {
    eyebrow: 'Yönetim Merkezi',
    title: 'İşletmenizin Tüm Kontrolü',
    titleAccent: 'Tek Bir Ekranda',
    description:
      'Şükran App; siparişlerin, masaların ve personellerin tek merkezden yönetilebildiği güçlü bir altyapı sunar.',
    /** Boşsa paketlenmiş panel ekran görüntüsü kullanılır. */
    screenImage: '',
    stats: [
      { label: 'Günlük Ciro', value: '₺42.850' },
      { label: 'Aktif Sipariş', value: '18' },
      { label: 'Masa Doluluk', value: '%82' },
    ],
    items: [
      { icon: 'monitoring', title: 'Anlık Takip', text: 'Canlı sipariş akışını ve masa durumlarını anlık olarak takip edin.' },
      { icon: 'payments', title: 'Kazanç Analizi', text: 'Ciro raporlarını ve işletmenizin finansal performansını görüntüleyin.' },
      { icon: 'table_restaurant', title: 'Masa Yönetimi', text: 'Masa aktiflik, müsaitlik ve QR kod durumlarını kolayca yönetin.' },
      { icon: 'inventory_2', title: 'Stok Kontrolü', text: 'Ürün ve kategori bazlı stok bilgilerini gerçek zamanlı takip edin.' },
      { icon: 'badge', title: 'Personel Yönetimi', text: 'Garson ve mutfak personellerine rol ve yetki tanımlamaları yapın.' },
      { icon: 'analytics', title: 'Raporlama', text: 'Gelişmiş veri analitiği ve performans metriklerini inceleyin.' },
    ],
    primaryLabel: 'Paneli İncele',
    primaryLink: '/kayit-ol',
    secondaryLabel: 'Demo Talep Et',
    secondaryLink: '/iletisim',
  },
  process: {
    eyebrow: 'Dijital Sipariş Deneyimi',
    title: 'QR Menüden Servise Akıcı ve Kusursuz Bir Deneyim',
    description:
      'Müşterilerinizin masaya oturduğu andan siparişin teslim edilmesine kadar geçen bütün süreci dijitalleştirin.',
    steps: [
      {
        number: '01',
        icon: 'qr_code_scanner',
        eyebrow: 'QR Menü Erişimi',
        title: 'Tarama',
        text: 'Misafir masadaki QR kodu taratarak dijital menüye saniyeler içinde ulaşır.',
        benefits: 'Temassız başlangıç\nMobil cihazlarla uyumlu',
      },
      {
        number: '02',
        icon: 'touch_app',
        eyebrow: 'Kişiselleştirilmiş Seçim',
        title: 'Sipariş',
        text: 'Misafir ürünleri inceler, seçeneklerini belirler ve siparişini oluşturur.',
        benefits: 'Zengin ürün görselleri\nKolay ve hızlı seçim',
      },
      {
        number: '03',
        icon: 'soup_kitchen',
        eyebrow: 'Mutfak Entegrasyonu',
        title: 'Hazırlık',
        text: 'Ödemesi tamamlanan sipariş anında mutfak ekranına iletilir.',
        benefits: 'Hata riskini azaltan akış\nAnlık sipariş bildirimi',
      },
      {
        number: '04',
        icon: 'restaurant',
        eyebrow: 'Operasyonel Verimlilik',
        title: 'Servis',
        text: 'Hazırlanan sipariş garson paneline düşer ve zamanında masaya ulaştırılır.',
        benefits: 'Daha hızlı servis\nDaha güçlü müşteri deneyimi',
      },
    ],
  },
  pricing: {
    eyebrow: 'Yatırım Planları',
    title: 'Sizin İçin En Doğru Seçim',
    description:
      'İşletmenizin ölçeğine uygun paketle başlayın, ihtiyaçlarınız arttığında sisteminizi kolayca büyütün.',
    popularLabel: 'En Çok Tercih Edilen',
    monthlyLabel: 'Aylık',
    yearlyLabel: 'Yıllık',
    startLabel: 'Hemen Başla',
    quoteLabel: 'İletişime Geç',
  },
  extraBlocks: [],
};

export const ABOUT_DEFAULTS = {
  sectionOrder: ABOUT_SECTIONS.map((section) => section.key),
  hidden: [],
  hero: {
    backgroundImage: '/images/hakkimizda-tablet.jpg',
    overlayOpacity: 100,
    eyebrow: 'Şükran App Hakkında',
    titleBefore: 'Restoran Deneyimini',
    titleAccent: 'Teknolojiyle',
    titleAfter: 'Yeniden Tasarlıyoruz',
    description:
      'Şükran App yalnızca dijital bir çözüm değil; restoranınızın günlük işleyişini sadeleştiren, ekibinizle müşterileriniz arasındaki bağı güçlendiren profesyonel bir ekosistemdir.',
    primaryLabel: 'Hizmetleri İncele',
    primaryLink: '/hizmetler',
    secondaryLabel: 'Sunum Talep Et',
    secondaryLink: '/iletisim',
    visualImage: '/images/hakkimizda-tablet.jpg',
    visualAlt: 'Modern restoran iç mekânı',
    labelSmall: 'Yeni Nesil Yaklaşım',
    labelStrong: 'Teknoloji ve misafirperverlik',
  },
  who: {
    eyebrow: 'Kurumsal Yapımız',
    title: 'Biz Kimiz?',
    lead: 'Şükran App, geleneksel hizmet anlayışını modern teknolojinin hızı ve hassasiyetiyle birleştiren yeni nesil bir restoran işletim sistemidir.',
    columnOne:
      'Bir QR menüden çok daha fazlasını sunuyoruz. Amacımız işletmelerin dijital dönüşümünü bir yük olmaktan çıkarıp verimliliği artıran sürdürülebilir bir sisteme dönüştürmektir.',
    columnTwo:
      'Entegre yapımızla garson, mutfak ve yönetim arasındaki iletişimi güçlendirirken müşterilere hızlı, güvenli ve modern bir sipariş deneyimi sunuyoruz.',
  },
  story: {
    eyebrow: 'Hikâyemiz',
    title: 'Fikirden Ekosisteme',
    text: 'Her şey restoranlardaki sipariş karmaşasını ve iletişim kopukluklarını gözlemlememizle başladı. Basit bir dijital menü fikriyle yola çıktık; ancak gerçek çözümün birbirinden kopuk araçlar değil, birleşik bir sistem olduğunu gördük. Bugün Şükran App; QR siparişten online ödemeye, mutfak ekranlarından gelişmiş yönetim panellerine kadar büyüyen bir restoran ekosistemine dönüştü.',
    metrics: [
      { value: '200+', label: 'Aktif İşletme' },
      { value: '1M+', label: 'Mutlu Misafir' },
      { value: '0.8 sn', label: 'Sipariş Hızı' },
      { value: '%40', label: 'Verimlilik Artışı' },
    ],
  },
  vision: {
    visionIcon: 'visibility',
    visionEyebrow: 'Gelecek Hedefimiz',
    visionTitle: 'Vizyonumuz',
    visionText:
      'Restoran teknolojisinde ölçeği ne olursa olsun her işletme için erişilebilir, güvenilir ve sürdürülebilir bir dünya standardı oluşturmak.',
    missionIcon: 'rocket_launch',
    missionEyebrow: 'Günlük Amacımız',
    missionTitle: 'Misyonumuz',
    missionText:
      'Operasyonel süreçleri teknolojiyle sadeleştirirken işletme sahiplerinin kontrolünü artırmak ve müşteri deneyimini daha güçlü hale getirmek.',
  },
  problems: {
    eyebrow: 'Operasyonel Problemler',
    title: 'Restoran Operasyonundaki Gerçek Sorunlara Çözüm Üretiyoruz',
    description:
      'Geleneksel yöntemlerin yarattığı darboğazları teknolojiyle aşarak işletmenin her noktasında verimliliği ve müşteri memnuniyetini artırıyoruz.',
    solutionLabel: 'Çözüm',
    items: [
      {
        icon: 'timer_off',
        title: 'Sipariş Gecikmeleri',
        text: 'Garsonun siparişi alıp mutfağa iletmesi arasındaki kritik dakikalar, müşteri memnuniyetini doğrudan etkiler.',
        solution: 'Siparişler anında mutfak ekranına düşer ve zaman kaybı en aza iner.',
        size: 'large',
        dark: true,
      },
      {
        icon: 'chat_error',
        title: 'Hatalı İletişim',
        text: 'Sözlü siparişlerdeki yanlış anlamalar ve unutulan notlar mutfakta karışıklığa neden olur.',
        solution: 'Dijital kayıt sistemiyle her talep net ve eksiksiz şekilde iletilir.',
        size: 'medium',
        dark: false,
      },
      {
        icon: 'edit_note',
        title: 'Menü Güncelleme Zorluğu',
        text: 'Fiyat değişiklikleri veya tükenen ürünler için basılı menüleri yenilemek maliyetli ve yavaştır.',
        solution: 'Yönetim panelinden bütün fiyat ve stok bilgileri saniyeler içerisinde güncellenir.',
        size: 'wide',
        dark: false,
      },
      {
        icon: 'payments',
        title: 'Ödeme Yavaşlığı',
        text: 'Hesap isteme ve ödeme bekleme süreci müşterinin restoran deneyimini olumsuz etkiler.',
        solution: 'Güvenli online ödeme altyapısıyla masada hızlı ödeme yapılır.',
        size: 'small',
        dark: true,
      },
      {
        icon: 'analytics',
        title: 'Veri Eksikliği',
        text: 'Hangi ürünün ne kadar kazandırdığını bilmeden işletme stratejisi oluşturmak zordur.',
        solution: 'Gerçek zamanlı raporlarla işletmenin performansı ve kârlılığı takip edilir.',
        size: 'medium',
        dark: false,
      },
      {
        icon: 'hub',
        title: 'Operasyonel Yük',
        text: 'Mutfak, garson ve yönetim arasındaki iletişim kopukluğu günlük operasyonun verimini düşürür.',
        solution: 'Mutfak, garson ve admin panelleri tek ve kesintisiz bir operasyon akışında birleşir.',
        size: 'full',
        dark: true,
      },
    ],
  },
  values: {
    eyebrow: 'İlkelerimiz',
    title: 'Kurumsal Değerlerimiz',
    items: [
      { number: '01', title: 'Sadelik', text: 'Karmaşık sistemler yerine herkesin kısa sürede anlayabileceği açık ve akıcı arayüzler tasarlıyoruz.' },
      { number: '02', title: 'Güven', text: 'Veri güvenliği ve ödeme süreçlerinde güncel güvenlik standartlarını benimsiyoruz.' },
      { number: '03', title: 'Sürekli Gelişim', text: 'Kullanıcı geri bildirimlerini temel alarak sistemimizi düzenli şekilde geliştiriyoruz.' },
      { number: '04', title: 'İşletme Odaklılık', text: 'Bizim için başarı, çözüm sunduğumuz işletmenin verimlilik ve performans artışıdır.' },
    ],
  },
  businesses: {
    eyebrow: 'Esnek ve Ölçeklenebilir',
    titleBefore: 'Her Ölçekteki',
    titleAccent: 'Gastronomi',
    titleAfter: 'İşletmesi İçin',
    items: [
      { icon: 'local_cafe', title: 'Café ve Bistro', text: 'Hızlı masa sirkülasyonunu kolaylaştıran pratik ve modern çözümler.' },
      { icon: 'dinner_dining', title: 'Fine Dining', text: 'Marka prestijini teknolojiyle destekleyen zarif müşteri deneyimi.' },
      { icon: 'hotel', title: 'Oteller', text: 'Oda servisini ve farklı restoran alanlarını tek merkezden yönetme imkânı.' },
      { icon: 'account_tree', title: 'Zincir Markalar', text: 'Şubeler arasında merkezi kontrol, standart operasyon ve ayrıntılı raporlama.' },
    ],
  },
  working: {
    eyebrow: 'Ürün Yaklaşımımız',
    title: 'Nasıl Çalışıyoruz?',
    description: 'İhtiyaçlarınızı analiz ediyor, işletmenize uygun teknolojik yol haritasını birlikte oluşturuyoruz.',
    steps: [
      { number: '1', title: 'Analiz', text: 'İşletmenizin mevcut işleyişini, ihtiyaçlarını ve gelişim alanlarını belirliyoruz.' },
      { number: '2', title: 'Tasarım', text: 'Marka kimliğinize ve operasyon yapınıza uygun dijital deneyimi oluşturuyoruz.' },
      { number: '3', title: 'Geliştirme', text: 'İhtiyaç duyduğunuz sistem yapısını güncel teknolojilerle hazırlıyoruz.' },
      { number: '4', title: 'Test ve Kurulum', text: 'Sistemi test ediyor, gerekli tanımlamaları yapıyor ve kullanıma hazırlıyoruz.' },
      { number: '5', title: 'İyileştirme', text: 'Performansı takip ederek ihtiyaçlara göre düzenli geliştirmeler gerçekleştiriyoruz.' },
    ],
  },
  manifesto: {
    textBefore: 'Teknolojiyi restoranların işleyişini karmaşıklaştırmak için değil,',
    textAccent: 'sadeleştirmek',
    textAfter: 'için kullanıyoruz.',
    signature: 'Şükran App Manifestosu',
  },
  finalCta: {
    eyebrow: 'Birlikte Büyüyelim',
    title: 'Geleceği Beraber İnşa Edelim',
    description: 'İşletmenizi bir sonraki seviyeye taşımak için Şükran App deneyimiyle tanışın.',
    primaryLabel: 'Hizmetleri İncele',
    primaryLink: '/hizmetler',
    secondaryLabel: 'Sunum Talep Et',
    secondaryLink: '/iletisim',
  },
  extraBlocks: [],
};

export const CONTACT_DEFAULTS = {
  sectionOrder: CONTACT_SECTIONS.map((section) => section.key),
  hidden: [],
  hero: {
    backgroundImage: '/images/iletisim-restoran.jpg',
    overlayOpacity: 100,
    eyebrow: 'Bizimle İletişime Geçin',
    title: 'Restoranınızın Dijital Dönüşümünü',
    titleAccent: 'Birlikte Planlayalım',
    description:
      'Şükran App hakkında bilgi almak, ücretsiz demo talep etmek veya işletmenize özel çözümleri görüşmek için ekibimizle iletişime geçin.',
    trust: [{ text: 'Hızlı geri dönüş' }, { text: 'İşletmeye özel danışmanlık' }, { text: 'Ücretsiz ürün sunumu' }],
    helpEyebrow: 'İhtiyacınızı Belirleyin',
    helpTitle: 'Hangi konuda yardıma ihtiyacınız var?',
    topics: [
      { icon: 'demography', title: 'Demo Talebi' },
      { icon: 'payments', title: 'Fiyatlandırma' },
      { icon: 'support_agent', title: 'Teknik Destek' },
      { icon: 'handshake', title: 'İş Birliği' },
    ],
  },
  cards: {
    items: [
      { icon: 'mail', title: 'E-posta', text: 'Genel bilgi ve iş birliği talepleri', value: 'info@sukranapp.com', link: 'mailto:info@sukranapp.com' },
      { icon: 'call', title: 'Telefon', text: 'Hafta içi 09.00–18.00', value: '+90 538 946 96 80', link: 'tel:+905389469680' },
      { icon: 'location_on', title: 'Konum', text: 'Türkiye genelinde dijital hizmet', value: 'Eyüp Nebi Mah. 3563. Sk. No: 33/1, Eyyübiye / Şanlıurfa', link: '' },
      { icon: 'headset_mic', title: 'Destek', text: 'Mevcut müşteriler için teknik destek', value: 'destek@sukranapp.com', link: 'mailto:destek@sukranapp.com' },
    ],
  },
  form: {
    eyebrow: 'Ücretsiz Görüşme',
    title: 'İşletmeniz İçin Özel Bir Görüşme Planlayalım',
    description: 'Formu doldurun, ihtiyaçlarınızı değerlendirdikten sonra ekibimiz sizinle iletişime geçsin.',
    submitLabel: 'Demo Talebi Gönder',
    successTitle: 'Talebiniz alındı',
    successText: 'Ekibimiz sizinle en kısa sürede iletişime geçecektir.',
    asideEyebrow: 'Neden Şükran App?',
    asideTitle: 'İşletmenizi Dinliyor, İhtiyacınıza Göre Çözüm Sunuyoruz',
    asideText: 'Hazır bir sistemi dayatmak yerine işletmenizin çalışma yapısına uygun bir başlangıç planlarız.',
    advantages: [
      { icon: 'verified', title: 'İşletmeye Özel Kurulum', text: 'Sistem restoranınızın ihtiyaçlarına göre yapılandırılır.' },
      { icon: 'bolt', title: 'Hızlı Başlangıç', text: 'Teknik karmaşa yaşamadan kısa sürede kullanıma başlayın.' },
      { icon: 'smartphone', title: 'Mobil Uyumlu Sistem', text: 'Operasyonunuzu telefon, tablet ve bilgisayardan yönetin.' },
      { icon: 'security', title: 'Güvenli Ödeme Altyapısı', text: 'Ödeme işlemlerini güvenli online ödeme altyapısıyla gerçekleştirin.' },
      { icon: 'support_agent', title: 'Kurulum Sonrası Destek', text: 'Kullanım sürecinde ihtiyaç duyduğunuz desteğe ulaşın.' },
    ],
    responseLabel: 'Ortalama geri dönüş süresi',
    responseValue: 'Aynı iş günü içerisinde',
  },
  process: {
    eyebrow: 'Süreç Nasıl İlerliyor?',
    title: 'Talebinizden Kuruluma Kadar',
    description: 'İşletmenize uygun çözümü belirleyerek sistemi kontrollü ve anlaşılır adımlarla kullanıma alırız.',
    steps: [
      { number: '01', icon: 'send', title: 'Formu Gönderin', text: 'İşletmeniz ve ihtiyaçlarınız hakkında temel bilgileri bize iletin.' },
      { number: '02', icon: 'analytics', title: 'İhtiyaç Analizi', text: 'Ekibimiz işletmenizin ihtiyaçlarını değerlendirerek sizinle iletişime geçsin.' },
      { number: '03', icon: 'present_to_all', title: 'Ücretsiz Sunum', text: 'Şükran App sistemini ve işletmenize uygun çözümleri canlı olarak inceleyin.' },
      { number: '04', icon: 'rocket_launch', title: 'Kurulum', text: 'Gerekli tanımlamaları tamamlayarak dijital dönüşümünüzü başlatın.' },
    ],
  },
  location: {
    eyebrow: 'Merkezimiz',
    title: 'Bizi Ziyaret Edin',
    description: 'Türkiye genelindeki restoran ve konaklama işletmelerine uzaktan kurulum ve dijital destek sunuyoruz.',
    addressTitle: 'Genel Merkez',
    address: 'Eyüp Nebi Mahallesi, 3563. Sokak No: 33/1, Eyyübiye / Şanlıurfa',
    hoursTitle: 'Çalışma Saatleri',
    hours: 'Pazartesi–Cuma: 09.00–18.00\nCumartesi: 10.00–14.00\nPazar: Kapalı',
    /** Google Haritalar'da aranacak yer (harita ve buton bu metinle açılır). */
    mapQuery: 'Şanlıurfa, Türkiye',
    mapButtonLabel: 'Google Haritalarda Görüntüle',
    markerTitle: 'Şükran App',
    markerSubtitle: 'Şanlıurfa, Türkiye',
  },
  faq: {
    eyebrow: 'Merak Edilenler',
    title: 'Sıkça Sorulan Sorular',
    items: [
      {
        question: 'Demo görüşmesi ücretli mi?',
        answer: 'Hayır. Demo görüşmelerimiz tamamen ücretsizdir. Ekibimiz ihtiyaçlarınızı değerlendirir ve işletmenize uygun özellikleri size tanıtır.',
      },
      {
        question: 'Formu gönderdikten sonra ne zaman dönüş yapılır?',
        answer: 'Talebiniz çalışma saatleri içerisinde ulaştığında aynı iş günü içerisinde sizinle iletişime geçmeyi hedefliyoruz.',
      },
      {
        question: 'Türkiye’nin her yerine kurulum yapılıyor mu?',
        answer: 'Evet. Bulut tabanlı sistemimiz sayesinde Türkiye genelindeki işletmelere uzaktan kurulum ve kullanım desteği sunabiliriz.',
      },
      {
        question: 'İşletmeme özel paket oluşturulabilir mi?',
        answer: 'İşletmenizin masa sayısı, şube yapısı ve ihtiyaç duyduğu modüller değerlendirilerek size özel çözüm seçenekleri sunulabilir.',
      },
      {
        question: 'Teknik destek nasıl sağlanıyor?',
        answer: 'Teknik destek talepleriniz destek kanallarımız üzerinden alınır ve ilgili ekip tarafından değerlendirilir.',
      },
    ],
  },
  finalCta: {
    eyebrow: 'Dijital Dönüşümü Başlatın',
    title: 'Restoranınız İçin Doğru Teknolojiyi Birlikte Seçelim',
    description: 'Ücretsiz ürün sunumu ve işletmenize özel değerlendirme için bugün bizimle iletişime geçin.',
    primaryLabel: 'Ücretsiz Demo Talep Et',
    primaryLink: '#iletisim-formu',
    secondaryLabel: 'Paketleri İncele',
    secondaryLink: '/hizmetler',
  },
  extraBlocks: [],
};
