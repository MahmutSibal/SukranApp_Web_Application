import { createContext, useContext } from 'react';
import { getLang, setLang as setSiteLang } from '../../i18n/lang.js';

/**
 * QR menünün dil desteği (Türkçe / İngilizce). Ürün ve kategori adları işletmenin girdiği
 * İngilizce alanlardan gelir (boşsa Türkçesi gösterilir); arayüz yazıları bu sözlükten gelir.
 * Siparişe ve mutfağa her zaman Türkçe ad gider.
 */

export const MENU_TEXT = {
  tr: {
    digitalMenu: 'Dijital Menü',
    table: (no) => `Masa ${no}`,
    waiter: 'Garson',
    tableMenu: 'Masa menüsü',
    search: 'Menüde lezzet ara...',
    discountTitle: (p) => `Bu masaya özel %${p} indirim`,
    discountText: 'Sakin saat indirimi tüm ürünlerde geçerli; fiyatlar indirimli gösteriliyor.',
    categories: 'Kategoriler',
    categoryCount: (n) => `${n} Kategori`,
    all: 'Tümü',
    other: 'Diğer',
    emptyMenu: 'Menüde henüz ürün yok.',
    noResults: 'Aramanızla eşleşen ürün bulunamadı.',
    allergyNote: 'Siparişleriniz mutfak ekranına anlık olarak iletilir. Alerjiniz varsa sipariş vermeden önce lütfen personele bildirin.',
    viewCart: 'Sepeti Gör',
    preparedFor: (no) => `Masa ${no} için hazırlandı`,
    total: 'Toplam Tutar',
    lastItems: (n) => `Son ${n} adet`,
    inStock: 'Stokta',
    soldOut: 'Tükendi',
    soldOutNow: 'Şu anda tükendi',
    add: 'Ekle',
    details: (name) => `${name} detayı`,
    minutes: (n) => `~${n} dk`,
    productDetail: 'Ürün Detayı',
    close: 'Kapat',
    ingredients: 'İçindekiler',
    extras: 'Ekstra Malzemeler',
    optional: 'İsteğe Bağlı',
    free: 'Ücretsiz',
    update: 'Güncelle',
    addToCart: 'Sepete Ekle',
    language: 'Dil',
  },
  en: {
    digitalMenu: 'Digital Menu',
    table: (no) => `Table ${no}`,
    waiter: 'Waiter',
    tableMenu: 'Table menu',
    search: 'Search the menu...',
    discountTitle: (p) => `${p}% off for this table`,
    discountText: 'Quiet-hour discount applies to all items; prices shown are discounted.',
    categories: 'Categories',
    categoryCount: (n) => `${n} ${n === 1 ? 'category' : 'categories'}`,
    all: 'All',
    other: 'Other',
    emptyMenu: 'No items on the menu yet.',
    noResults: 'No items match your search.',
    allergyNote: 'Your order goes straight to the kitchen screen. If you have an allergy, please tell the staff before ordering.',
    viewCart: 'View Cart',
    preparedFor: (no) => `Prepared for table ${no}`,
    total: 'Total',
    lastItems: (n) => `Only ${n} left`,
    inStock: 'In stock',
    soldOut: 'Sold out',
    soldOutNow: 'Sold out',
    add: 'Add',
    details: (name) => `${name} details`,
    minutes: (n) => `~${n} min`,
    productDetail: 'Item Details',
    close: 'Close',
    ingredients: 'Ingredients',
    extras: 'Extras',
    optional: 'Optional',
    free: 'Free',
    update: 'Update',
    addToCart: 'Add to Cart',
    language: 'Language',
  },
};

/** Dil seçimi sitenin geneliyle ortaktır (bkz. i18n/lang.js). */
export function initialMenuLang() {
  return getLang();
}

export function saveMenuLang(lang) {
  setSiteLang(lang);
}

export const MenuLangContext = createContext({ lang: 'tr', setLang: () => {} });

/** { lang, setLang, t, name(item), recipe(item), categoryName(category) } */
export function useMenuLang() {
  const { lang, setLang } = useContext(MenuLangContext);
  const en = lang === 'en';
  return {
    lang,
    setLang,
    t: MENU_TEXT[lang] ?? MENU_TEXT.tr,
    name: (item) => (en && item?.nameEn ? item.nameEn : item?.name ?? ''),
    recipe: (item) => (en && item?.recipeEn ? item.recipeEn : item?.recipe ?? ''),
    categoryName: (category) => (en && category?.nameEn ? category.nameEn : en ? guessCategoryEn(category?.name) : category?.name ?? ''),
    tx: makeTx(lang),
  };
}

/**
 * Türkçe metin -> İngilizce karşılığı. tx('Masa {n}', { n: 3 }) gibi yer tutucular desteklenir.
 * Sözlükte olmayan metin olduğu gibi (Türkçe) gösterilir.
 */
export const EN_BY_TR = {
  // Genel
  'Masa {n}': 'Table {n}',
  'Menüye dön': 'Back to menu',
  'Azalt': 'Decrease',
  'Artır': 'Increase',
  'Yükleniyor...': 'Loading...',
  'Gönderiliyor...': 'Sending...',
  'Misafir': 'Guest',
  'Toplam': 'Total',
  'Toplam: {v}': 'Total: {v}',
  'Masa oturumunuz doğrulanıyor...': 'Verifying your table session...',
  // Yan menü ve hukuki bağlantılar
  'Siparişlerim': 'My Orders',
  'Hesap ve Ödeme': 'Bill & Payment',
  'Yorum Yap': 'Write a Review',
  'Destek ve İade': 'Help & Refunds',
  'Deneyimi Puanla': 'Rate Your Experience',
  'KVKK Aydınlatma Metni': 'Privacy Notice (KVKK)',
  'Gizlilik Politikası': 'Privacy Policy',
  'Kullanım Koşulları': 'Terms of Use',
  'Mesafeli Satış Sözleşmesi': 'Distance Sales Agreement',
  'İptal ve İade Politikası': 'Cancellation & Refund Policy',
  'Çerez Politikası': 'Cookie Policy',
  // Bildirimler
  'İade talebinizin durumu güncellendi.': 'Your refund request status was updated.',
  '{name} sepete eklendi.': '{name} added to cart.',
  'Bu siparişteki ürünler şu anda satışta değil.': 'The items in this order are not available right now.',
  'Hesap için garsonunuz çağrıldı.': 'Your waiter has been called for the bill.',
  'Garsonunuz çağrıldı, birazdan masanızda.': 'Your waiter has been called and will be with you shortly.',
  'Garsonunuz zaten çağrıldı, lütfen biraz bekleyin.': 'Your waiter has already been called, please wait a moment.',
  'Garson çağrılamadı.': 'Could not call the waiter.',
  'Siparişiniz mutfağa iletildi.': 'Your order has been sent to the kitchen.',
  // Sepet
  'Sipariş Sepetiniz': 'Your Cart',
  'Masa {n} • {c} ürün': 'Table {n} • {c} items',
  'Sipariş gönderilemedi.': 'Could not send the order.',
  'Sepetiniz boş. Menüden ürün ekleyin.': 'Your cart is empty. Add items from the menu.',
  'Sepeti Temizle': 'Clear Cart',
  'Adet fiyatı: {v}': 'Unit price: {v}',
  'Düzenle': 'Edit',
  'Alerjiniz veya özel bir isteğiniz varsa sipariş vermeden önce lütfen personele bildirin.':
    'If you have an allergy or a special request, please tell the staff before ordering.',
  'Ara Toplam (Ürünler)': 'Subtotal (Items)',
  'Ekstra Seçenekler': 'Extras',
  'Sakin saat indirimi (%{p})': 'Quiet-hour discount ({p}%)',
  'Genel Toplam': 'Grand Total',
  'Adınız (isteğe bağlı)': 'Your name (optional)',
  'Ör. Ayşe': 'e.g. Alex',
  'Masadaki arkadaşlarınız hesabı bölüşürken siparişlerinizi bu adla görür. Kendi siparişlerinizi bu telefondan tek dokunuşla ödeyebilirsiniz.':
    'Friends at your table will see your orders under this name when splitting the bill. You can pay for your own orders from this phone in one tap.',
  'Hedef:': 'For:',
  'Siparişi Onayla ve Gönder': 'Confirm & Send Order',
  // Siparişler
  'Sipariş Alındı': 'Order Received',
  'Mutfakta Hazırlanıyor': 'Being Prepared',
  'Servise Hazır': 'Ready to Serve',
  'Masaya Teslim Edildi': 'Served',
  'Beklemede': 'Pending',
  'Mutfakta': 'In Kitchen',
  'Hazırlanıyor': 'Preparing',
  'Teslim Edildi': 'Served',
  'Bu masada aktif siparişiniz yok.': 'You have no active orders at this table.',
  'Sipariş #{id}': 'Order #{id}',
  ' • Tahmini süre ~{n} dk': ' • Estimated ~{n} min',
  'Tekrar Ver': 'Order Again',
  'Hesabı Gör ve Öde': 'View & Pay Bill',
  // Hesap
  'Ödendi': 'Paid',
  'Ödeniyor': 'Paying',
  'Ödemeniz kontrol ediliyor, lütfen bekleyin...': 'Checking your payment, please wait...',
  'Ödemeniz alındı, afiyet olsun!': 'Payment received. Enjoy your meal!',
  'Hesabı bölüşüyorsanız kalan tutarı masadaki arkadaşlarınız kendi telefonlarından ödeyebilir.':
    'If you are splitting the bill, your friends can pay the rest from their own phones.',
  'Ödenecek aktif bir siparişiniz yok.': 'You have no active orders to pay.',
  'Hazırlanıyor...': 'Preparing...',
  'Hesabı Göster ve Bölüş': 'Show & Split Bill',
  'Masadaki herkes aynı hesabı görür; dilerseniz her biriniz kendi payını kendi telefonundan öder.':
    'Everyone at the table sees the same bill; each of you can pay your share from your own phone.',
  'Nakit / Masada Ödeme İçin Garson Çağır': 'Call Waiter to Pay Cash / at Table',
  'Siz': 'You',
  'Hesap toplamı': 'Bill total',
  'Kalan': 'Remaining',
  'Hesabın tamamı ödendi. Teşekkür ederiz!': 'The bill is fully paid. Thank you!',
  'Nasıl ödemek istersiniz?': 'How would you like to pay?',
  'Tamamı': 'Full',
  'Benimkiler': 'Mine',
  'Ürün Seç': 'Pick Items',
  'Eşit Böl': 'Split Evenly',
  'Hesabın bir kısmı eşit bölüşülerek ödendi; kalan tutar artık tutar olarak ödenebilir.':
    'Part of the bill was paid as an even split; the rest can now only be paid as an amount.',
  'Bu telefondan verdiğiniz ve henüz ödenmemiş {n} ürün.': '{n} unpaid items ordered from this phone.',
  'Ödemek istediğiniz ürünleri listeden işaretleyin.': 'Tick the items you want to pay for.',
  'Kalan tutar kaç kişiye bölünsün?': 'Split the remaining amount between how many people?',
  'Kişi başı': 'Per person',
  'Ödeyeceğiniz': 'You pay',
  'Masadan biri şu anda {v} tutarında ödeme yapıyor.': 'Someone at the table is currently paying {v}.',
  'Bu işletmede kartla online ödeme şu anda kullanılamıyor. Ödeme için garsonunuzu çağırabilirsiniz; bölüşmeyi garsonunuza söylemeniz yeterli.':
    'Online card payment is not available here right now. Call your waiter to pay; just tell them how you want to split.',
  'Hesap İçin Garson Çağır': 'Call Waiter for the Bill',
  'İletişim bilgileriniz (ödeme için zorunludur)': 'Your contact details (required for payment)',
  'Ad Soyad': 'Full name',
  'E-posta': 'Email',
  'Adres': 'Address',
  'Mahalle, sokak, no, ilçe / il': 'Street, number, district / city',
  'Telefon': 'Phone',
  "Kart bilgilerinizi bir sonraki adımda PayTR'nin güvenli ödeme sayfasında gireceksiniz; Şükran App kart bilgilerinizi görmez ve saklamaz. Nakit ödemek isterseniz garsonunuzu çağırın.":
    "You will enter your card details on PayTR's secure payment page in the next step; Şükran App never sees or stores your card details. To pay cash, call your waiter.",
  'Güvenli ödeme sayfası açılıyor...': 'Opening secure payment page...',
  '{v} Kartla Öde': 'Pay {v} by Card',
  'Ödenecek bir tutar seçin (kartla en az 1,00 TL).': 'Choose an amount to pay (at least 1.00 TL by card).',
  'Ad soyadınızı girin.': 'Enter your full name.',
  'Geçerli bir e-posta adresi girin (Türkçe karakter olmadan).': 'Enter a valid email address.',
  'Adresinizi girin.': 'Enter your address.',
  'Telefon numaranızı eksiksiz girin.': 'Enter your full phone number.',
  'Ödeme başlatılamadı.': 'Could not start the payment.',
  'Hesap oluşturulamadı.': 'Could not create the bill.',
  'Ödeme tamamlanamadı. Kartınızdan çekim yapılmadı.': 'Payment failed. Your card was not charged.',
  'Ödeme tamamlanamadı: {r}': 'Payment failed: {r}',
  'Ödemenin sonucu henüz gelmedi. Birkaç dakika sonra sayfayı yenileyin; çekim yapıldıysa hesabınız kapanmış görünecektir.':
    'The payment result has not arrived yet. Refresh in a few minutes; if you were charged, your bill will show as paid.',
  'Ödeme sonucu alınamadı.': 'Could not get the payment result.',
  // Yorum
  'Kötü': 'Poor',
  'Vasat': 'Fair',
  'İyi': 'Good',
  'Çok iyi': 'Very good',
  'Mükemmel!': 'Excellent!',
  'Bir yıldız puanı seçin.': 'Choose a star rating.',
  'Görüşünüzü birkaç kelimeyle yazın.': 'Write a few words about your experience.',
  'Yorumunuz için teşekkürler!': 'Thanks for your review!',
  'Yorum gönderilemedi.': 'Could not send the review.',
  'Lezzet ve Servis Puanınız': 'Your Food & Service Rating',
  '{n} yıldız': '{n} stars',
  'Puan seçin': 'Choose a rating',
  'Detaylı Görüşünüz': 'Your Review',
  'Lezzet, sunum ve servis hakkındaki deneyiminiz...': 'Your experience with the food, presentation and service...',
  'Yorumu Gönder': 'Send Review',
  'Yorum yapabilmek için bu masadan sipariş vermiş olmanız gerekir.': 'You need to have ordered from this table to leave a review.',
  'Henüz yorum yok. İlk yorumu siz yapın!': 'No reviews yet. Be the first!',
  // Destek
  'Nakit': 'Cash',
  'Karta': 'To card',
  'Lütfen durumu kısaca açıklayın.': 'Please briefly describe the issue.',
  'İade yöntemini seçin: Nakit, Karta veya IBAN.': 'Choose a refund method: cash, to card or IBAN.',
  'IBAN ve hesap sahibinin adını girin.': "Enter the IBAN and the account holder's name.",
  'İade talebiniz işletmeye iletildi.': 'Your refund request has been sent to the restaurant.',
  'İade talebi gönderilemedi.': 'Could not send the refund request.',
  'Hemen yardım mı lazım?': 'Need help right away?',
  'Garsonunuz masanıza gelsin.': 'Have your waiter come to your table.',
  'Garson Çağır': 'Call Waiter',
  'İade Talebi': 'Refund Request',
  'Açıklama': 'Description',
  'Örn: Siparişimdeki ürün eksik geldi, iade rica ediyorum.': 'e.g. An item was missing from my order, I would like a refund.',
  'İade Yöntemi': 'Refund Method',
  'Kartla ödediyseniz iade aynı karta yapılır; kart bilginiz istenmez.': 'If you paid by card, the refund goes back to the same card; no card details needed.',
  'Hesap sahibinin adı soyadı': "Account holder's full name",
  'İade Talebi Oluştur': 'Submit Refund Request',
};

/** Belirtilen dile göre metin çevirici. */
export function makeTx(lang) {
  return (text, vars) => {
    let out = lang === 'en' ? EN_BY_TR[text] ?? text : text;
    if (vars) for (const [key, value] of Object.entries(vars)) out = out.split(`{${key}}`).join(String(value));
    return out;
  };
}

/**
 * İşletme kategoriye İngilizce ad girmediyse sık kullanılan kategori adları için tahmini karşılık.
 * Bilinmeyen ad olduğu gibi kalır.
 */
const CATEGORY_EN = {
  yemek: 'Food', yemekler: 'Food', 'ana yemek': 'Main Course', 'ana yemekler': 'Main Courses',
  başlangıç: 'Starters', başlangıçlar: 'Starters', ara: 'Starters', 'ara sıcak': 'Hot Starters', 'ara sıcaklar': 'Hot Starters',
  meze: 'Mezes', mezeler: 'Mezes', çorba: 'Soup', çorbalar: 'Soups', salata: 'Salad', salatalar: 'Salads',
  kahvaltı: 'Breakfast', kahvaltılar: 'Breakfast', tatlı: 'Dessert', tatlılar: 'Desserts',
  içecek: 'Drinks', içecekler: 'Drinks', 'sıcak içecek': 'Hot Drinks', 'sıcak içecekler': 'Hot Drinks',
  'soğuk içecek': 'Cold Drinks', 'soğuk içecekler': 'Cold Drinks', kahve: 'Coffee', kahveler: 'Coffees',
  çay: 'Tea', çaylar: 'Teas', 'meşrubat': 'Soft Drinks', meşrubatlar: 'Soft Drinks', alkol: 'Alcohol', alkoller: 'Alcoholic Drinks',
  kebap: 'Kebabs', kebaplar: 'Kebabs', ızgara: 'Grill', ızgaralar: 'Grills', pide: 'Pide', pideler: 'Pide',
  burger: 'Burgers', burgerler: 'Burgers', pizza: 'Pizza', pizzalar: 'Pizzas', makarna: 'Pasta', makarnalar: 'Pasta',
  dürüm: 'Wraps', dürümler: 'Wraps', tost: 'Toasties', tostlar: 'Toasties', sandviç: 'Sandwiches', sandviçler: 'Sandwiches',
  'deniz ürünleri': 'Seafood', balık: 'Fish', balıklar: 'Fish', tavuk: 'Chicken', 'et yemekleri': 'Meat Dishes',
  'çocuk menüsü': 'Kids Menu', menüler: 'Set Menus', menü: 'Set Menu', atıştırmalık: 'Snacks', atıştırmalıklar: 'Snacks',
  'yan ürünler': 'Sides', ekstralar: 'Extras', sos: 'Sauces', soslar: 'Sauces', diğer: 'Other',
};

function guessCategoryEn(name) {
  const key = (name ?? '').trim().toLocaleLowerCase('tr-TR');
  return CATEGORY_EN[key] ?? name ?? '';
}
