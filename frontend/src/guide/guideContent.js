import { ROLES } from '../api/auth.js';

/**
 * Kullanım kılavuzu içeriği. Her kayıt bir sayfadır:
 * - path: rota kalıbı (":param" desteklenir). İlk eşleşen kayıt kullanılır.
 * - roles: kılavuzu görebilen roller. Giriş yapmış kullanıcı listede ve aramada YALNIZCA kendi
 *   rolünün kayıtlarını görür; başka rollerin sayfaları ve yetkileri hiç görünmez.
 *   roles yoksa kayıt herkese açık bir sayfadır: yalnızca o sayfadayken ve giriş yapmamış
 *   ziyaretçilerin listesinde görünür.
 * - steps: adım adım kullanım; tips: ipuçları; faq: [soru, cevap].
 * - tour: etkileşimli tur adımları. selector bir CSS seçicisi ya da "text:Görünen yazı" olabilir.
 * - link: "Tüm konular" listesinden o sayfaya gitmek için.
 */

const OWNER = [ROLES.RestaurantOwner];
const STAFF = [ROLES.Kitchen, ROLES.Waiter];
const SUPER = [ROLES.SuperAdmin];
const DEV = [ROLES.Developer];
const SIGNED_IN = [ROLES.RestaurantOwner, ROLES.Kitchen, ROLES.Waiter, ROLES.SuperAdmin, ROLES.Developer, ROLES.Designer, ROLES.MobileDeveloper, ROLES.Customer];

const SIDEBAR_STEP = {
  selector: 'aside nav',
  title: 'Menü',
  body: 'Panelin bütün bölümleri burada. Telefonda sol üstteki ☰ düğmesiyle açılır.',
};

export const ROLE_GUIDES = {
  [ROLES.RestaurantOwner]: {
    title: 'İşletme Sahibi',
    summary: 'Restoranınızın menüsünü, masalarını, personelini, siparişlerini ve ödemelerini yönettiğiniz rol.',
    can: [
      'Kategori ve ürün ekleyip fiyat, stok ve görselleri düzenlemek',
      'Masa ekleyip her masanın QR kodunu indirmek, masa oturumlarını açıp kapatmak',
      'Mutfak ve garson personel hesapları açmak',
      'Canlı siparişleri, iadeleri, günlük raporları ve işlem geçmişini izlemek',
      'Kartla alınan ödemeleri görmek ve gerekirse karta iade yapmak',
      'İşletme profili, fatura bilgileri ve abonelik paketini yönetmek',
      'Hesabını iki adımlı doğrulamayla (Google Authenticator) korumak — Hesabım sayfasından',
    ],
    cannot: ['Başka bir restoranın verisini görmek', 'Platform ayarlarını değiştirmek'],
  },
  [ROLES.Kitchen]: {
    title: 'Mutfak Personeli',
    summary: 'Masalardan gelen siparişleri hazırlayıp servise hazır olarak işaretlediğiniz rol.',
    can: [
      'Aktif siparişleri canlı görmek ve hazırlama durumunu güncellemek',
      'Ürünleri stokta yok/var olarak işaretlemek',
      'Masaların durumunu ve sipariş geçmişini görmek',
      'İşletmeye destek talebi açmak',
    ],
    cannot: ['Fiyat, menü veya personel değiştirmek', 'Ödeme ve raporlara erişmek'],
  },
  [ROLES.Waiter]: {
    title: 'Garson',
    summary: 'Siparişleri ve masaları takip edip garson çağrılarına yanıt verdiğiniz rol.',
    can: [
      'Aktif siparişleri ve masaların durumunu görmek',
      'Hazır siparişleri teslim edildi olarak işaretlemek',
      'Nakit/masada ödeme ve garson çağrılarını takip etmek',
    ],
    cannot: ['Menü, fiyat veya personel değiştirmek', 'Raporlara ve kart ödemelerine erişmek'],
  },
  [ROLES.SuperAdmin]: {
    title: 'Platform Yöneticisi',
    summary: 'Bütün restoranları, kullanıcıları, abonelikleri, paketleri ve platform ayarlarını yönettiğiniz rol.',
    can: [
      'Restoranları görüntülemek, ayrıntılarını ve ödeme ayarlarını yönetmek',
      'Kullanıcı ve Developer hesabı açmak, rol değiştirmek, şifre ve 2FA sıfırlamak',
      'Kendi hesabında iki adımlı doğrulama zorunludur (ilk girişte kurulur)',
      'Abonelik ve paket fiyatlarını yönetmek, kampanya göndermek',
      'Restoran transferlerini, destek taleplerini ve şikayetleri takip etmek',
      'WhatsApp doğrulama hattını bağlamak ve denetim kayıtlarını incelemek',
    ],
  },
  [ROLES.Developer]: {
    title: 'Developer',
    summary: 'Teknik ekip rolü: sunucuların ve bağlı servislerin sağlığını izlersiniz. Giriş iki adımlı doğrulamayla yapılır.',
    can: ['Her backend sunucusunun CPU, bellek ve çalışma bilgilerini izlemek', 'Veritabanı, Redis, R2, görsel servisi, WhatsApp, e-posta ve ödeme servislerinin durumunu görmek'],
    cannot: ['Restoran, sipariş, ödeme veya kullanıcı verisine erişmek', 'Ayarları değiştirmek'],
  },
};

export const PAGE_GUIDES = [
  // ---------------- Herkese açık ----------------
  {
    id: 'home', path: '/', icon: 'home', link: '/',
    title: 'Ana sayfa',
    summary: 'Şükran App’in ne yaptığını, paketleri ve işletmenizi nasıl dijitalleştireceğinizi anlatan tanıtım sayfası.',
    steps: [
      'Hizmetler ve Hakkımızda sayfalarından özellikleri inceleyin.',
      '“Kayıt ol” ile işletmenizi oluşturun; 14 günlük deneme hemen başlar.',
      'Hesabınız varsa “Giriş yap” ile panelinize geçin.',
    ],
  },
  {
    id: 'login', path: '/giris-yap', icon: 'login', link: '/giris-yap',
    title: 'Giriş yapma',
    summary: 'E-posta ve şifrenizle giriş yaparsınız; rolünüze göre ilgili panele yönlendirilirsiniz.',
    steps: [
      'E-posta adresinizi ve şifrenizi girin.',
      'Robot doğrulaması kutusunun tamamlanmasını bekleyin (çoğunlukla kendiliğinden geçer).',
      '“Giriş Yap”a basın; rolünüze göre ilgili panele yönlendirilirsiniz.',
      'Hesabınızda iki adımlı doğrulama açıksa telefonunuzdaki Google Authenticator kodunu girin.',
      'Şifrenizi unuttuysanız “Şifremi unuttum” ile e-postanıza sıfırlama bağlantısı alın.',
    ],
    tips: ['Art arda hatalı denemelerde güvenlik için kısa bir bekleme süresi uygulanır.'],
    faq: [
      ['Telefonum yanımda değil, kodu nasıl girerim?', 'Kod ekranında “kurtarma kodu kullan”a basıp kurulumda kaydettiğiniz kurtarma kodlarından birini girin. Her kod bir kez kullanılır.'],
      ['Kurtarma kodlarımı da kaybettim.', 'Platform yöneticisinden iki adımlı doğrulamanızı sıfırlamasını isteyin.'],
    ],
    tour: [
      { selector: '#loginEmail', title: 'E-posta', body: 'Hesabınızın e-posta adresi.' },
      { selector: 'text:Şifremi unuttum', title: 'Şifremi unuttum', body: 'Şifrenizi hatırlamıyorsanız buradan sıfırlama bağlantısı isteyin.' },
      { selector: '.login-submit', title: 'Giriş', body: 'Bilgileri girip robot doğrulaması tamamlanınca bu düğme etkinleşir.' },
    ],
  },
  {
    id: 'register', path: '/kayit-ol', icon: 'person_add', link: '/kayit-ol',
    title: 'İşletme kaydı',
    summary: 'Tek adımda hesap, restoran ve 14 günlük ücretsiz deneme aboneliği oluşturulur.',
    steps: [
      'Ad soyad, e-posta, şifre ve işletme adını girin.',
      'Telefon ve adresinizi girin; adres haritada konum için kullanılır.',
      'Gerekirse telefonunuzu WhatsApp ya da e-posta koduyla doğrulayın.',
      'Robot doğrulaması tamamlanınca “Hesabımı oluştur”a basın; doğrudan yönetim paneline geçersiniz.',
    ],
    tips: ['Kampanya e-postaları isteğe bağlıdır; dilediğiniz zaman kapatabilirsiniz.'],
  },
  {
    id: 'customer-menu', path: '/menu/:restaurantId/:tableNo', icon: 'qr_code_2', buttonPosition: 'left',
    title: 'QR menü (müşteri)',
    summary: 'Masadaki QR kodu okuttuğunuzda açılan menü: ürünleri inceleyip sipariş verir, garson çağırır ve hesabı ödersiniz.',
    steps: [
      'Kategorilerden ürünleri inceleyin; ürüne dokunarak ayrıntıları görün.',
      'Ürünleri sepete ekleyin ve siparişinizi gönderin; sipariş mutfağa anında düşer.',
      'Bir şeye ihtiyacınız olursa “Garson Çağır”a basın.',
      'Hesabı görmek ve ödemek için “Hesabı Gör ve Öde”: kartla (PayTR güvenli ödeme) ya da garsona nakit.',
    ],
    tips: ['Kart bilgileriniz Şükran App’e gelmez; ödeme PayTR’nin güvenli sayfasında 3D Secure ile yapılır.', 'Siparişinizin durumunu bu sayfada canlı izleyebilirsiniz.'],
    tour: [
      { selector: 'text:Garson Çağır', title: 'Garson çağır', body: 'Masanıza garson çağırmak için.' },
      { selector: 'text:Hesabı Gör ve Öde', title: 'Hesap ve ödeme', body: 'Hesabınızı görüp kartla ödeyebilir ya da nakit için garson çağırabilirsiniz.' },
    ],
  },
  {
    id: 'account', path: '/hesabim', roles: SIGNED_IN, icon: 'account_circle', link: '/hesabim',
    title: 'Hesabım',
    summary: 'Ad, telefon, adres ve şifrenizi güncellediğiniz; kampanya iznini yönettiğiniz sayfa.',
    steps: [
      'Bilgilerinizi düzenleyip kaydedin.',
      'Şifrenizi değiştirmek için mevcut şifrenizi ve yenisini girin.',
      '“İki adımlı doğrulama” bölümünden Google Authenticator’ı açın: QR kodunu okutun, uygulamadaki kodu girin ve size verilen kurtarma kodlarını saklayın.',
      'Kurtarma kodlarınız azalırsa aynı bölümden yenilerini üretin.',
      'Hesabınızı silmek isterseniz bu sayfadaki “Hesabımı sil” adımını kullanın (KVKK).',
    ],
    tips: ['İki adımlı doğrulama açıkken şifreniz çalınsa bile telefonunuz olmadan hesabınıza girilemez.'],
  },

  // ---------------- İşletme sahibi ----------------
  {
    id: 'admin-dashboard', path: '/admin', roles: OWNER, icon: 'dashboard', link: '/admin',
    title: 'Yönetim paneli özeti',
    summary: 'İşletmenizin günlük satış, sipariş ve abonelik özetini tek bakışta gösterir.',
    steps: [
      'Üstteki kartlarda bugünün ciro, sipariş ve masa özetini görün.',
      '“Saatlik Satış Performansı” grafiğiyle yoğun saatleri izleyin.',
      '“Hızlı İşlemler” ile sık kullanılan sayfalara geçin.',
      'Abonelik durumunuzu buradan takip edin; süre bitmeden “Aboneliği Yönet”e gidin.',
    ],
    tour: [
      SIDEBAR_STEP,
      { selector: 'text:Hızlı İşlemler', title: 'Hızlı işlemler', body: 'En sık kullanılan işlemlere kısayollar.' },
      { selector: 'text:Saatlik Satış Performansı', title: 'Saatlik satış', body: 'Gün içindeki satışlarınız saat saat.' },
      { selector: 'text:Aboneliği Yönet', title: 'Abonelik', body: 'Paketinizi görüp yenilediğiniz yer.' },
    ],
  },
  {
    id: 'admin-categories', path: '/admin/categories', roles: OWNER, icon: 'category', link: '/admin/categories',
    title: 'Kategoriler',
    summary: 'Menünüzdeki bölümleri (ör. Başlangıçlar, Ana Yemekler, İçecekler) oluşturup düzenlersiniz.',
    steps: [
      '“Kategori Ekle”ye basın.',
      'Kategori adını ve isterseniz açıklamasını yazın.',
      'Bir kategori görseli yükleyin (PNG, JPG veya WEBP, en fazla 5 MB).',
      'Kaydedin; kategori QR menüde hemen görünür.',
      'Var olan kategoriyi “Düzenle” ile değiştirin.',
    ],
    tips: ['Önce kategorileri, sonra ürünleri ekleyin: ürün eklerken kategori seçilir.'],
    tour: [
      SIDEBAR_STEP,
      { selector: 'text:Kategori Ekle', title: 'Kategori ekle', body: 'Yeni bir menü bölümü oluşturur.' },
      { selector: 'text:Düzenle', title: 'Düzenle', body: 'Kategorinin adını, açıklamasını ve görselini değiştirir.' },
    ],
  },
  {
    id: 'admin-products-add', path: '/admin/products/add', roles: OWNER, icon: 'add_box',
    title: 'Ürün ekleme',
    summary: 'Menüye yeni ürün eklersiniz: ad, kategori, fiyat, görsel, içerik ve stok.',
    steps: [
      'Ürün adını yazıp kategorisini seçin.',
      'Fiyatı girin; isterseniz kalori ve hazırlama süresini ekleyin.',
      'Ürün görselini yükleyin (en fazla 5 MB; kare görseller en iyi görünür).',
      'İçindekileri ve varsa ekstra malzeme fiyatlarını girin.',
      'Stok takibi istiyorsanız stok adedini girin; stok bitince ürün otomatik tükenir.',
      'Kaydedin; ürün QR menüde hemen görünür.',
    ],
  },
  {
    id: 'admin-products-edit', path: '/admin/products/edit/:productId', roles: OWNER, icon: 'edit',
    title: 'Ürün düzenleme',
    summary: 'Var olan ürünün fiyatını, görselini, stok ve satış durumunu değiştirirsiniz.',
    steps: ['Değiştirmek istediğiniz alanları düzenleyin.', 'Geçici olarak satıştan kaldırmak için “satışta” durumunu kapatın.', 'Kaydedin; değişiklik birkaç saniye içinde menüye yansır.'],
  },
  {
    id: 'admin-products', path: '/admin/products', roles: OWNER, icon: 'inventory_2', link: '/admin/products',
    title: 'Ürünler',
    summary: 'Menünüzdeki bütün ürünleri listeler; arayıp düzenler, yeni ürün eklersiniz.',
    steps: ['Arama kutusuyla ürün bulun.', 'Bir ürünü düzenlemek için üzerindeki düzenle düğmesine basın.', 'Yeni ürün için “Yeni Ürün Ekle”.'],
    tour: [SIDEBAR_STEP, { selector: 'text:Yeni Ürün Ekle', title: 'Yeni ürün', body: 'Menüye yeni bir ürün ekler.' }],
  },
  {
    id: 'admin-active-orders', path: '/admin/orders/active', roles: OWNER, icon: 'notifications_active', link: '/admin/orders/active',
    title: 'Aktif siparişler',
    summary: 'Masalardan gelen ve henüz teslim edilmemiş siparişleri canlı izlersiniz; iade taleplerini yönetirsiniz.',
    steps: [
      'Yeni siparişler sayfayı yenilemeden anında listeye düşer.',
      'Sipariş durumunu mutfak günceller; teslim edilen siparişi “Teslim Edildi” olarak işaretleyin.',
      '“Müşteri İade Talepleri” bölümünde bekleyen iadeleri görün ve iadeyi yaptıktan sonra “İade Yapıldı” deyin.',
    ],
    tips: ['Canlı bildirim için sayfayı açık tutun; bağlantı koparsa kendiliğinden yeniden bağlanır.'],
    tour: [
      SIDEBAR_STEP,
      { selector: 'text:Siparişler', title: 'Siparişler', body: 'Hazırlanan ve teslim bekleyen siparişler.' },
      { selector: 'text:Müşteri İade Talepleri', title: 'İade talepleri', body: 'Masalardan gelen iade talepleri ve tercih edilen yöntem.' },
    ],
  },
  {
    id: 'admin-tables', path: '/admin/tables', roles: OWNER, icon: 'table_restaurant', link: '/admin/tables',
    title: 'Masalar ve QR kodlar',
    summary: 'Masaları ekler, her masanın QR kodunu indirir ve masa oturumlarını yönetirsiniz.',
    steps: [
      '“Masa Ekle” ile masa oluşturun.',
      'Masa kartındaki “QR Kodu İndir” ile kodu indirip basın ve masaya koyun; tümü için “Tüm QR Kodlarını İndir”.',
      'Müşteri QR okuttuğunda masa oturumu açılır; hesap kapanınca oturumu kapatın.',
      'Gün başında/sonunda “Tüm Masaların Oturumunu Aç/Kapat” ile toplu işlem yapın.',
      '“QR Menüyü Aç” ile müşterinin göreceği menüyü kendiniz deneyin.',
    ],
    tips: ['QR kodları sukranapp.com adresini içerir; eski adresli kodlarınız varsa yenileriyle değiştirin.'],
    tour: [
      SIDEBAR_STEP,
      { selector: 'text:Masa Ekle', title: 'Masa ekle', body: 'Yeni bir masa ve QR kodu oluşturur.' },
      { selector: 'text:Tüm QR Kodlarını İndir', title: 'Bütün QR kodlar', body: 'Bütün masaların QR kodlarını tek seferde indirir.' },
      { selector: 'text:QR Kodu İndir', title: 'Tek masa QR', body: 'Bu masanın QR kodunu indirir.' },
      { selector: 'text:Tüm Masaların Oturumunu Kapat', title: 'Toplu kapatma', body: 'Gün sonunda bütün masa oturumlarını kapatır.' },
    ],
  },
  {
    id: 'admin-staff', path: '/admin/staff', roles: OWNER, icon: 'badge', link: '/admin/staff',
    title: 'Personeller',
    summary: 'Mutfak ve garson personeline giriş hesabı açarsınız.',
    steps: ['“Yeni Personel Ekle”ye basın.', 'Ad, e-posta ve geçici bir şifre girip rolü (Mutfak / Garson) seçin.', 'Personel bu bilgilerle giriş yapar ve yalnızca kendi ekranlarını görür.', 'Ayrılan personelin hesabını silin; erişimi en geç 30 saniye içinde kapanır.'],
    tour: [SIDEBAR_STEP, { selector: 'text:Yeni Personel Ekle', title: 'Personel ekle', body: 'Mutfak ya da garson hesabı açar.' }],
  },
  {
    id: 'admin-order-history', path: '/admin/order-history', roles: OWNER, icon: 'history', link: '/admin/order-history',
    title: 'Sipariş geçmişi',
    summary: 'Tamamlanmış siparişleri tarih, masa ve duruma göre filtreleyerek incelersiniz.',
    steps: ['Tarih aralığı ve masa filtresi seçin.', 'Bir siparişin ayrıntısını açın.', 'Sayfalar arasında gezinerek eski siparişlere ulaşın.'],
  },
  {
    id: 'admin-daily-reports', path: '/admin/daily-reports', roles: OWNER, icon: 'assessment', link: '/admin/daily-reports',
    title: 'Günlük raporlar',
    summary: 'Seçtiğiniz günün ciro, sipariş ve saatlik satış dağılımını gösterir.',
    steps: ['Tarihi seçin.', 'Saatlik grafikte yoğun saatleri görün.', 'En çok satan ürünler ve ödeme türlerini inceleyin.'],
  },
  {
    id: 'admin-transactions', path: '/admin/transactions', roles: OWNER, icon: 'receipt_long', link: '/admin/transactions',
    title: 'İşlem geçmişi',
    summary: 'İşletmede yapılan bütün yönetim işlemlerinin tarih ve kişi bilgisiyle kaydı.',
    steps: ['Kim, ne zaman, hangi işlemi yaptı listede görünür.', 'Bir değişikliğin kaynağını araştırırken buraya bakın.'],
  },
  {
    id: 'admin-card-payments', path: '/admin/card-payments', roles: OWNER, icon: 'credit_card', link: '/admin/card-payments',
    title: 'Kart ödemeleri',
    summary: 'Masalardan kartla alınan ödemeleri ve restoran payının transfer durumunu görürsünüz; gerekirse karta iade yaparsınız.',
    steps: ['Son günlerin kart ödemelerini listeleyin.', 'Ödemenin durumunu ve transfer bilgisini kontrol edin.', 'İade gerekiyorsa ödemeyi seçip tutarı girerek karta iade başlatın.'],
    tips: ['Restoran payı ertesi sabah otomatik olarak banka hesabınıza transfer edilir.'],
  },
  {
    id: 'admin-business-profile', path: '/admin/business-profile', roles: OWNER, icon: 'store', link: '/admin/business-profile',
    title: 'İşletme profili',
    summary: 'İşletme adı, adresi, harita konumu, ödeme hesabı ve müşteri yorumlarını yönetirsiniz.',
    steps: ['İşletme adını ve adresini güncelleyin; harita önizlemesini kontrol edin.', 'Konum yanlışsa adrese mahalle, ilçe ve il ekleyin.', 'Kart ödemelerinin yatacağı hesap bilgilerini girin.', 'Müşteri yorumlarını ve ortalama puanı inceleyin.'],
  },
  {
    id: 'admin-billing', path: '/admin/billing', roles: OWNER, icon: 'receipt_long', link: '/admin/billing',
    title: 'Fatura bilgileri',
    summary: 'Abonelik faturalarınızın düzenleneceği kişi/şirket bilgilerini girersiniz.',
    steps: ['Bireysel veya kurumsal seçin.', 'Ad/unvan, vergi bilgileri ve fatura adresini girin.', 'Kaydedin; sonraki faturalar bu bilgilerle kesilir.'],
    tips: ['Kimlik numarası veritabanında şifreli saklanır.'],
  },
  {
    id: 'admin-events', path: '/admin/events', roles: OWNER, icon: 'dashboard_customize', link: '/admin/events',
    title: 'Etkinlik tahtası',
    summary: 'Canlı müzik, özel menü gibi etkinlikleri oluşturup müşterilere duyurursunuz.',
    steps: ['“Yeni Etkinlik Oluştur”a basın.', 'Ad, tarih, görsel, açıklama ve etiketleri girin; ücretsizse işaretleyin.', 'Kaydedin; etkinlik QR menüde görünür.'],
    tour: [SIDEBAR_STEP, { selector: 'text:Yeni Etkinlik Oluştur', title: 'Etkinlik oluştur', body: 'Yeni bir etkinlik duyurusu hazırlar.' }],
  },
  {
    id: 'admin-subscription', path: '/admin/subscription', roles: OWNER, icon: 'card_membership', link: '/admin/subscription',
    title: 'Aboneliğim',
    summary: 'Paketinizi, kalan sürenizi görür; paketi değiştirip kartla ödersiniz.',
    steps: ['Mevcut paketinizi ve bitiş tarihini kontrol edin.', 'Bir paket ve süre (aylık/yıllık) seçin.', '“Kartla Öde” ile güvenli ödeme sayfasına geçin; ödeme bitince bu sayfaya dönersiniz.'],
    tips: ['Süre dolmadan yenilerseniz kalan süreniz korunur.'],
  },
  {
    id: 'admin-support', path: '/admin/support', roles: OWNER, icon: 'support_agent', link: '/admin/support',
    title: 'Destek',
    summary: 'Şükran App ekibine destek talebi açar ve yanıtları takip edersiniz.',
    steps: ['Konuyu ve açıklamayı yazıp talebi gönderin.', 'Taleplerinizin durumunu ve yanıtları bu sayfada izleyin.'],
  },

  // ---------------- Mutfak / garson ----------------
  {
    id: 'kitchen-active', path: '/kitchen/orders/active', roles: STAFF, icon: 'notifications_active', link: '/kitchen/orders/active',
    title: 'Mutfak: aktif siparişler',
    summary: 'Mutfağa düşen siparişleri hazırlama sırasına göre izler ve durumunu güncellersiniz.',
    steps: [
      'Yeni sipariş geldiğinde listeye anında düşer.',
      'Siparişi açıp “Hazırlanacak Ürünler”i görün.',
      'Başlarken “Hazırlamaya Başla”ya, bitince “Servise Hazır”a basın.',
      'Garson servis edince sipariş teslim edildi olarak kapanır.',
    ],
    tips: ['Ekranı açık bırakın; bağlantı koparsa kendiliğinden yeniden bağlanır ve liste tazelenir.'],
    tour: [
      SIDEBAR_STEP,
      { selector: 'text:Aktif Siparişler', title: 'Aktif siparişler', body: 'Hazırlanması gereken siparişler.' },
      { selector: 'text:Hazırlamaya Başla', title: 'Hazırlamaya başla', body: 'Siparişi hazırlanıyor durumuna alır.' },
      { selector: 'text:Servise Hazır', title: 'Servise hazır', body: 'Garsona siparişin hazır olduğunu bildirir.' },
    ],
  },
  {
    id: 'kitchen-tables', path: '/kitchen/tables', roles: STAFF, icon: 'table_restaurant', link: '/kitchen/tables',
    title: 'Mutfak: masalar',
    summary: 'Masaların doluluk ve oturum durumunu izlersiniz.',
    steps: ['Dolu, boş ve rezerve masaları renklerinden ayırt edin.', '“QR Menüyü Aç” ile masanın menüsünü görün.'],
  },
  {
    id: 'kitchen-products', path: '/kitchen/products', roles: STAFF, icon: 'inventory_2', link: '/kitchen/products',
    title: 'Mutfak: ürünler',
    summary: 'Biten ürünleri “stokta yok” yaparak menüde satışını geçici olarak durdurursunuz.',
    steps: ['Biten ürünü bulun.', 'Satış durumunu kapatın; QR menüde “tükendi” görünür.', 'Ürün gelince yeniden açın.'],
  },
  {
    id: 'kitchen-history', path: '/kitchen/order-history', roles: STAFF, icon: 'history', link: '/kitchen/order-history',
    title: 'Mutfak: sipariş geçmişi',
    summary: 'Gün içinde tamamlanan siparişleri görürsünüz.',
    steps: ['Tarih ve masa filtreleriyle siparişleri bulun.'],
  },
  {
    id: 'kitchen-support', path: '/kitchen/support', roles: STAFF, icon: 'support_agent', link: '/kitchen/support',
    title: 'Destek',
    summary: 'Sorun yaşadığınızda destek talebi açarsınız.',
    steps: ['Konuyu ve açıklamayı yazıp gönderin.'],
  },

  // ---------------- Platform yöneticisi ----------------
  {
    id: 'super-restaurant-detail', path: '/super-admin/restaurants/:restaurantId', roles: SUPER, icon: 'storefront',
    title: 'Restoran ayrıntısı',
    summary: 'Bir restoranın bilgilerini, sahibini, personelini, aboneliğini ve ödeme ayarlarını yönetirsiniz.',
    steps: ['Restoran bilgilerini ve abonelik durumunu kontrol edin.', 'Komisyon oranı ve ödeme hesabı ayarlarını düzenleyin.', 'Restoranın kullanıcılarını görün.'],
  },
  {
    id: 'super-restaurants', path: '/super-admin/restaurants', roles: SUPER, icon: 'restaurant', link: '/super-admin/restaurants',
    title: 'Restoranlar',
    summary: 'Platformdaki bütün restoranları listeler, arar ve ayrıntılarına girersiniz.',
    steps: ['Arama ile restoran bulun.', 'Ayrıntılar için restorana tıklayın.'],
    tour: [SIDEBAR_STEP],
  },
  {
    id: 'super-users', path: '/super-admin/users', roles: SUPER, icon: 'group', link: '/super-admin/users',
    title: 'Kullanıcılar',
    summary: 'Bütün kullanıcıları yönetir; yeni hesap (Developer dahil) açar, rol değiştirir, şifre ve iki adımlı doğrulamayı sıfırlarsınız.',
    steps: [
      'Arama ve rol filtresiyle kullanıcı bulun.',
      'Yeni hesap için formu doldurup rolü seçin. Developer için en az 12 karakterli güçlü şifre gerekir.',
      'Rol değiştirmek için 👤, şifre sıfırlamak için 🔑 simgesini kullanın.',
      'Bir kullanıcı telefonunu ve kurtarma kodlarını kaybederse 📱 simgesiyle iki adımlı doğrulamasını sıfırlayın.',
    ],
    tips: ['Platform yöneticisi ve Developer hesaplarında iki adımlı doğrulama zorunludur; işletme sahipleri isteğe bağlı açar.'],
    tour: [SIDEBAR_STEP],
  },
  {
    id: 'super-support', path: '/super-admin/support', roles: SUPER, icon: 'support_agent', link: '/super-admin/support',
    title: 'Destek talepleri',
    summary: 'İşletmelerden gelen destek taleplerini yanıtlar ve kapatırsınız.',
    steps: ['Açık talepleri inceleyin.', 'Yanıt yazıp talebi çözüldü olarak işaretleyin.'],
  },
  {
    id: 'super-complaints', path: '/super-admin/complaints', roles: SUPER, icon: 'report', link: '/super-admin/complaints',
    title: 'İşletme şikayetleri',
    summary: 'Müşterilerin işletmeler hakkındaki şikayetlerini değerlendirirsiniz.',
    steps: ['Şikayeti açıp ayrıntıyı okuyun.', 'Gerekli işlemi yapıp durumunu güncelleyin.'],
  },
  {
    id: 'super-subscriptions', path: '/super-admin/subscriptions', roles: SUPER, icon: 'card_membership', link: '/super-admin/subscriptions',
    title: 'Abonelikler',
    summary: 'Bütün restoranların paket, süre ve ödeme durumunu izlersiniz.',
    steps: ['Süresi yaklaşan ve ödemesi başarısız abonelikleri filtreleyin.', 'Gerekirse aboneliği uzatın veya paketini değiştirin.'],
  },
  {
    id: 'super-plans', path: '/super-admin/plans', roles: SUPER, icon: 'sell', link: '/super-admin/plans',
    title: 'Paketler',
    summary: 'Paket fiyatlarını ve özelliklerini belirlersiniz; fiyatın tek kaynağı burasıdır.',
    steps: ['Paketin aylık/yıllık fiyatını güncelleyin.', 'Kaydedin; yeni fiyat sonraki ödemelerde geçerli olur.'],
  },
  {
    id: 'super-campaigns', path: '/super-admin/campaigns', roles: SUPER, icon: 'campaign', link: '/super-admin/campaigns',
    title: 'Kampanyalar',
    summary: 'İzin veren işletmelere kampanya e-postası gönderirsiniz.',
    steps: ['Konu ve içeriği yazın.', 'Önizleyip gönderin; yalnızca kampanya izni veren kullanıcılara gider.'],
    tips: ['Her e-postada abonelikten çıkma bağlantısı otomatik bulunur (İYS/KVKK).'],
  },
  {
    id: 'super-transfers', path: '/super-admin/transfers', roles: SUPER, icon: 'swap_horiz', link: '/super-admin/transfers',
    title: 'Transfer işlemleri',
    summary: 'Kart ödemelerinden restoranlara yapılan transferleri izler, hatalı olanları yeniden denersiniz.',
    steps: ['Bekleyen ve başarısız transferleri görün.', 'Hata nedenini inceleyip gerekiyorsa yeniden deneyin.'],
  },
  {
    id: 'super-whatsapp', path: '/super-admin/whatsapp', roles: SUPER, icon: 'chat', link: '/super-admin/whatsapp',
    title: 'WhatsApp hattı',
    summary: 'Telefon doğrulama kodlarını gönderen WhatsApp hattını bağlarsınız.',
    steps: ['“Oturumu Başlat”a basın.', 'Çıkan QR kodu WhatsApp > Bağlı cihazlar ile okutun.', 'Durum “Bağlı” olunca kodlar bu hattan gider.'],
  },
  {
    id: 'super-approvals', path: '/super-admin/approvals', roles: SUPER, icon: 'approval', link: '/super-admin/approvals',
    title: 'Onay Bekleyenler',
    summary: 'Developer’ların kod değişikliklerini ve yayın isteklerini onaylar ya da reddedersiniz. Onayınız olmadan hiçbir şey main’e girmez ve yayınlanmaz.',
    steps: [
      'Kendi GitHub jetonunuzla bağlanın (jeton yalnızca bu sekmede tutulur).',
      '“Bekleyen kod değişiklikleri”nde “Farkları göster” ile ne değiştiğini inceleyin.',
      'Uygunsa “Onayla ve birleştir”, değilse nedenini yazarak “Reddet”.',
      '“Bekleyen yayınlar”da yayını onaylayınca canlı site güncellenir; reddederseniz yayın iptal olur.',
    ],
    tips: ['Kurallar GitHub’da zorunludur: panel dışından (GitHub sitesinden) de onaysız birleştirme ve yayın yapılamaz.'],
  },
  {
    id: 'super-audit', path: '/super-admin/audit-logs', roles: SUPER, icon: 'history', link: '/super-admin/audit-logs',
    title: 'Denetim kayıtları',
    summary: 'Platformdaki önemli işlemlerin (rol değişikliği, iade, 2FA sıfırlama…) kaydını incelersiniz.',
    steps: ['Tarih, kişi ve işlem türüne göre filtreleyin.'],
  },
  {
    id: 'super-home', path: '/super-admin', roles: SUPER, icon: 'admin_panel_settings', link: '/super-admin',
    title: 'Yönetim paneli',
    summary: 'Platform yönetiminin giriş sayfası.',
    steps: ['Soldaki menüden bölüm seçin; bölümdeki sayfalar arasında üstteki sekmelerle geçin.'],
    tour: [SIDEBAR_STEP],
  },

  // ---------------- Developer ----------------
  {
    id: 'developer', path: '/developer', roles: DEV, icon: 'monitor_heart', link: '/developer',
    title: 'Developer paneli',
    summary: 'Geliştirici kokpiti: sistem durumu, canlı loglar, salt okunur SQL konsolu, kod düzenleme ve yayın isteği.',
    steps: [
      'Üstteki sekmelerden bölüm seçin: Sistem Durumu, Canlı Loglar, SQL Konsolu, Kod & GitHub, Yayın.',
      'Canlı Loglar: uyarı ve hatalar sayfa yenilenmeden akar; satıra tıklayınca ayrıntı açılır. Gizli değerler maskelidir.',
      'SQL Konsolu: yalnızca SELECT çalışır (Ctrl+Enter). Soldaki tabloya tıklayınca son 20 kayıt gelir. Her sorgu kayda geçer.',
      'Kod & GitHub: kendi GitHub jetonunuzla bağlanın, dosyayı açıp düzenleyin, “Onaya gönder” deyin. Değişiklik kendi dalınıza gider ve SuperAdmin onaylamadan main’e girmez.',
      'Yayın: “Yayın iste” ile main dalından yayın başlatılır; SuperAdmin onaylayana kadar bekler. İlerleme GitHub’dan okunur, sunucular yeniden başlarken de panel açık kalır.',
      'Üstteki bant genel durumu gösterir: yeşil her şey yolunda, sarı sorunlu, kırmızı çalışmayan servis var.',
      'Sunucu kartlarında CPU, bellek, açık kalma süresi ve son yayın zamanını görün; grafikler son ölçümleri tutar.',
      '“Servisler” tablosunda her servisin her sunucudan görünen durumunu ve yanıt süresini inceleyin.',
      'Yenileme süresini üstten seçin ya da “Yenile” ile hemen kontrol edin.',
    ],
    tips: [
      'Bir servis yalnızca bir sunucuda kırmızıysa sorun o sunucunun bağlantısındadır.',
      'Gizli değerler (parola, anahtar) hiçbir zaman gösterilmez.',
      'GitHub jetonunuz yalnızca bu sekmede tutulur ve doğrudan GitHub’a gider; sunucuya gönderilmez.',
      'Yayın bitince üstte “Yenile” uyarısı çıkar; paneli yeni sürüme geçirmek için yenileyin.',
    ],
    faq: [['GPU neden “Yok”?', 'Paylaşımlı barındırmada sunucularda GPU bulunmaz; uygulama GPU kullanmaz.']],
    tour: [
      { selector: 'main section', title: 'Genel durum', body: 'Bütün sunucu ve servislerin özeti.' },
      { selector: '[data-tour="server-card"]', title: 'Sunucu kartı', body: 'Bu sunucunun CPU, bellek ve çalışma bilgileri.' },
      { selector: 'text:Servisler', title: 'Servisler', body: 'Veritabanı, Redis, R2, görsel servisi, WhatsApp, e-posta, PayTR ve frontend durumu.' },
      { selector: 'text:Yenile', title: 'Yenile', body: 'Durumu hemen yeniden kontrol eder.' },
    ],
  },
];

function toRegex(pattern) {
  const escaped = pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\\:([A-Za-z]+)/g, '[^/]+').replace(/:([A-Za-z]+)/g, '[^/]+');
  return new RegExp(`^${escaped}/?$`);
}

const COMPILED = PAGE_GUIDES.map((guide) => ({ guide, regex: toRegex(guide.path) }));

/**
 * Listede ve aramada gösterilecek kayıtlar: giriş yapmış kullanıcıya yalnızca kendi rolününkiler,
 * ziyaretçiye yalnızca herkese açık sayfalar.
 */
export function guidesForRole(role) {
  return PAGE_GUIDES.filter((guide) => (role == null ? !guide.roles : guide.roles?.includes(role)));
}

/** Bu adres ve rol için kılavuz kaydı (yoksa null). */
export function findPageGuide(pathname, role) {
  const match = COMPILED.find(({ guide, regex }) => regex.test(pathname) && (!guide.roles || guide.roles.includes(role)));
  return match?.guide ?? null;
}
