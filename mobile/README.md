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

Windows üzerinde GitHub Actions kullanmadan imzalı paket üretmek için proje kökünden `powershell -NoProfile -ExecutionPolicy Bypass -File scripts/publish-android.ps1 -VersionCode 1001` çalıştırın. Her yeni sürümde daha büyük bir numara seçin. Anahtar ve Windows kullanıcısına bağlı parola dosyası yerel .android/sukran-ekip-production klasöründedir. Çıktı outputs/mobile altındadır. Mevcut derlemeyi doğrulamak için -VerifyOnly ekleyin.

Yalnızca SuperAdmin yayın onayından sonra temiz ve güncel main üzerinde aynı komuta -PublishApproved ekleyin. Bu seçenek onayı operatörün teyit ettiğini varsayar ve APK dosyasını herkese açık GitHub Releases alanına gönderir. Android Actions iş akışı yalnızca elle başlatılabilir. Bu dağıtım doğrudan APK içindir.

İlk kurulum için imzalı sürümü kullanın. Yerel debug imzası üretim imzasından farklıdır. Debug kurulumunun üstüne üretim APK'sı yüklenemez. Android açıkken başlangıçta, ön plana dönüşte (en sık üç dakikada bir) ve 15 dakikada bir sürümleri kontrol eder. Uygulama kapalıyken arka plan hizmeti çalışmaz. Yeni APK indirilip SHA-256, paket adı, sürüm ve imza denetlenir. Kullanıcı Kur ile Android kurulumunu başlatır.

iOS derlemesi için macOS, Xcode ve Apple imzalama ayarları gerekir.
