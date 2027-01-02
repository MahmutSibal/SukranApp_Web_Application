# Şükran Ekip

Android ve iOS için Flutter personel uygulaması. Müşteriler QR menüye web üzerinden erişir.

## Yerel çalışma

Flutter 3.47.8 ile mobile klasöründe çalıştırın.

```sh
flutter pub get
flutter analyze
flutter test
flutter devices
flutter run -d emulator-5554
```

Cihaz kimliğini flutter devices çıktısına göre seçin. Giriş ekranında Demo ile keşfet seçeneği, örnek işletme, garson ve mutfak akışlarını sunar. Demo siparişleri bellektedir. Gerçek giriş ve masa işlemleri mahmutapp.tryasp.net üzerindeki canlı API'ye gider. İlk iki aşamalı doğrulama kurulumu web panelinden yapılır.

## Mobil Stüdyo

SuperAdmin tarafından oluşturulan MobileDeveloper rolü webde /mobile-studio yoluna gider. İki aşamalı giriş gerekir. Chrome veya Edge üzerinde yerel mobile klasörünü açın. Düzenlenebilir dosyalar lib içindeki Dart dosyalarıdır. Renk seçiciler main.dart sabitlerini değiştirir. Sağdaki örnek görünüm renkleri gösterir. Gerçek uygulama için flutter run terminalinde kayıttan sonra R tuşuyla yeniden başlatın. Yerel kayıt commit veya yayın oluşturmaz.

## Android dağıtımı

Android imza anahtarını çevrimdışı yedekleyin. GitHub production ortamında ANDROID_KEYSTORE_B64, ANDROID_STORE_PASSWORD, ANDROID_KEY_ALIAS ve ANDROID_KEY_PASSWORD sırlarını tanımlayın. Yayın yetkisini SuperAdmin incelemesine bağlayın. İmzalama dosyalarını ve parolaları kaynak koduna eklemeyin.

.github/workflows/android.yml, main üzerinde mobil değişiklikler veya elle çalıştırma için test ve imzalı APK üretimini tanımlar. Üretim onayından sonra android-N etiketi ve sukran-N.apk dosyasıyla herkese açık bir GitHub Release oluşturur. N, 1000 + çalışma numarasıdır. Bu dağıtım doğrudan APK içindir. Play Store dağıtımı için ayrı mağaza sürümü ve güncelleme akışı gerekir.

İlk kurulum için imzalı sürümü kullanın. Yerel debug imzası üretim imzasından farklıdır. Debug kurulumunun üstüne üretim APK'sı yüklenemez. Android açıkken başlangıçta, ön plana dönüşte (en sık üç dakikada bir) ve 15 dakikada bir sürümleri kontrol eder. Uygulama kapalıyken arka plan hizmeti çalışmaz. Yeni APK indirilip SHA-256, paket adı, sürüm ve imza denetlenir. Kullanıcı Kur ile Android kurulumunu başlatır.

iOS derlemesi için macOS, Xcode ve Apple imzalama ayarları gerekir.
