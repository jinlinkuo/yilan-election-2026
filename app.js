/* 宜蘭縣長選舉互動地圖 */
(function () {
  'use strict';
  const E = window.ELECTION;

  // ---------- 候選人與配色 ----------
  const C = {
    lin: { no: 1, name: '林國漳', party: '民主進步黨', img: 'img/lin.jpg',
           ramp: ['#e1f3e4', '#b9e2c0', '#86cb93', '#4fae64', '#22893f', '#0d5e26'], main: '#1f8a3d', soft: '#dff2e3' },
    wu:  { no: 3, name: '吳宗憲', party: '中國國民黨', img: 'img/wu.jpg',
           ramp: ['#dbe9fb', '#b3d0f5', '#7fb0ec', '#4a8ade', '#2563c4', '#0f3f8f'], main: '#2563c4', soft: '#dbe9fb' },
  };
  const ORDER = ['lin', 'wu'];
  const OTHERS = [['chen', 2, '陳宏毅', '無黨籍'], ['liu', 4, '劉燦輝', '無黨籍'], ['yang', 5, '楊鉯婷', '無黨籍']];
  // 投票率用紫色系，避免和兩位候選人的綠、藍混淆
  const TURNOUT_RAMP = ['#f1ecf7', '#ddd0ec', '#c2abdc', '#a183c8', '#7f5bb0', '#5a3a8a'];

  // 分級（區間上界）
  const BINS = {
    winner:  [0.55, 0.60, 0.65, 0.75],            // 領先者得票率 → ramp[1..5]
    share:   [0.40, 0.45, 0.50, 0.55, 0.60],      // 單一候選人得票率 → ramp[0..5]
    mobil:   [0.25, 0.30, 0.35, 0.40, 0.45],      // 單一候選人催票率
    turnout: [0.60, 0.63, 0.66, 0.70, 0.75],
  };
  // 有選舉資料、但村里界圖資中沒有的村（村里調整後圖資尚未更新）
  const vname = (r) => r.name + (r.unmapped ? '＊' : '');

  const st = { town: null, mode: 'winner', calc: 'share', sort: 'default', labels: true };

  // ---------- 工具 ----------
  const $ = (s) => document.querySelector(s);
  const fmtN = (n) => n.toLocaleString('zh-TW');
  const pct = (x, d = 1) => (x * 100).toFixed(d) + '%';
  const binIdx = (v, bins) => { let i = 0; while (i < bins.length && v >= bins[i]) i++; return i; };
  const ranked = (r) => ORDER.slice().sort((a, b) => r.votes[b] - r.votes[a]);
  const calcName = () => (st.calc === 'share' ? '得票率' : '催票率');
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function recFor(props) {
    if (st.town) return props.key ? E.villages[props.key] : null;
    return E.towns[props.town];
  }

  function colorFor(r) {
    if (!r) return null;
    if (st.mode === 'winner') {
      if (r.tie) return `url(#tie-${r.tie[0]}-${r.tie[1]})`;
      const w = r.winner;
      return C[w].ramp[1 + binIdx(r.share[w], BINS.winner)];
    }
    if (st.mode === 'turnout') return TURNOUT_RAMP[binIdx(r.turnout, BINS.turnout)];
    const v = r[st.calc][st.mode];
    return C[st.mode].ramp[binIdx(v, BINS[st.calc])];
  }

  function areaList() {
    if (!st.town) return Object.values(E.towns);
    return Object.values(E.villages).filter((v) => v.town === st.town);
  }
  const scopeRec = () => (st.town ? E.towns[st.town] : E.county);
  const scopeName = () => st.town || '宜蘭縣全縣';
  const unit = () => (st.town ? '村里' : '鄉鎮市');

  // ---------- 候選人卡片 ----------
  function renderCands() {
    const r = E.county;
    $('#cands').innerHTML = ranked(r).map((k, i) => {
      const c = C[k];
      return `<article class="cand" style="--c:${c.main};--c-soft:${c.soft}">
        ${i === 0 ? '<span class="crown">👑 全縣最高票</span>' : ''}
        <div class="photo"><img src="${c.img}" alt="${c.name}（候選人官方照片）"><span class="no">${c.no}</span></div>
        <div>
          <div><span class="nm">${c.name}</span><span class="party">${c.party}</span></div>
          <div class="big">${pct(r.share[k], 2)}<small>得票率</small></div>
          <div class="meta">${fmtN(r.votes[k])} 票 ・ 催票率 ${pct(r.mobil[k], 2)}</div>
        </div>
      </article>`;
    }).join('');
    const [a, b] = ranked(r);
    $('#noteMargin').innerHTML =
      `🗳️ <b>${C[a].name}</b> 領先 <b>${C[b].name}</b> <b>${fmtN(r.votes[a] - r.votes[b])} 票</b>（得票率差 ${pct((r.votes[a] - r.votes[b]) / r.valid, 2)}）。全縣投票率 <b>${pct(r.turnout, 2)}</b>（${fmtN(r.cast)} / ${fmtN(r.electors)} 人）。`;
    const oth = OTHERS.reduce((t, o) => t + r.votes[o[0]], 0);
    $('#loNote').innerHTML =
      `※ 其他 3 位候選人得票率過低，未納入地圖著色與圖表比較：${OTHERS.map((o) => `${o[1]} 號${o[2]}（${o[3]}）${fmtN(r.votes[o[0]])} 票、${pct(r.share[o[0]], 2)}`).join('；')}，合計 ${pct(oth / r.valid, 2)}。各候選人得票率仍以全部有效票為分母計算。`;
  }

  // ---------- 選單 ----------
  function renderSelect() {
    const sel = $('#selArea');
    sel.innerHTML = '<option value="">宜蘭縣全縣（看 12 鄉鎮市）</option>' +
      Object.keys(E.towns).map((t) => `<option value="${t}">${t}（看 ${E.towns[t].nvill} 個村里）</option>`).join('');
    sel.addEventListener('change', () => setTown(sel.value || null));
  }

  function bindSeg(id, key) {
    $(id).addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b || b.disabled) return;
      st[key] = b.dataset.v;
      $(id).querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
      refresh();
    });
  }

  // ---------- 地圖 ----------
  const map = L.map('map', { zoomSnap: 0.25, zoomControl: true, attributionControl: true, minZoom: 10 });
  L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}', {
    attribution: '底圖 &copy; Esri', maxZoom: 17, opacity: 0.8,
  }).addTo(map);

  // 斜線圖樣：未編定里，以及「平手」用的兩色條紋
  function ensureHatch() {
    const svg = map.getPanes().overlayPane.querySelector('svg');
    if (!svg || svg.querySelector('#hatch')) return;
    const ns = 'http://www.w3.org/2000/svg';
    const defs = document.createElementNS(ns, 'defs');
    let h = '<pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="#ffffff"/><line x1="0" y1="0" x2="0" y2="6" stroke="#cfcfcf" stroke-width="2"/></pattern>';
    for (let i = 0; i < ORDER.length; i++) for (let j = i + 1; j < ORDER.length; j++) {
      const a = ORDER[i], b = ORDER[j];
      h += `<pattern id="tie-${a}-${b}" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="5" height="10" fill="${C[a].ramp[3]}"/><rect x="5" width="5" height="10" fill="${C[b].ramp[3]}"/></pattern>`;
    }
    defs.innerHTML = h;
    svg.insertBefore(defs, svg.firstChild);
  }
  const tieCss = (t) => `repeating-linear-gradient(45deg, ${C[t[0]].ramp[3]} 0 3px, ${C[t[1]].ramp[3]} 3px 6px)`;
  const tieName = (t) => t.map((k) => C[k].name).join('、');

  const townLayer = L.geoJSON(E.townGeo, { style: townStyle, onEachFeature: bindTown }).addTo(map);
  ensureHatch();
  let villLayer = null;
  const labelLayer = L.layerGroup().addTo(map);
  const countyBounds = townLayer.getBounds();

  function townStyle(f) {
    if (!st.town) {
      // fill: true 要明寫：進入某區時該區被設成 fill:false 當外框，Leaflet 會沿用舊值
      return { color: '#ffffff', weight: 2, fill: true, fillColor: colorFor(E.towns[f.properties.town]), fillOpacity: 0.92 };
    }
    const isCur = f.properties.town === st.town;
    return isCur
      ? { color: '#2b2a33', weight: 3, fill: false }
      : { color: '#ffffff', weight: 1.5, fill: true, fillColor: '#e4e0d8', fillOpacity: 0.6 };
  }

  function villStyle(f) {
    const r = recFor(f.properties);
    if (!r) return { color: '#ffffff', weight: 1, fillColor: 'url(#hatch)', fillOpacity: 1 };
    return { color: '#ffffff', weight: 1.2, fillColor: colorFor(r), fillOpacity: 0.92 };
  }

  function bindTown(f, layer) {
    layer.on({
      mouseover: (e) => {
        if (st.town) { if (f.properties.town !== st.town) layer.setStyle({ fillOpacity: 0.85 }); showTip(e.originalEvent, E.towns[f.properties.town], '點一下看這個鄉鎮市的村里'); return; }
        layer.setStyle({ weight: 4, color: '#2b2a33' }); layer.bringToFront();
        showTip(e.originalEvent, E.towns[f.properties.town], '點一下看各村里結果');
        hotRow(f.properties.town);
      },
      mousemove: (e) => moveTip(e.originalEvent),
      mouseout: () => { townLayer.resetStyle(layer); if (st.town) layer.bringToBack(); hideTip(); hotRow(null); },
      click: () => { if (f.properties.town !== st.town) setTown(f.properties.town); },
    });
  }

  function bindVill(f, layer) {
    layer.on({
      mouseover: (e) => {
        layer.setStyle({ weight: 3.5, color: '#2b2a33' }); layer.bringToFront();
        const r = recFor(f.properties);
        showTip(e.originalEvent, r, r ? null : '中選會本次資料沒有這個村名（村里調整後已改編），無法對應得票', f.properties.name);
        hotRow(f.properties.key);
      },
      mousemove: (e) => moveTip(e.originalEvent),
      mouseout: () => { villLayer.resetStyle(layer); hideTip(); hotRow(null); },
    });
  }

  function drawMap(fit) {
    if (villLayer) { map.removeLayer(villLayer); villLayer = null; }
    townLayer.setStyle(townStyle);
    if (st.town) {
      const feats = E.villGeo.features.filter((f) => f.properties.town === st.town);
      villLayer = L.geoJSON({ type: 'FeatureCollection', features: feats }, { style: villStyle, onEachFeature: bindVill }).addTo(map);
      // 其他鄉鎮市放到底層當背景；目前鄉鎮市的外框蓋在村里上方（不攔截滑鼠）
      townLayer.eachLayer((l) => {
        const cur = l.feature.properties.town === st.town;
        if (cur) l.bringToFront(); else l.bringToBack();
        if (l.getElement()) l.getElement().style.pointerEvents = cur ? 'none' : '';
      });
      villLayer.setStyle(villStyle);
      if (fit) map.flyToBounds(villLayer.getBounds(), { padding: [24, 24], duration: 0.6 });
    } else {
      townLayer.eachLayer((l) => { if (l.getElement()) l.getElement().style.pointerEvents = ''; });
      if (fit) map.flyToBounds(countyBounds, { padding: [10, 10], duration: 0.6 });
    }
    drawLabels();
    $('#btnBack').hidden = !st.town;
  }

  // 標籤位置：用最大多邊形的「內部點」，避免標到海上
  function labelPoint(layer) {
    const f = layer.feature;
    let polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
    let best = polys[0], ba = 0;
    for (const p of polys) { const a = Math.abs(ringArea(p[0])); if (a > ba) { ba = a; best = p; } }
    return polylabel(best);
  }
  function ringArea(r) { let s = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) s += (r[j][0] + r[i][0]) * (r[j][1] - r[i][1]); return s / 2; }
  // 簡化版 polylabel：在外接框內格點搜尋離邊界最遠、且在多邊形內部的點
  function polylabel(poly) {
    const ring = poly[0];
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const [x, y] of ring) { if (x < minX) minX = x; if (y < minY) minY = y; if (x > maxX) maxX = x; if (y > maxY) maxY = y; }
    const N = 24; let best = null, bd = -1;
    for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) {
      const x = minX + (maxX - minX) * i / N, y = minY + (maxY - minY) * j / N;
      if (!inPoly(x, y, poly)) continue;
      const d = distToPoly(x, y, poly);
      if (d > bd) { bd = d; best = [x, y]; }
    }
    return best ? L.latLng(best[1], best[0]) : L.latLng((minY + maxY) / 2, (minX + maxX) / 2);
  }
  function inPoly(x, y, poly) {
    let inside = false;
    for (const ring of poly) for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i], [xj, yj] = ring[j];
      if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  }
  function distToPoly(x, y, poly) {
    let m = Infinity;
    for (const ring of poly) for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [ax, ay] = ring[j], [bx, by] = ring[i];
      const dx = bx - ax, dy = by - ay; const l = dx * dx + dy * dy;
      let t = l ? ((x - ax) * dx + (y - ay) * dy) / l : 0; t = Math.max(0, Math.min(1, t));
      const px = ax + t * dx - x, py = ay + t * dy - y; const d = px * px + py * py;
      if (d < m) m = d;
    }
    return Math.sqrt(m);
  }
  const lpCache = new Map();
  function cachedLP(layer, key) { if (!lpCache.has(key)) lpCache.set(key, labelPoint(layer)); return lpCache.get(key); }

  function drawLabels() {
    labelLayer.clearLayers();
    if (!st.labels) return;
    townLayer.eachLayer((l) => {
      const t = l.feature.properties.town;
      if (st.town === t) return;
      L.tooltip({ permanent: true, direction: 'center', className: 'lbl ' + (st.town ? 'ctx' : 'town'), interactive: false })
        .setLatLng(cachedLP(l, 'T' + t)).setContent(t).addTo(labelLayer);
    });
    if (villLayer) villLayer.eachLayer((l) => {
      const p = l.feature.properties; if (!p.key) return;
      L.tooltip({ permanent: true, direction: 'center', className: 'lbl vill', interactive: false })
        .setLatLng(cachedLP(l, 'V' + p.code)).setContent(p.name).addTo(labelLayer);
    });
  }

  // ---------- 圖例 ----------
  function renderLegend() {
    const sw = (cols) => `<div class="ramp">${cols.map((c) => `<span style="background:${c}"></span>`).join('')}</div>`;
    let h = '';
    if (st.mode === 'winner') {
      h += `<h4>領先者 ・ 顏色越深得票率越高</h4>`;
      for (const k of ORDER) h += `<div class="lrow"><span class="lname">${C[k].name}</span>${sw(C[k].ramp.slice(1))}</div>`;
      h += tickRow(BINS.winner, 5, true);
      for (const r of areaList()) if (r.tie) h += `<div class="nodata"><i style="background:${tieCss(r.tie)}"></i>${esc(r.name)}：${tieName(r.tie)}同票平手</div>`;
    } else if (st.mode === 'turnout') {
      h += `<h4>投票率（%）</h4>${sw(TURNOUT_RAMP)}${tickRow(BINS.turnout, 6, false)}`;
    } else {
      h += `<h4>${C[st.mode].name} ${calcName()}（%）</h4>${sw(C[st.mode].ramp)}${tickRow(BINS[st.calc], 6, false)}`;
    }
    if (st.town) {
      const nd = E.villGeo.features.filter((f) => f.properties.town === st.town && !f.properties.key).map((f) => f.properties.name);
      if (nd.length) h += `<div class="nodata"><i></i>${nd.join('、')}：圖資舊村名，無對應得票</div>`;
      const um = E.unmapped.filter((k) => k.startsWith(st.town + '|')).map((k) => k.split('|')[1]);
      if (um.length) h += `<div class="nodata nomap">＊${um.join('、')}：村里界圖資尚無此村，地圖未繪出（見下方圖表）</div>`;
    }
    $('#legend').innerHTML = h;
  }
  // 刻度放在色塊之間的邊界
  function tickRow(bins, n, indent) {
    const w = 28; // 26px 色塊 + 2px 間距
    const items = bins.map((b, i) => `<span style="position:absolute;left:${(i + 1) * w - 1 - 13}px">${Math.round(b * 100)}</span>`).join('');
    return `<div class="ticks${indent ? '' : ' solo'}" style="position:relative;height:14px;width:${n * w}px">${items}</div>`;
  }

  // ---------- 浮動提示 ----------
  const tip = $('#tip');
  function showTip(ev, r, hint, nameOverride) {
    let h = '';
    if (!r) {
      h = `<h5>${esc(nameOverride || '')}</h5><div class="tsub">${hint || ''}</div>`;
    } else {
      const nm = r.town && r.name !== r.town ? `${r.town} ${r.name}` : r.name;
      h = `<h5>${esc(nm)}</h5><div class="tsub">投票率 ${pct(r.turnout)} ・ 選舉人 ${fmtN(r.electors)}</div>`;
      if (r.unmapped) h += `<div class="tsub" style="color:#b5651d">＊村里界圖資尚無此村，地圖上未繪出</div>`;
      if (r.tie) h += `<div class="tsub" style="font-weight:700;color:#2b2a33">⚖️ ${tieName(r.tie)}同票平手！</div>`;
      for (const k of ranked(r)) {
        h += `<div class="tr${k === r.winner || (r.tie && r.tie.includes(k)) ? ' lead' : ''}"><i class="dot" style="background:${C[k].main}"></i><span>${C[k].name}</span><span>${pct(r.share[k])}</span><span class="v2">${fmtN(r.votes[k])} 票</span></div>`;
      }
      h += `<div class="tsub" style="margin:6px 0 0">催票率：${ORDER.map((k) => C[k].name + ' ' + pct(r.mobil[k])).join('、')}</div>`;
      if (hint) h += `<div class="tsub" style="margin:4px 0 0;color:#b5651d;font-weight:700">👆 ${hint}</div>`;
    }
    tip.innerHTML = h; tip.hidden = false; moveTip(ev);
  }
  function moveTip(ev) {
    if (tip.hidden) return;
    const pad = 16, w = tip.offsetWidth, hh = tip.offsetHeight;
    let x = ev.clientX + pad, y = ev.clientY + pad;
    if (x + w > window.innerWidth - 8) x = ev.clientX - w - pad;
    if (y + hh > window.innerHeight - 8) y = ev.clientY - hh - pad;
    tip.style.left = Math.max(8, x) + 'px'; tip.style.top = Math.max(8, y) + 'px';
  }
  function hideTip() { tip.hidden = true; }

  // ---------- 側欄 ----------
  function renderSide() {
    const r = scopeRec();
    const [a, b] = ranked(r);
    const n = areaList();
    const wins = {}; ORDER.forEach((k) => (wins[k] = 0));
    let ties = 0; n.forEach((x) => { if (x.winner) wins[x.winner]++; else ties++; });
    let h = `<div class="kicker">${st.town ? '鄉鎮市概況' : '全縣概況'}</div><h3>${scopeName()}</h3>
      <div class="stats3">
        <div class="stat"><div class="k">投票率</div><div class="v">${pct(r.turnout)}</div></div>
        <div class="stat"><div class="k">投票數</div><div class="v">${fmtN(r.cast)}</div></div>
        <div class="stat"><div class="k">選舉人</div><div class="v">${fmtN(r.electors)}</div></div>
      </div>`;
    for (const k of ranked(r)) {
      const c = C[k], v = r[st.calc][k];
      h += `<div class="crow" style="--c:${c.main};--c-soft:${c.soft}">
        <div class="mini"><img src="${c.img}" alt=""></div>
        <div><div class="n">${c.name}</div><div class="meter"><i style="width:${(v * 100).toFixed(1)}%"></i></div></div>
        <div class="pct"><b>${pct(v)}</b><span>${fmtN(r.votes[k])} 票</span></div>
      </div>`;
    }
    h += `<div class="verdict">在${scopeName()}，<b>${C[a].name}</b> 領先 <b>${C[b].name}</b> ${fmtN(r.votes[a] - r.votes[b])} 票。
      ${n.length} 個${unit()}中：${ORDER.filter((k) => wins[k]).map((k) => `${C[k].name}領先 <b>${wins[k]}</b> 個`).join('、')}${ties ? `，另有 <b>${ties}</b> 個平手` : ''}。</div>
      <div class="hint">上面的百分比是「${calcName()}」。滑過地圖可看各${unit()}數字${st.town ? '' : '，點一下鄉鎮市可以看各村里'}。</div>`;
    $('#side').innerHTML = h;
  }

  // ---------- 條狀圖 ----------
  let rowIndex = new Map();
  function renderBars() {
    const calc = st.calc;
    let list = areaList().slice();
    if (st.sort === 'turnout') list.sort((x, y) => y.turnout - x.turnout);
    else if (st.sort !== 'default') list.sort((x, y) => y[calc][st.sort] - x[calc][st.sort]);
    const total = scopeRec();
    $('#barTitle').textContent = `${st.town ? st.town + '各村里' : '各鄉鎮市'}${calcName()}比較`;
    $('#barSub').textContent = calc === 'share'
      ? `每一條代表一個${unit()}，兩段顏色是兩位候選人的得票率；虛線是 50%，綠色越過虛線就是林國漳領先。`
      : '條的總長度約等於投票率，斜線空白部分是沒去投票（加上廢票與其他 3 位候選人）的比例。';
    $('#barLegend').innerHTML = ORDER.map((k) => `<span><i style="background:${C[k].main}"></i>${C[k].name}</span>`).join('') +
      `<span style="margin-left:auto;font-weight:500">右側數字：投票率</span>`;

    const row = (r, isTotal) => {
      const key = st.town ? (isTotal ? null : `${r.town}|${r.name}`) : (isTotal ? null : r.name);
      const segs = ORDER.map((k) => {
        const v = r[calc][k], w = v * 100;
        const txt = w >= 9 ? pct(v, 0) : '';
        const ink = '#fff';
        return `<div class="seg-b" style="width:${w}%;background:${C[k].main};color:${ink}">${txt}</div>`;
      }).join('');
      return `<div class="brow${isTotal ? ' total' : ''}${!st.town && !isTotal ? ' click' : ''}" ${key ? `data-key="${esc(key)}"` : ''}>
        <div class="bl" title="${esc(r.name)}${r.unmapped ? '（村里界圖資尚無此村）' : ''}">${isTotal ? (st.town ? st.town + '合計' : '全縣') : esc(vname(r))}</div>
        <div class="track">${segs}<span class="half"></span></div>
        <div class="bt">${pct(r.turnout)}</div></div>`;
    };
    $('#bars').innerHTML = row(total, true) + list.map((r) => row(r, false)).join('') +
      `<div class="bars-axis"><span></span><div class="ax"><span>0%</span><span>25%</span><span>50%</span><span>75%</span><span>100%</span></div><span class="bt"></span></div>`;

    rowIndex = new Map();
    $('#bars').querySelectorAll('.brow[data-key]').forEach((el) => rowIndex.set(el.dataset.key, el));
  }

  function bindBars() {
    const box = $('#bars');
    box.addEventListener('mouseover', (e) => {
      const el = e.target.closest('.brow'); if (!el) return;
      const key = el.dataset.key;
      const r = !key ? scopeRec() : (st.town ? E.villages[key] : E.towns[key]);
      showTip(e, r, !st.town && key ? '點一下看各村里結果' : null);
      highlightFeature(key);
    });
    box.addEventListener('mousemove', moveTip);
    box.addEventListener('mouseout', (e) => {
      const from = e.target.closest('.brow');
      if (from && e.relatedTarget && from.contains(e.relatedTarget)) return;
      hideTip(); highlightFeature(null);
    });
    box.addEventListener('click', (e) => {
      const el = e.target.closest('.brow[data-key]');
      if (el && !st.town) { setTown(el.dataset.key); $('#map').scrollIntoView({ behavior: 'smooth', block: 'center' }); }
    });
  }

  let hiLayer = null;
  function highlightFeature(key) {
    if (hiLayer) { (st.town ? villLayer : townLayer).resetStyle(hiLayer); hiLayer = null; }
    if (!key) return;
    const lyr = st.town ? villLayer : townLayer;
    if (!lyr) return;
    lyr.eachLayer((l) => {
      const p = l.feature.properties;
      if ((st.town ? p.key : p.town) === key) { hiLayer = l; l.setStyle({ weight: 4, color: '#2b2a33' }); l.bringToFront(); }
    });
  }
  function hotRow(key) {
    rowIndex.forEach((el) => el.classList.remove('hot'));
    if (key && rowIndex.has(key)) rowIndex.get(key).classList.add('hot');
  }

  // ---------- 小發現 ----------
  function renderHighlights() {
    const list = areaList();
    const u = unit();
    $('#hiTitle').textContent = `小發現：${scopeName()}的${u}之最`;
    const top = (fn) => list.reduce((a, b) => (fn(b) > fn(a) ? b : a));
    const label = (r) => vname(r);
    let h = ORDER.map((k) => {
      const r = top((x) => x.share[k]);
      return `<div class="hcard" style="--c-soft:${C[k].soft}">
        <div class="ht"><i class="dot" style="background:${C[k].main}"></i>${C[k].name}得票率最高</div>
        <div class="hv">${esc(label(r))}</div>
        <div class="hs">${pct(r.share[k])}（${fmtN(r.votes[k])} 票）</div></div>`;
    }).join('');
    const tight = list.reduce((a, b) => {
      const g = (r) => { const [x, y] = ranked(r); return (r.votes[x] - r.votes[y]) / r.valid; };
      return g(b) < g(a) ? b : a;
    });
    const [x, y] = ranked(tight);
    h += `<div class="hcard" style="--c-soft:#fff8e1">
      <div class="ht">⚖️ 最激烈的${u}</div>
      <div class="hv">${esc(label(tight))}</div>
      <div class="hs">${tight.tie ? `${tieName(tight.tie)}同票（各 ${fmtN(tight.votes[x])} 票），平手！` : `${C[x].name} 只贏 ${C[y].name} ${fmtN(tight.votes[x] - tight.votes[y])} 票`}</div></div>`;
    const tHi = top((r) => r.turnout), tLo = top((r) => -r.turnout);
    h += `<div class="hcard" style="--c-soft:#e9f6ee">
      <div class="ht">🗳️ 投票率最高</div><div class="hv">${esc(label(tHi))}</div><div class="hs">${pct(tHi.turnout)}</div></div>
      <div class="hcard" style="--c-soft:#f3efe7">
      <div class="ht">💤 投票率最低</div><div class="hv">${esc(label(tLo))}</div><div class="hs">${pct(tLo.turnout)}</div></div>`;
    $('#highlights').innerHTML = h;
  }

  // ---------- 統計表 ----------
  const tblSort = { key: null, asc: false };
  function renderTable() {
    const u = unit();
    $('#tblTitle').textContent = `統計表：${scopeName()}各${u}`;
    const cols = [
      { k: 'name', t: u, get: (r) => r.name, txt: true },
      { k: 'electors', t: '選舉人數', get: (r) => r.electors, f: fmtN },
      { k: 'cast', t: '投票數', get: (r) => r.cast, f: fmtN },
      { k: 'turnout', t: '投票率', get: (r) => r.turnout, f: (v) => pct(v, 2) },
    ];
    for (const grp of [['votes', '得票數', fmtN], ['share', '得票率', (v) => pct(v, 2)], ['mobil', '催票率', (v) => pct(v, 2)]]) {
      for (const k of ORDER) cols.push({ k: grp[0] + '.' + k, t: C[k].name, cand: k, grp: grp[1], get: (r) => r[grp[0]][k], f: grp[2] });
    }
    let list = areaList().slice();
    if (tblSort.key) {
      const c = cols.find((x) => x.k === tblSort.key);
      list.sort((a, b) => {
        const va = c.get(a), vb = c.get(b);
        const d = c.txt ? String(va).localeCompare(String(vb), 'zh-Hant') : va - vb;
        return tblSort.asc ? d : -d;
      });
    }
    const head1 = `<tr><th colspan="4"></th><th colspan="2">得票數</th><th colspan="2">得票率</th><th colspan="2">催票率</th></tr>`;
    const head2 = '<tr>' + cols.map((c) => `<th data-k="${c.k}" class="${c.cand ? 'th-' + c.cand : ''}${tblSort.key === c.k ? ' sorted' + (tblSort.asc ? ' asc' : '') : ''}">${c.t}</th>`).join('') + '</tr>';
    const tr = (r, total) => '<tr' + (total ? ' class="total"' : '') + '>' + cols.map((c) => {
      if (c.k === 'name') return `<td>${total ? (st.town ? st.town + '合計' : '全縣合計') : `<span class="cell-dot" style="background:${r.tie ? tieCss(r.tie) : C[r.winner].main}"></span>${esc(vname(r))}${r.tie ? '（平手）' : ''}`}</td>`;
      const win = c.cand && (c.cand === r.winner || (r.tie && r.tie.includes(c.cand)));
      return `<td class="${win ? 'win' : ''}">${c.f(c.get(r))}</td>`;
    }).join('') + '</tr>';
    $('#tbl').innerHTML = `<thead>${head1}${head2}</thead><tbody>${tr(scopeRec(), true)}${list.map((r) => tr(r)).join('')}</tbody>`;
    $('#tbl').querySelectorAll('thead tr:last-child th').forEach((th) => th.addEventListener('click', () => {
      const k = th.dataset.k;
      if (tblSort.key === k) tblSort.asc = !tblSort.asc; else { tblSort.key = k; tblSort.asc = k === 'name'; }
      renderTable();
    }));
  }

  // ---------- 狀態更新 ----------
  function syncControls() {
    // 投票率、領先者模式下「計算方式」只影響側欄與條狀圖
    $('#selArea').value = st.town || '';
  }

  function refresh(fit) {
    drawMap(fit);
    renderLegend();
    renderSide();
    renderBars();
    renderHighlights();
    renderTable();
    syncControls();
  }

  function setTown(t) {
    st.town = t;
    tblSort.key = null;
    if (st.sort !== 'default') { st.sort = 'default'; $('#selSort').value = 'default'; }
    hideTip();
    refresh(true);
  }

  // ---------- 啟動 ----------
  renderCands();
  renderSelect();
  bindSeg('#segMode', 'mode');
  bindSeg('#segCalc', 'calc');
  bindBars();
  $('#selSort').addEventListener('change', (e) => { st.sort = e.target.value; renderBars(); });
  $('#btnBack').addEventListener('click', () => setTown(null));
  $('#chkLabels').addEventListener('change', (e) => { st.labels = e.target.checked; drawLabels(); });
  // 選單上的色點
  document.querySelectorAll('#segMode button').forEach((b) => {
    const k = b.dataset.v; if (C[k]) b.insertAdjacentHTML('afterbegin', `<i class="dot" style="background:${C[k].main}"></i>`);
  });
  map.fitBounds(countyBounds, { padding: [10, 10] });
  ensureHatch();
  refresh(false);
})();
