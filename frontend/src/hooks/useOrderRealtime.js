import { useEffect, useRef, useState } from 'react';
import { connectOrderHub } from '../api/realtime.js';
import { useStaffRealtime } from '../context/StaffRealtimeContext.jsx';

/**
 * Sipariş ekranlarını canlı tutar.
 *
 * Gelen olayı listeye doğrudan EKLEMİYORUZ, yalnızca "yeniden yükle" sinyali
 * olarak kullanıyoruz. Sunucu hub üzerinden ham Order varlığını yayınlıyor;
 * ekranların beklediği ise API'nin döndürdüğü DTO biçimi. İkisini birleştirmek
 * sessiz biçim uyuşmazlıklarına yol açardı (eksik alan, farklı isim). Yeniden
 * çekmek bir istek daha maliyetli ama her zaman doğru.
 *
 * @param {object} secenekler
 * @param {boolean} secenekler.enabled Kullanıcı bir restorana bağlı değilse bağlanma.
 * @param {() => Promise<any>|void} secenekler.onChange Listeyi yeniden yükleyen işlev.
 * @param {() => string} [secenekler.getAccessToken] Token kaynağı; QR müşterisi için gerekir.
 * @param {() => Promise<any>|void} [secenekler.onRefundChange] İade talepleri listesini
 *   yeniden yükleyen işlev; aynı hub bağlantısı kullanılır, ikinci bağlantı açılmaz.
 * @param {(call: {tableNo:number, reason:number, note?:string, calledAt:string}) => void} [secenekler.onWaiterCalled]
 *   Masadan garson çağrıldığında (personel ekranları).
 * @returns {{ status: 'connected'|'reconnecting'|'disconnected' }}
 */
export function useOrderRealtime({ enabled, onChange, getAccessToken, onRefundChange, onWaiterCalled, onNotification }) {
  const [ownStatus, setStatus] = useState('disconnected');
  // Personel düzeni içindeysek (Admin/Mutfak) düzenin açtığı bağlantıyı paylaşırız;
  // QR müşterisi kendi token'ıyla ayrı bağlanır.
  const shared = useStaffRealtime();
  const useShared = Boolean(shared) && !getAccessToken;

  // Callback'i ref'te tutuyoruz: her render'da yeni bir işlev gelse bile
  // bağlantı yeniden kurulmasın. Bağımlılığa konsaydı hub sürekli kapanıp açılırdı.
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  const onRefundChangeRef = useRef(onRefundChange);
  useEffect(() => {
    onRefundChangeRef.current = onRefundChange;
  }, [onRefundChange]);

  const onWaiterCalledRef = useRef(onWaiterCalled);
  useEffect(() => {
    onWaiterCalledRef.current = onWaiterCalled;
  }, [onWaiterCalled]);

  const onNotificationRef = useRef(onNotification);
  useEffect(() => {
    onNotificationRef.current = onNotification;
  }, [onNotification]);

  const tokenRef = useRef(getAccessToken);
  useEffect(() => {
    tokenRef.current = getAccessToken;
  }, [getAccessToken]);

  useEffect(() => {
    if (!enabled) return undefined;

    // Aynı anda gelen birden fazla olay (ör. bir siparişin üç kaleminin durumu
    // arka arkaya değişirse) tek bir yeniden yüklemeye indirilir.
    let timer = null;
    const yenidenYukle = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        Promise.resolve(onChangeRef.current?.()).catch(() => {
          // Yeniden yükleme hatası ekranı bozmasın; bir sonraki olayda tekrar denenir.
        });
      }, 250);
    };

    const handlers = {
      onOrderCreated: yenidenYukle,
      onOrderUpdated: yenidenYukle,
      onRefundRequestChanged: () => {
        Promise.resolve(onRefundChangeRef.current?.()).catch(() => {});
      },
      // Masadan garson çağrısı: yalnızca personel bağlantılarına gelir.
      onWaiterCalled: (call) => onWaiterCalledRef.current?.(call),
      onNotification: (notice) => onNotificationRef.current?.(notice),
      // Bağlantının koptuğu sürede yayınlanan olaylar geri gelmez; yeniden
      // bağlanınca listeyi baştan çekmek tek doğru telafi.
      onReconnected: () => {
        yenidenYukle();
        Promise.resolve(onRefundChangeRef.current?.()).catch(() => {});
      },
      onStatusChange: setStatus,
    };

    if (useShared) {
      const unsubscribe = shared.subscribe(handlers);
      return () => {
        clearTimeout(timer);
        unsubscribe();
      };
    }

    const { stop } = connectOrderHub({
      ...(tokenRef.current ? { getAccessToken: () => tokenRef.current() } : {}),
      ...handlers,
    });

    return () => {
      clearTimeout(timer);
      stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, useShared, shared?.subscribe]);

  return { status: useShared ? shared.status : ownStatus };
}
