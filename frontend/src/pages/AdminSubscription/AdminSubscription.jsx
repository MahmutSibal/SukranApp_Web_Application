import { useEffect, useState } from 'react';
import { useToast } from '../../context/ToastContext.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import {
  subscriptionsApi,
  SubscriptionStatus,
  SUBSCRIPTION_STATUS_LABEL,
} from '../../api/subscriptions.js';
import { formatKurus } from '../../api/enums.js';
import { billingPeriodLabel } from '../../api/billing.js';
import { ApiError } from '../../api/client.js';
import CardPaymentDialog from '../../components/CardPaymentDialog.jsx';
import {
  payTrApi,
  CardPaymentStatus,
  waitForCardPayment,
  readPaymentReturnParams,
  clearPaymentReturnParams,
  currentReturnPath,
  toPaymentUrl,
} from '../../api/paytr.js';

function statusClass(status) {
  if (status === SubscriptionStatus.Active) return 'bg-primary-container text-on-primary-container';
  if (status === SubscriptionStatus.Trialing) return 'bg-secondary-container text-on-secondary-container';
  if (status === SubscriptionStatus.PastDue) return 'bg-secondary-container text-on-secondary-container';
  return 'bg-error-container text-on-error-container';
}

export default function AdminSubscription() {
  const toast = useToast();
  const { user } = useAuth();
  const [subscription, setSubscription] = useState(null);
  const [plans, setPlans] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [billingMonths, setBillingMonths] = useState(1);
  const [busyPlan, setBusyPlan] = useState(null);
  const load = () =>
    Promise.all([
      subscriptionsApi.getByRestaurant(user.restaurantId).catch(() => null),
      subscriptionsApi.getPlans(),
    ]).then(([subscriptionData, plansData]) => {
      setSubscription(subscriptionData);
      setPlans(plansData);
    });

  // PayTR açıksa paket kartla ödenir; kapalıysa seçim ekibe talep olarak gider.
  const [payTr, setPayTr] = useState({ available: false });
  const [payingPlan, setPayingPlan] = useState(null);
  const [paymentReturn] = useState(() => readPaymentReturnParams());

  useEffect(() => {
    payTrApi.getStatus().then(setPayTr).catch(() => setPayTr({ available: false }));
  }, []);

  // PayTR'den dönüş: sonuç yalnızca PayTR'nin sunucuya bildirimiyle kesinleşir.
  useEffect(() => {
    if (!paymentReturn) return;
    clearPaymentReturnParams();
    waitForCardPayment(payTrApi.getPayment, paymentReturn.merchantOid)
      .then((payment) => {
        if (payment.status === CardPaymentStatus.Succeeded) {
          toast.success('Ödemeniz alındı, paketiniz aktifleştirildi.');
          load();
        } else if (payment.status === CardPaymentStatus.Failed) {
          toast.error(payment.failReason ? `Ödeme tamamlanamadı: ${payment.failReason}` : 'Ödeme tamamlanamadı. Kartınızdan çekim yapılmadı.');
        } else {
          toast.error('Ödemenin sonucu henüz gelmedi. Birkaç dakika sonra sayfayı yenileyin.');
        }
      })
      .catch((err) => toast.error(err instanceof ApiError ? err.message : 'Ödeme sonucu alınamadı.'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paymentReturn]);

  const handleCardPayment = async (buyer) => {
    const started = await payTrApi.startSubscriptionPayment({
      restaurantId: user.restaurantId,
      plan: payingPlan.plan,
      billingPeriodMonths: billingMonths,
      ...buyer,
      returnPath: currentReturnPath(),
    });
    // PayTR'nin kendi sayfasına geçilir: kart ve 3D Secure orada girilir.
    window.location.assign(toPaymentUrl(started.paymentPageUrl));
  };

  useEffect(() => {
    if (!user?.restaurantId) {
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    load()
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Abonelik bilgisi yüklenemedi.'))
      .finally(() => setIsLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.restaurantId]);

  const handleSelectPlan = async (plan) => {
    if (payTr.available) {
      setPayingPlan(plan);
      return;
    }

    const label = billingMonths === 12 ? 'yıllık' : 'aylık';
    if (!window.confirm(`${plan.displayName} paketine ${label} olarak geçmek istediğinize emin misiniz?`)) return;

    setBusyPlan(plan.plan);
    try {
      // Ödeme alınmadan paket açılmaz: işletme sahibinin seçimi ekibe talep olarak
      // iletilir, ödeme onaylanınca paket aktifleşir.
      const result = await subscriptionsApi.changePlan(user.restaurantId, {
        plan: plan.plan,
        billingPeriodMonths: billingMonths,
      });
      if (result?.message) {
        toast.success(result.message);
      }
      await load();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Paket değiştirilemedi.');
    } finally {
      setBusyPlan(null);
    }
  };

  const handleCancel = async () => {
    if (!window.confirm('Aboneliğinizi iptal etmek istediğinize emin misiniz? Ödemesi yapılmış dönem sonuna kadar hizmet devam eder.')) return;

    try {
      await subscriptionsApi.cancel(user.restaurantId);
      await load();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Abonelik iptal edilemedi.');
    }
  };

  if (isLoading) {
    return <p className="text-on-surface-variant font-body-md text-body-md">Yükleniyor...</p>;
  }

  return (
    <div className="max-w-[1400px] mx-auto flex flex-col gap-lg">
      <section>
        <h2 className="font-headline-lg text-headline-lg text-on-background mb-2">Aboneliğim</h2>
        <p className="font-body-lg text-body-lg text-on-surface-variant">
          Paketinizi görüntüleyebilir, yükseltebilir veya aboneliğinizi yönetebilirsiniz.
        </p>
      </section>

      {error && <p className="text-error font-body-md text-body-md">{error}</p>}

      {subscription && (
        <section className="bg-surface-container-lowest border border-outline-variant rounded-xl p-md ambient-shadow flex flex-col gap-md">
          <div className="flex flex-wrap items-start justify-between gap-md">
            <div>
              <div className="flex items-center gap-3 mb-1">
                <h3 className="font-headline-sm text-headline-sm text-on-background">{subscription.planName}</h3>
                <span className={`px-3 py-1 rounded-full text-[11px] font-bold ${statusClass(subscription.status)}`}>
                  {SUBSCRIPTION_STATUS_LABEL[subscription.status]}
                </span>
              </div>
              <p className="text-body-sm text-on-surface-variant">
                {subscription.status === SubscriptionStatus.Trialing
                  ? `Deneme süreniz ${subscription.daysRemaining} gün sonra bitiyor.`
                  : subscription.isCancelledButStillActive
                  ? `Aboneliğiniz iptal edildi. Hizmet ${new Date(subscription.currentPeriodEnd).toLocaleDateString('tr-TR')} tarihine kadar devam edecek; sonrasında yenileme yapılmayacak.`
                  : subscription.status === SubscriptionStatus.PastDue
                  ? `Ödemeniz alınamadı. Hizmetiniz ${subscription.graceEndsAt ? new Date(subscription.graceEndsAt).toLocaleDateString('tr-TR') : ''} tarihine kadar açık kalacak.`
                  : subscription.grantsAccess
                  ? `Dönem bitişi: ${new Date(subscription.currentPeriodEnd).toLocaleDateString('tr-TR')} (${subscription.daysRemaining} gün kaldı)`
                  : 'Hizmet erişiminiz kapalı. Devam etmek için bir paket seçin.'}
              </p>

              {subscription.lastPaymentError && subscription.status === SubscriptionStatus.PastDue && (
                <p className="text-body-sm text-error mt-1">
                  Son hata: {subscription.lastPaymentError}
                  {subscription.paymentFailureCount > 1 && ` (${subscription.paymentFailureCount}. deneme)`}
                </p>
              )}
            </div>

            {subscription.pricePerPeriod > 0 && (
              <div className="text-right">
                <p className="font-headline-sm text-headline-sm text-primary-container">
                  {formatKurus(subscription.pricePerPeriod)}
                </p>
                <p className="text-label-sm text-on-surface-variant">
                  / {billingPeriodLabel(subscription.billingPeriodMonths)}
                </p>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 md:grid-cols-3 gap-3 pt-3 border-t border-outline-variant">
            <Feature label="Masa Limiti" value={subscription.maxTables ? `${subscription.maxTables} masa` : 'Sınırsız'} />
            <Feature label="Mutfak/Garson Paneli" value={subscription.hasStaffPanels ? 'Var' : 'Yok'} />
            <Feature label="Detaylı Rapor" value={subscription.hasDetailedReports ? 'Var' : 'Yok'} />
            <Feature label="Etkinlik Panosu" value={subscription.hasEvents ? 'Var' : 'Yok'} />
            <Feature label="Kartla Ödeme ve Bölüşme" value={subscription.hasCardPayments === false ? 'Yok' : 'Var'} />
            <Feature label="Sakin Saat İndirimi" value={subscription.hasQuietHourDiscount === false ? 'Yok' : 'Var'} />
          </div>

          {/* Deneme sürümünde de iptal edilebilmeli: kullanıcı ücretlendirilmeden
              çıkabilmelidir. Yalnızca zaten iptal edilmiş aboneliklerde gizlenir. */}
          {subscription.status !== SubscriptionStatus.Cancelled && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleCancel}
                className="text-label-md text-error hover:underline"
              >
                Aboneliği iptal et
              </button>
            </div>
          )}
        </section>
      )}

      <section className="flex flex-col gap-md">
        <div className="flex flex-wrap items-center justify-between gap-md">
          <h3 className="font-headline-sm text-headline-sm text-on-background">Paketler</h3>

          <div className="flex bg-surface-container rounded-lg p-1">
            <button
              type="button"
              onClick={() => setBillingMonths(1)}
              className={`px-4 py-1.5 rounded-md font-label-sm text-label-sm transition-colors ${
                billingMonths === 1 ? 'bg-primary-container text-on-primary-container' : 'text-on-surface-variant'
              }`}
            >
              Aylık
            </button>
            <button
              type="button"
              onClick={() => setBillingMonths(12)}
              className={`px-4 py-1.5 rounded-md font-label-sm text-label-sm transition-colors ${
                billingMonths === 12 ? 'bg-primary-container text-on-primary-container' : 'text-on-surface-variant'
              }`}
            >
              Yıllık · {'%'}{plans[0]?.annualDiscountPercent ?? 10} indirim
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-md">
          {plans.map((plan) => {
            const isCurrent = subscription?.plan === plan.plan;
            // Tutarlar backend'de hesaplanır; burada çarpma/indirim yapılmaz.
            const price = billingMonths === 12 ? plan.annualTotal : plan.monthlyTotal;
            const isAnnual = billingMonths === 12;

            return (
              <div
                key={plan.plan}
                className={`bg-surface-container-lowest border rounded-xl p-md ambient-shadow flex flex-col gap-md ${
                  isCurrent ? 'border-primary-container' : 'border-outline-variant'
                }`}
              >
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <h4 className="font-headline-sm text-headline-sm text-on-background">{plan.displayName}</h4>
                    {isCurrent && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-primary-container text-on-primary-container">
                        MEVCUT
                      </span>
                    )}
                  </div>
                  {plan.isQuoteOnly ? (
                    <p className="font-headline-md text-headline-md text-primary-container">Özel Teklif</p>
                  ) : (
                    <>
                      <p className="font-headline-md text-headline-md text-primary-container">
                        {formatKurus(price)}
                        <span className="text-body-sm text-on-surface-variant"> / {isAnnual ? 'yıl' : 'ay'}</span>
                      </p>

                      {isAnnual && plan.annualSavings > 0 && (
                        <p className="text-[11px] text-on-surface-variant mt-1">
                          <s>{formatKurus(plan.annualListTotal)}</s> · {formatKurus(plan.annualSavings)} kazanç
                        </p>
                      )}

                      {!isAnnual && plan.discountPercent > 0 && (
                        <p className="text-[11px] text-on-surface-variant mt-1">
                          <s>{formatKurus(plan.monthlyListTotal)}</s> · %{plan.discountPercent} kampanya indirimi
                        </p>
                      )}
                    </>
                  )}

                  <p className="text-[11px] text-on-surface-variant mt-1">{plan.summary}</p>
                </div>

                <ul className="flex flex-col gap-2 text-body-sm">
                  <PlanFeature ok={plan.features.hasQrMenu}>QR menü</PlanFeature>
                  <PlanFeature ok={plan.features.hasOrdering}>
                    {plan.features.hasOrdering
                      ? plan.features.maxQrOrdersPerPeriod
                        ? `Sipariş sistemi (dönem başına ${plan.features.maxQrOrdersPerPeriod.toLocaleString('tr-TR')} sipariş)`
                        : 'Sipariş sistemi (sınırsız)'
                      : 'Sipariş sistemi yok'}
                  </PlanFeature>
                  <PlanFeature ok={plan.features.hasStaffPanels}>
                    {plan.features.maxKitchenPanels === null
                      ? 'Tüm mutfak ve garson panelleri'
                      : plan.features.maxKitchenPanels > 0
                        ? `${plan.features.maxKitchenPanels} mutfak + ${plan.features.maxWaiterPanels} garson paneli`
                        : 'Mutfak ve garson paneli yok'}
                  </PlanFeature>
                  <PlanFeature ok={plan.features.hasCardPayments !== false}>Masadan kartla ödeme ve hesap bölüşme</PlanFeature>
                  <PlanFeature ok={plan.features.hasQuietHourDiscount !== false}>Sakin saat indirimi</PlanFeature>
                  <PlanFeature ok={plan.features.hasDetailedReports}>Detaylı raporlama</PlanFeature>
                  <PlanFeature ok={plan.plan === 4}>SmartMap ve Şükran Live (yalnız Gold)</PlanFeature>
                  <PlanFeature ok={plan.features.hasEvents}>Etkinlik panosu</PlanFeature>
                  {plan.allowsTrial && (
                    <PlanFeature ok>{plan.trialDays} gün ücretsiz deneme</PlanFeature>
                  )}
                </ul>

                {plan.isQuoteOnly ? (
                  <a
                    href="/iletisim"
                    className="mt-auto w-full text-center border border-outline-variant font-label-md text-label-md py-3 rounded-lg hover:bg-surface-container-high transition-colors"
                  >
                    İletişime Geç
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleSelectPlan(plan)}
                    disabled={busyPlan === plan.plan}
                    className="mt-auto w-full bg-primary-container text-on-primary-container font-label-md text-label-md py-3 rounded-lg hover:opacity-90 transition-opacity disabled:opacity-60"
                  >
                    {busyPlan === plan.plan ? 'İşleniyor...' : isCurrent ? 'Süreyi Uzat' : 'Bu Pakete Geç'}
                  </button>
                )}
              </div>
            );
          })}
        </div>

        <p className="text-[11px] text-on-surface-variant">
          {payTr.available
            ? 'Paket ödemesi PayTR güvenli ödeme altyapısıyla kartla alınır; ödeme onaylanınca paketiniz hemen aktifleşir.'
            : 'Paket seçiminiz kaydedilir; ödeme bilgileri (havale/EFT) için ekibimiz sizinle iletişime geçer.'}
        </p>
      </section>

      {payingPlan && (
        <CardPaymentDialog
          title={`${payingPlan.displayName} paketi`}
          description={billingPeriodLabel(billingMonths)}
          defaultBuyer={{ fullName: user?.name, email: user?.email, phone: user?.phone, address: user?.address }}
          onSubmit={handleCardPayment}
          onCancel={() => setPayingPlan(null)}
        />
      )}
    </div>
  );
}

function Feature({ label, value }) {
  return (
    <div>
      <p className="text-label-sm text-on-surface-variant">{label}</p>
      <p className="font-label-md text-label-md text-on-background">{value}</p>
    </div>
  );
}

function PlanFeature({ ok, children }) {
  return (
    <li className={`flex items-center gap-2 ${ok ? 'text-on-background' : 'text-on-surface-variant line-through opacity-60'}`}>
      <span className="material-symbols-outlined text-[18px]">{ok ? 'check_circle' : 'cancel'}</span>
      {children}
    </li>
  );
}
