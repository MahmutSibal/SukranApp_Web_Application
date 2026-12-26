import { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api/client.js';
import { ROLES } from '../../api/auth.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useStaffRealtime } from '../../context/StaffRealtimeContext.jsx';
import { useOrderRealtime } from '../../hooks/useOrderRealtime.js';
import { tablesApi } from '../../api/restaurants.js';
import { ordersApi } from '../../api/orders.js';
import { formatKurus, ORDER_ITEM_STATUS_LABEL } from '../../api/enums.js';
import { buildTableMenuUrl, downloadTableQrCard } from '../../lib/qr.js';
import TableQrCode from '../../components/TableQrCode.jsx';
import { arrange, reconcile, scanPlan } from './layout.js';
import './smart.css';

const labels = {
  Available: 'Boş',
  Occupied: 'Açık',
  Closed: 'Kapalı',
  Reserved: 'Rezerve',
  prep: 'Hazırlanıyor',
  ready: 'Hazır',
  way: 'Serviste',
  call: 'Garson',
  bill: 'Hesap',
};
function state(t, call) {
  if (call) return call.reason === 1 ? 'bill' : 'call';
  const items = t.orders.flatMap((o) => o.items);
  if (items.some((i) => i.status === 4 && !i.pickedUpAt)) return 'ready';
  if (items.some((i) => i.status === 4)) return 'way';
  return items.some((i) => i.status < 4) ? 'prep' : t.status;
}
function Settings({ doc, update, seat, patch, layout, notify }) {
  const [columns, setColumns] = useState(4);
  const [floor, setFloor] = useState('');
  const [file, setFile] = useState(null);
  const [points, setPoints] = useState([]);
  async function scan() {
    try {
      const found = await scanPlan(file);
      setPoints(found);
      notify(found.length + ' şekil bulundu. Yalnızca sayılar eşleşirse uygulayabilirsiniz.');
    } catch (e) {
      notify(e.message);
    }
  }
  return (
    <>
      {seat && (
        <>
          <h3>Masa {seat.tableNo} · Düzenle</h3>
          <label>
            Bölüm
            <select value={seat.floor} onChange={(e) => patch({ floor: e.target.value })}>
              {[...new Set(doc.tables.map((t) => t.floor))].map((f) => (
                <option key={f}>{f}</option>
              ))}
            </select>
          </label>
          <div className="sm-row">
            <input
              placeholder="Bahçe, teras, üst kat…"
              maxLength={35}
              value={floor}
              onChange={(e) => setFloor(e.target.value)}
            />
            <button
              disabled={!floor.trim()}
              onClick={() => {
                patch({ floor: floor.trim() });
                setFloor('');
              }}
            >
              Taşı
            </button>
          </div>
          <label>
            Servis bölgesi / garson
            <input maxLength={48} value={seat.zone} onChange={(e) => patch({ zone: e.target.value })} />
          </label>
          <label>
            Biçim
            <select value={seat.shape} onChange={(e) => patch({ shape: e.target.value })}>
              <option value="square">Kare</option>
              <option value="round">Yuvarlak</option>
              <option value="long">Dikdörtgen</option>
            </select>
          </label>
          <label>
            Kapasite · {seat.seats} kişi
            <input
              type="range"
              min="1"
              max="24"
              value={seat.seats}
              onChange={(e) => patch({ seats: +e.target.value })}
            />
          </label>
          <label>
            Açı · {seat.angle}°
            <input
              type="range"
              min="0"
              max="360"
              step="15"
              value={seat.angle}
              onChange={(e) => patch({ angle: +e.target.value })}
            />
          </label>
          <details>
            <summary>Otomatik yerleştir</summary>
            <label>
              Sütun · {columns}
              <input type="range" min="1" max="12" value={columns} onChange={(e) => setColumns(+e.target.value)} />
            </label>
            <button
              onClick={() =>
                layout(
                  arrange(
                    doc.tables.filter((t) => t.floor === seat.floor),
                    columns,
                  ),
                )
              }
            >
              Bölümü sırala
            </button>
            <p>
              Açık zeminli, üstten çekilmiş bir kroki seçin. Şekiller cihazda aranır. Fotoğraf sunucuya
              gönderilmez.
            </p>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => {
                setFile(e.target.files[0]);
                setPoints([]);
              }}
            />
            <button disabled={!file} onClick={scan}>
              Krokiyi tara
            </button>
            {points.length > 0 && (
              <button
                disabled={points.length !== doc.tables.filter((t) => t.floor === seat.floor).length}
                onClick={() =>
                  layout(doc.tables.filter((t) => t.floor === seat.floor).map((t, i) => ({ ...t, ...points[i] })))
                }
              >
                Taslağı uygula ({points.length})
              </button>
            )}
          </details>
        </>
      )}
      <h3>Şükran Live</h3>
      <label>
        Restoran hikâyesi
        <textarea
          maxLength={2400}
          rows={5}
          value={doc.story}
          onChange={(e) => update({ story: e.target.value })}
        />
      </label>
      <label>
        Günün duyurusu
        <textarea maxLength={240} value={doc.offer} onChange={(e) => update({ offer: e.target.value })} />
      </label>
      <label>
        Başlangıç tahmini (dk)
        <input
          type="number"
          min="1"
          max="180"
          value={doc.minutes}
          onChange={(e) => update({ minutes: +e.target.value })}
        />
      </label>
      <p>En az beş hazırlık süresi kaydedilince tahmin geçmiş verilere dayanır.</p>
    </>
  );
}

export default function SmartMap() {
  const { user } = useAuth();
  const { calls, dismissCall } = useStaffRealtime();
  const [data, setData] = useState(null),
    [draft, setDraft] = useState(null),
    [selected, select] = useState(null);
  const [tilt, setTilt] = useState(false),
    [message, notify] = useState(''),
    [busy, setBusy] = useState(false);
  const [days, setDays] = useState(0),
    [stats, setStats] = useState([]),
    [zone, setZone] = useState('');
  const drag = useRef(null),
    seq = useRef(0);
  const load = useCallback(async () => {
    const id = ++seq.current;
    try {
      const result = await api.get('/smart/map');
      if (id === seq.current) setData({ ...result, refreshedAt: Date.now() });
    } catch (e) {
      if (id !== seq.current) return;
      if (e.status === 403) {
        setData(null);
        setDraft(null);
        notify('SmartMap yalnızca Gold paketinde kullanılabilir.');
      } else notify('Harita yenilenemedi. Bağlantıyı kontrol edin.');
    }
  }, []);
  useEffect(() => {
    const refresh = () => {
      if (!document.hidden) load();
    };
    const start = setTimeout(load, 0),
      timer = setInterval(refresh, 60000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      clearTimeout(start);
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [load]);
  const { status } = useOrderRealtime({ enabled: !!data, onChange: load, onNotification: load });
  const base = useMemo(() => data && reconcile(data.layout, data.tables), [data]);
  const doc = draft || base,
    seats = doc?.tables || [];
  const seat = seats.find((t) => t.tableNo === selected) || seats[0];
  const chosen = data?.tables.find((t) => t.tableNo === seat?.tableNo);
  const visible = seats.filter((t) => t.floor === seat?.floor && (!zone || t.zone === zone));
  const run = async (fn) => {
    setBusy(true);
    notify('');
    try {
      await fn();
      await load();
    } catch (e) {
      notify(
        e.status === 409 ? 'Veri değişti. Taslağı kapatıp yeniden deneyin.' : e.message || 'İşlem tamamlanamadı.',
      );
    } finally {
      setBusy(false);
    }
  };
  const analytics = async (d) => {
    setBusy(true);
    notify('');
    try {
      setStats(d ? await api.get('/smart/analysis?days=' + d) : []);
      setDays(d);
    } catch {
      notify('Analiz alınamadı.');
    } finally {
      setBusy(false);
    }
  };
  if (!data)
    return (
      <div className="sm-root">
        <p>{message || 'Salon hazırlanıyor…'}</p>
        <button onClick={load}>Yenile</button>
      </div>
    );
  const { owner, name, tables } = data;
  const update = (changes) => setDraft((prev) => ({ ...prev, ...changes }));
  const patch = (changes, no = seat?.tableNo) =>
    setDraft(
      (prev) => prev && { ...prev, tables: prev.tables.map((t) => (t.tableNo === no ? { ...t, ...changes } : t)) },
    );
  const floorLayout = (list) =>
    update({ tables: seats.map((t) => list.find((v) => v.tableNo === t.tableNo) || t) });
  const peak = Math.max(1, ...stats.map((t) => t.count));
  const canServe = owner || user.role === ROLES.Waiter;
  const selectedCall = calls.find((c) => c.tableNo === seat?.tableNo);
  const ordersPath = owner ? '/admin/orders/active' : '/kitchen/orders/active';
  const open = chosen?.status === 'Occupied';
  return (
    <section className="sm-root">
      <div className="sm-row sm-between">
        <div>
          <small>GOLD / {name}</small>
          <h1>SmartMap</h1>
          <p>
            {tables.filter((t) => t.status === 'Occupied').length} / {tables.length} masa açık ·{' '}
            {status === 'connected' ? 'Canlı' : 'Bağlantı yenileniyor'}
          </p>
        </div>
        <div className="sm-row">
          {draft ? (
            <>
              <button
                onClick={() => {
                  setDraft(null);
                  notify('');
                }}
              >
                Vazgeç
              </button>
              <button
                className="sm-primary"
                disabled={busy || doc.minutes < 1 || doc.minutes > 180}
                onClick={() =>
                  run(async () => {
                    await api.put('/smart/map', draft);
                    setDraft(null);
                    notify('Yerleşim ve Live ayarları kaydedildi.');
                  })
                }
              >
                Kaydet
              </button>
            </>
          ) : (
            <>
              <button onClick={load}>Yenile</button>
              <button onClick={() => setTilt(!tilt)}>{tilt ? '2D' : '3D'}</button>
              {owner && (
                <>
                  <select
                    aria-label="Analiz dönemi"
                    value={days}
                    disabled={busy}
                    onChange={(e) => analytics(+e.target.value)}
                  >
                    <option value={0}>Canlı salon</option>
                    {[1, 7, 30].map((d) => (
                      <option key={d} value={d}>
                        Son {d} gün
                      </option>
                    ))}
                  </select>
                  <button
                    className="sm-primary"
                    onClick={() => {
                      setDays(0);
                      setZone('');
                      setTilt(false);
                      setDraft(base);
                      notify('Masaları sürükleyin. Kaydedene kadar değişiklikler sadece sizde görünür.');
                    }}
                  >
                    Düzenle
                  </button>
                </>
              )}
            </>
          )}
        </div>
      </div>
      {message && (
        <p role="status" className="sm-note">
          {message}
        </p>
      )}
      <div className="sm-row">
        {[...new Set(seats.map((t) => t.floor))].map((f) => (
          <button
            key={f}
            aria-pressed={seat.floor === f}
            onClick={() => {
              setZone('');
              select(seats.find((t) => t.floor === f).tableNo);
            }}
          >
            {f}
          </button>
        ))}
        {!draft && (
          <select
            aria-label="Servis bölgesi"
            value={zone}
            onChange={(e) => {
              setZone(e.target.value);
              select(
                seats.find((t) => t.floor === seat?.floor && (!e.target.value || t.zone === e.target.value))
                  ?.tableNo,
              );
            }}
          >
            <option value="">Tüm bölgeler</option>
            {[...new Set(seats.filter((t) => t.floor === seat?.floor && t.zone).map((t) => t.zone))].map((z) => (
              <option key={z}>{z}</option>
            ))}
          </select>
        )}
      </div>
      <div className="sm-main">
        <div>
          <div className="sm-viewport">
            <div
              className={'sm-board' + (tilt ? ' sm-tilt' : '')}
              style={{
                minWidth: Math.max(390, Math.ceil(Math.sqrt(visible.length * 1.5)) * 120),
                minHeight: Math.max(390, Math.ceil(Math.sqrt(visible.length / 1.5)) * 114),
              }}
            >
              <span className="sm-kitchen">MUTFAK</span>
              {!visible.length && <p className="sm-empty">Masalar ekranından ilk masanızı ekleyin.</p>}
              {visible.map((t) => {
                const live = tables.find((l) => l.tableNo === t.tableNo);
                if (!live) return null;
                const key = state(
                  live,
                  calls.find((c) => c.tableNo === t.tableNo),
                );
                const stat = stats.find((s) => s.tableNo === t.tableNo);
                return (
                  <button
                    key={t.tableNo}
                    aria-label={'Masa ' + t.tableNo + ' ' + labels[key]}
                    aria-pressed={seat.tableNo === t.tableNo}
                    className={['sm-table', key, t.shape, draft ? 'editing' : ''].join(' ')}
                    style={{
                      left: 'calc(60px + (100% - 120px) * ' + t.x / 100 + ')',
                      top: 'calc(52px + (100% - 104px) * ' + t.y / 100 + ')',
                      '--turn': t.angle + 'deg',
                      ...(days
                        ? { '--shade': 'hsl(159 50% ' + (92 - (54 * (stat?.count || 0)) / peak) + '%)' }
                        : {}),
                    }}
                    onPointerDown={(e) => {
                      if (!draft) return;
                      select(t.tableNo);
                      e.currentTarget.setPointerCapture(e.pointerId);
                      drag.current = t.tableNo;
                    }}
                    onLostPointerCapture={() => {
                      drag.current = null;
                    }}
                    onPointerMove={(e) => {
                      if (!draft || drag.current !== t.tableNo || !e.currentTarget.hasPointerCapture(e.pointerId))
                        return;
                      const rect = e.currentTarget.parentElement.getBoundingClientRect();
                      const clamp = (v) => Math.max(0, Math.min(100, Math.round(v * 1000) / 10));
                      patch(
                        {
                          x: clamp((e.clientX - rect.left - 60) / (rect.width - 120)),
                          y: clamp((e.clientY - rect.top - 52) / (rect.height - 104)),
                        },
                        t.tableNo,
                      );
                    }}
                    onClick={() => select(t.tableNo)}
                  >
                    <strong>{t.tableNo}</strong>
                    <span>
                      {days ? (stat?.count || 0) + ' sipariş' : draft ? t.seats + ' kişilik' : labels[key]}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
          <div className="sm-row sm-legend">
            {days
              ? 'Koyu renk daha çok sipariş gösterir. Tutarlar sipariş değeridir, tahsilat değildir.'
              : Object.entries(labels).map(([key, label]) => (
                  <span key={key} className={key}>
                    {label}
                  </span>
                ))}
          </div>
        </div>
        <aside>
          {draft ? (
            <Settings {...{ doc, seat, update, patch, notify }} layout={floorLayout} />
          ) : (
            chosen && (
              <>
                <h3>Masa {seat.tableNo}</h3>
                <p>
                  {seat.floor} · {seat.seats} kişilik {seat.zone && ' · ' + seat.zone}
                </p>
                {days ? (
                  <p>
                    Son {days} gün · {stats.find((t) => t.tableNo === seat.tableNo)?.count || 0} sipariş ·{' '}
                    {formatKurus(stats.find((t) => t.tableNo === seat.tableNo)?.amount || 0)}
                  </p>
                ) : (
                  <>
                    {open && chosen.sessionOpenedAt && (
                      <p>
                        {Math.max(0, Math.floor((data.refreshedAt - Date.parse(chosen.sessionOpenedAt)) / 60000))}{' '}
                        dk açık · {formatKurus(chosen.orders.reduce((s, o) => s + o.remainingAmount, 0))} kalan
                      </p>
                    )}
                    {!!chosen.sessionDiscountPercent && open && (
                      <p>%{chosen.sessionDiscountPercent} sakin saat indirimi</p>
                    )}
                    {selectedCall && (
                      <button className="sm-primary" onClick={() => dismissCall(seat.tableNo)}>
                        {selectedCall.reason === 1 ? 'Hesap' : 'Garson'} çağrısını kapat
                      </button>
                    )}
                    {chosen.orders.map((o) =>
                      o.items.map((i) => (
                        <div className="sm-item" key={i.orderItemId}>
                          <b>{i.name}</b> ·{' '}
                          {i.status === 4 && i.pickedUpAt ? 'Garson getiriyor' : ORDER_ITEM_STATUS_LABEL[i.status]}
                          {canServe && i.status === 4 && (
                            <button
                              disabled={busy}
                              onClick={() =>
                                run(() =>
                                  i.pickedUpAt
                                    ? ordersApi.updateItemStatus(o.id, i.orderItemId, 5)
                                    : api.post('/smart/pickup', { orderId: o.id, itemId: i.orderItemId }),
                                )
                              }
                            >
                              {i.pickedUpAt ? 'Teslim edildi' : 'Servise aldım'}
                            </button>
                          )}
                        </div>
                      )),
                    )}
                    <Link to={ordersPath}>Aktif siparişler</Link>
                    {owner && (
                      <>
                        <button
                          disabled={busy}
                          onClick={() => {
                            if (!open || window.confirm('Masa ' + seat.tableNo + ' oturumu kapatılsın mı?'))
                              run(() =>
                                (open ? tablesApi.closeSession : tablesApi.openSession)(
                                  user.restaurantId,
                                  seat.tableNo,
                                ),
                              );
                          }}
                        >
                          Masayı {open ? 'kapat' : 'aç'}
                        </button>
                        {chosen.qrToken && (
                          <>
                            <TableQrCode
                              restaurantId={user.restaurantId}
                              tableNo={seat.tableNo}
                              qrToken={chosen.qrToken}
                            />
                            <button
                              onClick={() =>
                                downloadTableQrCard({
                                  restaurantName: name,
                                  tableNo: seat.tableNo,
                                  url: buildTableMenuUrl(user.restaurantId, seat.tableNo, chosen.qrToken),
                                }).catch(() => notify('QR indirilemedi.'))
                              }
                            >
                              QR indir
                            </button>
                          </>
                        )}
                        <Link to="/admin/tables">Masa ve QR işlemleri</Link>
                      </>
                    )}
                  </>
                )}
              </>
            )
          )}
        </aside>
      </div>
    </section>
  );
}
