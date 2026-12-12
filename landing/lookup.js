// Address pages: alioth.fun/<address> and /<chain>/<address>.
// Asks Alioth's server what the address is (a token, a pool or a wallet), then shows the token's price, chart and
// check, or the wallet's holdings. Every value from the API goes in as text, never as HTML: token names and symbols
// are written by whoever made the token.
(function () {
  'use strict';

  var API = /^(localhost|127\.0\.0\.1)$/.test(location.hostname)
    ? 'http://localhost:8790'
    : 'https://alioth-server-production.up.railway.app';
  var APK = 'https://github.com/kunal-drall/alioth/releases/latest';
  var ANDROID = /Android/i.test(navigator.userAgent);

  var CHAINS = {
    solana: { name: 'Solana', token: function (a) { return 'https://solscan.io/token/' + a; }, site: 'Solscan' },
    base: { name: 'Base', token: function (a) { return 'https://basescan.org/token/' + a; }, site: 'Basescan' },
    arbitrum: { name: 'Arbitrum', token: function (a) { return 'https://arbiscan.io/token/' + a; }, site: 'Arbiscan' },
    robinhood: { name: 'Robinhood Chain', token: gt('robinhood'), site: 'GeckoTerminal' },
    hyperliquid: { name: 'Hyperliquid', token: gt('hyperliquid'), site: 'GeckoTerminal' },
    eth: { name: 'Ethereum', token: function (a) { return 'https://etherscan.io/token/' + a; }, site: 'Etherscan' },
    bsc: { name: 'BNB Chain', token: function (a) { return 'https://bscscan.com/token/' + a; }, site: 'BscScan' }
  };
  function gt(net) {
    return function (a) { return 'https://www.geckoterminal.com/' + net + '/tokens/' + a; };
  }
  var EVM_CHAINS = 'Ethereum, Base, Arbitrum, BNB Chain and Robinhood Chain';
  var VERDICT = {
    'looks-standard': { text: 'Looks standard', tone: 'ok' },
    'be-careful': { text: 'Be careful', tone: 'warn' },
    'high-risk': { text: 'High risk', tone: 'risk' }
  };
  var LEVEL_LABEL = { ok: 'Looks fine: ', info: 'Good to know: ', warn: 'Worth knowing: ', risk: 'Red flag: ' };

  var ADDRESS = /^(?:[1-9A-HJ-NP-Za-km-z]{32,44}|0x[0-9a-fA-F]{40}|0x[0-9a-fA-F]{32})$/;
  var view = document.getElementById('view');

  // ---------- Small helpers ----------

  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        if (attrs[k] === null || attrs[k] === undefined || attrs[k] === false) return;
        if (k === 'text') node.textContent = attrs[k];
        else if (k === 'class') node.className = attrs[k];
        else node.setAttribute(k, attrs[k]);
      });
    }
    (children || []).forEach(function (c) {
      if (c === null || c === undefined || c === false) return;
      node.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
    });
    return node;
  }

  function svgUse(id) {
    var ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg');
    var use = document.createElementNS(ns, 'use');
    use.setAttribute('href', '#' + id);
    svg.appendChild(use);
    return svg;
  }

  function api(path) {
    return fetch(API + path).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (body) {
        if (!res.ok) {
          var err = new Error(body && body.error ? body.error : 'The server answered ' + res.status + '.');
          err.status = res.status;
          throw err;
        }
        return body;
      });
    });
  }

  function price(v) {
    if (v === null || v === undefined || !isFinite(v)) return '—';
    if (v >= 1) return '$' + v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    if (v === 0) return '$0';
    return '$' + Number(v.toPrecision(4)).toLocaleString('en-US', { maximumSignificantDigits: 4, maximumFractionDigits: 12 });
  }

  function usd(v, compact) {
    if (v === null || v === undefined || !isFinite(v)) return '—';
    var sign = v < 0 ? '−' : '';
    var a = Math.abs(v);
    if (compact && a >= 1000) {
      return sign + '$' + a.toLocaleString('en-US', { notation: 'compact', maximumFractionDigits: 1 });
    }
    return sign + '$' + a.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function pct(v) {
    if (v === null || v === undefined || !isFinite(v)) return null;
    var shown = Math.abs(v) < 0.005 ? 0 : v;
    return (shown > 0 ? '+' : shown < 0 ? '−' : '') + Math.abs(v).toFixed(2) + '%';
  }

  function amount(v) {
    if (v === null || v === undefined || !isFinite(v)) return '—';
    if (v >= 1000) return v.toLocaleString('en-US', { notation: 'compact', maximumFractionDigits: 2 });
    return Number(v.toPrecision(4)).toLocaleString('en-US', { maximumSignificantDigits: 4, maximumFractionDigits: 9 });
  }

  function short(a) {
    return a.length > 12 ? a.slice(0, 4) + '…' + a.slice(-4) : a;
  }

  function avatar(image, symbol, cls) {
    if (image && /^https:\/\//.test(image)) {
      return el('img', { class: cls, src: image, alt: '', width: 48, height: 48, loading: 'lazy', referrerpolicy: 'no-referrer' });
    }
    return el('span', { class: cls, 'aria-hidden': 'true', text: (symbol || '?').slice(0, 2).toUpperCase() });
  }

  function change(v, suffix) {
    var t = pct(v);
    if (t === null) return null;
    return el('span', { class: 'num ' + (v >= 0.005 ? 'up' : v <= -0.005 ? 'down' : 'dim'), text: t + (suffix || '') });
  }

  /** Open the address in the app (Android only); without the app, Chrome goes to the download instead. */
  function openInApp(address, network) {
    var q = 'q=' + encodeURIComponent(address) + (network ? '&network=' + encodeURIComponent(network) : '');
    var href = 'intent://check?' + q + '#Intent;scheme=alioth;package=com.aliothinvest.app;S.browser_fallback_url=' +
      encodeURIComponent(APK) + ';end';
    return el('a', { class: 'btn btn-primary', href: href, text: 'Open in Alioth' });
  }

  function actions(address, network) {
    return el('div', { class: 'addr-actions' }, [
      ANDROID ? openInApp(address, network) : null,
      el('a', { class: 'btn ' + (ANDROID ? 'btn-glass' : 'btn-primary'), href: APK, text: 'Download the APK' }),
      ANDROID ? null : el('p', { class: 'addr-note', text: 'Alioth is an Android app, made for the Solana Seeker.' })
    ]);
  }

  function copyButton(address) {
    var b = el('button', { class: 'addr-copy', type: 'button', text: 'Copy address' });
    b.addEventListener('click', function () {
      if (!navigator.clipboard) return;
      navigator.clipboard.writeText(address).then(function () {
        b.textContent = 'Copied';
        setTimeout(function () { b.textContent = 'Copy address'; }, 2000);
      });
    });
    return b;
  }

  function attribution() {
    return el('p', { class: 'addr-attr' }, [
      el('a', { href: 'https://www.coingecko.com/en/api', text: 'Data provided by CoinGecko API' })
    ]);
  }

  function show(nodes, title) {
    view.replaceChildren.apply(view, nodes.filter(Boolean));
    view.setAttribute('aria-busy', 'false');
    if (title) document.title = title + ' | Alioth';
  }

  function message(title, detail, extra) {
    show([
      el('h1', { class: 'addr-title', text: title }),
      el('p', { class: 'lede', text: detail }),
      extra || null
    ], title);
  }

  // ---------- Token ----------

  function sparkline(points) {
    if (!points || points.length < 2) return null;
    var ns = 'http://www.w3.org/2000/svg';
    var W = 600, H = 150, pad = 6;
    var xs = points.map(function (p) { return p[0]; });
    var ys = points.map(function (p) { return p[1]; });
    var x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs);
    var y0 = Math.min.apply(null, ys), y1 = Math.max.apply(null, ys);
    var sx = function (x) { return x1 === x0 ? 0 : ((x - x0) / (x1 - x0)) * W; };
    var sy = function (y) { return y1 === y0 ? H / 2 : pad + (1 - (y - y0) / (y1 - y0)) * (H - pad * 2); };
    var line = points.map(function (p, i) { return (i ? 'L' : 'M') + sx(p[0]).toFixed(1) + ' ' + sy(p[1]).toFixed(1); }).join('');
    var up = ys[ys.length - 1] >= ys[0];
    var color = up ? 'var(--up)' : 'var(--down)';
    var svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.setAttribute('class', 'spark');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', 'Price over the last 7 days, from ' + price(ys[0]) + ' to ' + price(ys[ys.length - 1]));
    var gradId = 'fill' + Math.random().toString(36).slice(2, 8);
    var defs = document.createElementNS(ns, 'defs');
    var grad = document.createElementNS(ns, 'linearGradient');
    grad.setAttribute('id', gradId);
    grad.setAttribute('x1', '0'); grad.setAttribute('x2', '0'); grad.setAttribute('y1', '0'); grad.setAttribute('y2', '1');
    [['0', '0.28'], ['1', '0']].forEach(function (s) {
      var stop = document.createElementNS(ns, 'stop');
      stop.setAttribute('offset', s[0]);
      stop.setAttribute('stop-color', up ? '#5be3a6' : '#ff7d8a');
      stop.setAttribute('stop-opacity', s[1]);
      grad.appendChild(stop);
    });
    defs.appendChild(grad);
    svg.appendChild(defs);
    var area = document.createElementNS(ns, 'path');
    area.setAttribute('d', line + 'L' + W + ' ' + H + 'L0 ' + H + 'Z');
    area.setAttribute('fill', 'url(#' + gradId + ')');
    svg.appendChild(area);
    var path = document.createElementNS(ns, 'path');
    path.setAttribute('d', line);
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke', color);
    path.setAttribute('stroke-width', '2');
    path.setAttribute('vector-effect', 'non-scaling-stroke');
    path.setAttribute('stroke-linejoin', 'round');
    svg.appendChild(path);
    return svg;
  }

  function checkCard(check, symbol) {
    var v = VERDICT[check.verdict] || VERDICT['be-careful'];
    return el('article', { class: 'check-card glass addr-check', 'aria-label': 'Alioth check, verdict ' + v.text }, [
      el('p', { class: 'addr-eyebrow', text: 'Alioth’s check for ' + (symbol || 'this token') }),
      el('p', { class: 'cc-verdict cc-verdict--' + v.tone }, [el('span', { class: 'dot dot--' + v.tone }), v.text]),
      el('p', { class: 'cc-headline', text: check.headline }),
      el('ul', { class: 'findings' }, (check.findings || []).map(function (f) {
        var level = LEVEL_LABEL[f.level] ? f.level : 'info';
        return el('li', { class: 'finding finding--' + level }, [
          el('span', { class: 'f-ic', 'aria-hidden': 'true' }, [svgUse('i-' + level)]),
          el('span', { class: 'sr-only', text: LEVEL_LABEL[level] }),
          el('span', { class: 'f-text' }, [el('strong', { text: f.title }), el('span', { text: f.detail })])
        ]);
      })),
      el('p', { class: 'cc-foot', text: 'Facts from CoinGecko onchain data, not advice.' })
    ]);
  }

  function showToken(address, network) {
    var chain = CHAINS[network] || CHAINS.solana;
    var q = '?network=' + network;
    var enc = encodeURIComponent(address);
    var checkSlot = el('div', { class: 'addr-check-slot' }, [el('span', { class: 'sk sk--check' })]);
    var chartSlot = el('div', { class: 'addr-chart' }, [el('span', { class: 'sk sk--chart' })]);

    api('/v1/tokens/' + enc + q).then(function (d) {
      var t = d.token || {};
      var symbol = t.symbol || short(address);
      var marketCap = t.marketCapUsd !== null && t.marketCapUsd !== undefined;
      var facts = [
        [marketCap ? 'Market value' : 'Fully diluted value', usd(marketCap ? t.marketCapUsd : t.fdvUsd, true)],
        d.orderBook ? null : ['In pools', usd(t.liquidityUsd, true)],
        ['Traded today', usd(t.volume24hUsd, true)]
      ].filter(Boolean);

      show([
        el('section', { class: 'addr-grid' }, [
          el('div', { class: 'addr-main' }, [
            el('div', { class: 'addr-id' }, [
              avatar(t.image, symbol, 'addr-av'),
              el('div', null, [
                el('h1', { class: 'addr-name', text: t.name || symbol }),
                el('p', { class: 'addr-sub', text: symbol + ' on ' + chain.name })
              ])
            ]),
            el('p', { class: 'addr-price num' }, [price(t.priceUsd), ' ', change(t.change24hPct, ' today')]),
            chartSlot,
            el('dl', { class: 'addr-facts' }, facts.map(function (f) {
              return el('div', null, [el('dt', { text: f[0] }), el('dd', { class: 'num', text: f[1] })]);
            })),
            actions(address, network),
            el('p', { class: 'addr-address' }, [
              el('span', { class: 'addr-mono', text: address }),
              copyButton(address),
              el('a', { href: chain.token(address), rel: 'noopener', text: 'View on ' + chain.site })
            ]),
            attribution()
          ]),
          checkSlot
        ])
      ], symbol + ' on ' + chain.name + ': price and check');

      api('/v1/tokens/' + enc + '/chart' + q + '&range=7d').then(function (c) {
        var s = sparkline(c.points);
        chartSlot.replaceChildren(s || el('p', { class: 'addr-note', text: 'No chart for this token yet.' }));
        if (s) chartSlot.appendChild(el('p', { class: 'addr-note', text: 'Last 7 days' }));
      }).catch(function () {
        chartSlot.replaceChildren(el('p', { class: 'addr-note', text: 'The chart didn’t load.' }));
      });
    }).catch(function (err) {
      if (err.status === 404) {
        message('CoinGecko has no data for this token yet', 'It may be brand new or not trading on ' + chain.name + '. Alioth reads prices and checks from CoinGecko.', actions(address, network));
      } else {
        failed(err);
      }
    });

    api('/v1/tokens/' + enc + '/check' + q).then(function (check) {
      checkSlot.replaceChildren(checkCard(check, check.symbol));
    }).catch(function () {
      checkSlot.replaceChildren(el('p', { class: 'addr-note', text: 'The check didn’t load. Refresh to try again.' }));
    });
  }

  // ---------- Wallet ----------

  function showWallet(address) {
    var evm = address.indexOf('0x') === 0;
    api('/v1/wallets/' + encodeURIComponent(address) + '/portfolio').then(function (d) {
      var holdings = (d.holdings || []).filter(function (h) { return (h.valueUsd || 0) >= 0.01; }).slice(0, 25);
      var networks = d.networks || [];
      show([
        el('section', { class: 'addr-wallet' }, [
          el('h1', { class: 'addr-name', text: 'Wallet ' + short(address) }),
          el('p', { class: 'addr-sub', text: 'On ' + (evm ? EVM_CHAINS : 'Solana') }),
          el('p', { class: 'addr-price num' }, [usd(d.totalValueUsd), ' ', el('span', { class: 'dim', text: 'in total' })]),
          networks.length > 1
            ? el('ul', { class: 'addr-chains' }, networks.map(function (n) {
                var c = CHAINS[n.network];
                return el('li', { class: 'tag glass' }, [(c ? c.name : n.network) + ' ', el('span', { class: 'num dim', text: usd(n.valueUsd, true) })]);
              }))
            : null,
          holdings.length === 0
            ? el('p', { class: 'lede', text: 'CoinGecko shows nothing worth a cent or more in this wallet on ' + (evm ? EVM_CHAINS : 'Solana') + '.' })
            : el('ul', { class: 'holdings glass' }, holdings.map(function (h) {
                var c = CHAINS[h.network];
                var inner = [
                  avatar(h.image, h.symbol, 'h-av'),
                  el('span', { class: 'h-name' }, [
                    el('strong', { text: h.symbol }),
                    el('span', { text: amount(h.amount) + ' at ' + price(h.priceUsd) + (evm && c ? ' on ' + c.name : '') })
                  ]),
                  el('span', { class: 'h-value' }, [el('strong', { class: 'num', text: usd(h.valueUsd) }), change(h.change24hPct)])
                ];
                var row = h.tokenAddress && c
                  ? el('a', { href: '/' + h.network + '/' + h.tokenAddress }, inner)
                  : el('div', null, inner);
                return el('li', null, [row]);
              })),
          evm ? el('p', { class: 'addr-note', text: 'Tokens with under $10K in their pools are left out: wallets collect junk tokens with made-up prices.' }) : null,
          el('p', { class: 'addr-note', text: 'Anyone can see what a wallet holds: it’s public on the blockchain. Alioth only reads it.' }),
          actions(address),
          el('p', { class: 'addr-address' }, [el('span', { class: 'addr-mono', text: address }), copyButton(address)]),
          attribution()
        ])
      ], 'Wallet ' + short(address));
    }).catch(failed);
  }

  // ---------- Start ----------

  function failed(err) {
    var retry = el('button', { class: 'btn btn-glass', type: 'button', text: 'Try again' });
    retry.addEventListener('click', function () { location.reload(); });
    message('This address didn’t load', (err && err.message) || 'Alioth’s server didn’t answer.', retry);
  }

  /** The address in a pasted link or sentence, as the app finds it. */
  function addressIn(text) {
    var m = (text || '').match(/0x[0-9a-fA-F]{40}|0x[0-9a-fA-F]{32}(?![0-9a-fA-F])|[1-9A-HJ-NP-Za-km-z]{32,44}/g);
    return m ? m[m.length - 1] : null;
  }

  function start() {
    var parts = location.pathname.split('/').filter(Boolean);
    var address = parts[parts.length - 1] || '';
    var hint = parts.length === 2 && CHAINS[parts[0]] ? parts[0] : null;
    // The landing page's search box sends /lookup.html?q=<what was pasted>.
    var pasted = addressIn(new URLSearchParams(location.search).get('q'));
    if (!ADDRESS.test(address) && pasted) {
      location.replace('/' + pasted);
      return;
    }
    if (!ADDRESS.test(address)) {
      message('Look up a token or wallet', 'Paste an address below to see a token’s price and check, or what a wallet holds.');
      return;
    }
    api('/v1/lookup/' + encodeURIComponent(address) + (hint ? '?network=' + encodeURIComponent(hint) : '')).then(function (r) {
      if (r.kind === 'token') {
        // One link per token: /<chain>/<token>. A pool's link becomes its token's.
        var canonical = '/' + encodeURIComponent(r.network) + '/' + encodeURIComponent(r.address);
        if (location.pathname !== canonical) history.replaceState(null, '', canonical);
        showToken(r.address, r.network);
      } else if (r.kind === 'wallet') {
        showWallet(r.address);
      } else {
        message('Not a token or a wallet', 'This address is a program or another kind of account. Alioth shows tokens and wallets.');
      }
    }).catch(failed);
  }

  document.getElementById('search').addEventListener('submit', function (e) {
    e.preventDefault();
    var found = addressIn(document.getElementById('q').value);
    if (!found) {
      document.getElementById('search-hint').textContent =
        'That doesn’t look like an address. Paste a Solana or 0x address, or a link that contains one.';
      return;
    }
    location.href = '/' + found;
  });

  start();
})();
