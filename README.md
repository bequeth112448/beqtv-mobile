# BeqTV Mobile

Expo Go ile Android telefonda çalıştırılabilen BeqTV mobil başlangıç uygulaması.

## Çalıştırma

```powershell
cd .\mobile
node .\node_modules\expo\bin\cli start --tunnel ngrok
```

Ngrok tüneli farklı ağlardaki telefonların da bağlanmasını sağlar. Expo Go ile terminaldeki QR kodu okut.

Uygulama varsayılan kanal listesi veya yayın bağlantısı içermez. HTTPS M3U bağlantısı ekleyebilir veya telefondan `.m3u`/`.m3u8` dosyası seçebilirsin. İnternet adresi SecureStore'da saklanır; seçilen yerel liste uygulamanın özel depolama alanına kopyalanır ve sonraki açılışlarda otomatik yüklenir. Yerel dosya 10 MB ile sınırlıdır. Listeyi kaldırmak kayıtlı kaynağı da siler. Yalnızca izleme hakkına sahip olduğun yayınları ekle.

CloudStream repo ve `.cs3` eklenti çalıştırma desteği bu uygulamada bulunmuyor. Expo Go uygulaması CloudStream'in Android/Kotlin eklenti çalışma ortamını içermez; repo adresi eklemek eklentileri çalıştırmaya yetmez.
