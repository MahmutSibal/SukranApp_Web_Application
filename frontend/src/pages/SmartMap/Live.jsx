import { useEffect, useState } from 'react';
import CustomerReadyPrompt from '../../components/CustomerReadyPrompt.jsx';
import { useMenuLang } from '../CustomerMenu/menuLang.js';
import './smart.css';

function deck() {
  const cards = ['Armut', 'Kiraz', 'Kivi', 'Elma', 'Muz', 'Erik'];
  const list = [...cards, ...cards];
  for (let i = list.length - 1; i > 0; i--) {
    const k = Math.floor(Math.random() * (i + 1));
    [list[i], list[k]] = [list[k], list[i]];
  }
  return list;
}
function Memory() {
  const { tx } = useMenuLang();
  const [cards, setCards] = useState(deck);
  const [open, setOpen] = useState([]),
    [won, setWon] = useState([]),
    [turns, count] = useState(0);
  useEffect(() => {
    if (open.length !== 2) return;
    const timer = setTimeout(() => {
      if (cards[open[0]] === cards[open[1]]) setWon((w) => [...w, ...open]);
      setOpen([]);
    }, 620);
    return () => clearTimeout(timer);
  }, [cards, open]);
  return (
    <div>
      <p>
        {won.length === 12 ? tx('Tebrikler!') : tx('Aynı meyveleri eşleştir')} · {turns} {tx('hamle')}
      </p>
      <div className="sl-game">
        {cards.map((card, i) => (
          <button
            key={i}
            disabled={open.includes(i) || won.includes(i) || open.length === 2}
            className={won.includes(i) ? 'matched' : ''}
            onClick={() => {
              if (open.length) count(turns + 1);
              setOpen([...open, i]);
            }}
          >
            {won.includes(i) || open.includes(i) ? tx(card) : '?'}
          </button>
        ))}
      </div>
      <button
        onClick={() => {
          setCards(deck());
          setWon([]);
          setOpen([]);
          count(0);
        }}
      >
        {tx('Yeniden başla')}
      </button>
    </div>
  );
}
const wins = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];
function Crosses() {
  const { tx } = useMenuLang();
  const [board, play] = useState(() => Array(9).fill(''));
  const next = board.filter(Boolean).length % 2 ? 'O' : 'X';
  const win = wins.find(([a, b, c]) => board[a] && board[a] === board[b] && board[b] === board[c]);
  return (
    <div>
      <p>
        {win
          ? tx('Kazanan') + ' ' + board[win[0]]
          : board.every(Boolean)
            ? tx('Berabere')
            : tx('Sıra') + ' ' + next}
      </p>
      <div className="sl-game crosses">
        {board.map((value, i) => (
          <button
            key={i}
            aria-label={value || String(i + 1)}
            disabled={!!value || !!win}
            className={win?.includes(i) ? 'matched' : ''}
            onClick={() => play(board.map((v, j) => (j === i ? next : v)))}
          >
            {value}
          </button>
        ))}
      </div>
      <button onClick={() => play(Array(9).fill(''))}>{tx('Yeniden başla')}</button>
    </div>
  );
}

export default function Live({ live, orders, tableNo, sessionKey, onMenu, onWaiter, onBill }) {
  const { tx } = useMenuLang();
  const [tab, setTab] = useState(''),
    [now, tick] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => tick(Date.now()), 15000);
    return () => clearInterval(t);
  }, []);
  const pending = orders.filter((o) => o.items.some((i) => i.status < 4));
  const all = orders.flatMap((o) => o.items);
  const pickup = all.filter((i) => i.status === 4 && live.picked.includes(i.orderItemId));
  const ready = all.filter((i) => i.status === 4 && !live.picked.includes(i.orderItemId));
  const delivered = !pending.length && !ready.length && !pickup.length;
  const stage = delivered
    ? 4
    : pickup.length
      ? 3
      : ready.length
        ? 2
        : all.some((i) => i.status === 2 || i.status === 3)
          ? 1
          : 0;
  const labels = ['Sipariş alındı', 'Hazırlanıyor', 'Servise hazır', 'Garson getiriyor', 'Afiyet olsun!'];
  const remaining = Math.max(
    0,
    ...pending.map((o) => Math.ceil(live.minutes - (now - Date.parse(o.createdAt)) / 60000)),
  );
  const x = 55 + live.x * 2.15,
    y = 33 + live.y * 0.66;
  const line = 'M32 66 H' + (x - 15) + ' V' + y + ' H' + x;
  return (
    <section className="sl-root">
      <div className="sl-top">
        <small>ŞÜKRAN LIVE · {tx('Masa {n}', { n: tableNo })}</small>
        <h2 aria-live="polite">{tx(labels[stage])}</h2>
        {pickup.length > 0 && <p>{pickup.map((i) => i.name).join(', ')}</p>}
        {pending.length > 0 && (
          <p>
            {remaining
              ? tx('Hazırlık için yaklaşık {n} dk', { n: remaining })
              : tx('Hazırlık tahmin edilenden uzun sürüyor.')}
          </p>
        )}
        {!delivered && (
          <svg viewBox="0 0 320 132" aria-label={tx('Temsili servis yolu')} role="img">
            {live.seats.map((t, i) => (
              <rect
                key={i}
                x={43 + t.x * 2.15}
                y={25 + t.y * 0.66}
                width="24"
                height="16"
                rx="5"
                fill="#ffffff21"
              />
            ))}
            <path d={line} stroke="#edce87" strokeWidth="2" strokeDasharray="5 5" fill="none" />
            <circle cx="32" cy="66" r="17" fill="#e1f1e6" />
            <path d="M21 71h22M23 68a9 9 0 0118 0ZM31 57h2" fill="none" stroke="#175141" strokeWidth="2" />
            <circle cx={x} cy={y} r="17" fill="#ffdb88" />
            <text textAnchor="middle" fontSize="13" fontWeight="700" x={x} y={y + 5}>
              {tableNo}
            </text>
            <text x="32" y="100" fill="white" textAnchor="middle" fontSize="10">
              {tx('Mutfak')}
            </text>
            {stage === 3 && (
              <circle className="sl-run" r="6" fill="#fff">
                <animateMotion dur="4s" repeatCount="indefinite" path={line} />
              </circle>
            )}
          </svg>
        )}
        {!delivered && <p className="sl-info">{tx('Servis yolu temsilidir. Garsonun konumu izlenmez.')}</p>}
      </div>
      {pending.length > 0 && <CustomerReadyPrompt key={sessionKey} sessionKey={sessionKey} />}
      {live.offer && <div className="sm-note">{live.offer}</div>}
      <div className="sm-row">
        <button className="sm-primary" onClick={onMenu}>
          {tx('Ek sipariş ver')}
        </button>
        <button onClick={onBill}>{tx('Hesabı gör')}</button>
        <button onClick={onWaiter}>{tx('Garson çağır')}</button>
      </div>
      <p>{tx('Masa açıkken yeni ürünler aynı hesaba eklenir.')}</p>
      <div className="sm-row">
        {[
          ['story', 'Hikâyemiz'],
          ['memory', 'Hafıza oyunu'],
          ['xo', 'X O · 2 kişi'],
        ].map(
          ([id, title]) =>
            (id !== 'story' || live.story) && (
              <button aria-pressed={id === tab} key={id} onClick={() => setTab(tab === id ? '' : id)}>
                {tx(title)}
              </button>
            ),
        )}
      </div>
      {tab === 'story' && <article>{live.story}</article>}
      {tab === 'memory' && <Memory />}
      {tab === 'xo' && <Crosses />}
    </section>
  );
}
