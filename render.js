export function esc(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function fmtBetrag(b) {
  if (b >= 1e6) {
    return (b / 1e6).toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 2 }) + '\u00a0Mio.\u00a0\u20ac';
  }
  return Math.round(b / 1000) + 'k\u00a0\u20ac';
}

export function fmtZins(z) {
  const fmt = v => v.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 2 });
  if (z.von === 0 && z.bis === 0) return '0\u00a0%';
  if (z.von === z.bis) return fmt(z.von) + '\u00a0% fix';
  return '~' + fmt(z.von) + '\u00a0\u2013\u00a0' + fmt(z.bis) + '\u00a0%';
}

export function lighten(hex, t) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  const m = c => Math.min(255, Math.round(c + (255 - c) * t));
  return '#' + [m(r), m(g), m(b)].map(v => v.toString(16).padStart(2, '0')).join('');
}

export function avgZins(finanzierung) {
  const total = finanzierung.reduce((s, f) => s + f.betrag, 0);
  if (total === 0) return null;
  return finanzierung.reduce((s, f) => s + f.zins.von * f.betrag, 0) / total;
}

// Spreads callout labels vertically so they don't overlap.
export function spreadCallouts(callouts, minGap = 26) {
  const sorted = callouts.slice().sort((a, b) => a.naturalY - b.naturalY);
  const placed = [];
  let lastY = -Infinity;
  for (const c of sorted) {
    const displayY = Math.max(c.naturalY, lastY + minGap);
    placed.push({ ...c, displayY });
    lastY = displayY;
  }
  return placed;
}

export function render(data) {
  const W = 1000, H = 760;
  const MX = 60;
  const BT = 225, BB = 665;
  const BW = W - 2 * MX;
  const BH = BB - BT;
  const RPX = W / 2, RPY = 40;

  const CALLOUT_MIN_HEIGHT = 24; // blocks below this get a callout (too small for any inline text)
  const CALLOUT_PAD = 310;       // extra canvas width when callouts are present on one side
  const MARGIN_PAD = 15;         // minimal breathing room when no callouts on a side

  const gesamtsumme = data.kategorien.reduce(
    (s, k) => s + k.finanzierung.reduce((ss, f) => ss + f.betrag, 0), 0
  );

  const totalExplicit = data.kategorien.filter(k => k.anteil != null).reduce((s, k) => s + k.anteil, 0);
  const implicitFinSum = data.kategorien.filter(k => k.anteil == null).reduce(
    (s, k) => s + k.finanzierung.reduce((ss, f) => ss + f.betrag, 0), 0
  );
  const remainingFrac = 1 - totalExplicit;

  const cols = [];
  let xAcc = MX;
  for (const kat of data.kategorien) {
    const katSum = kat.finanzierung.reduce((s, f) => s + f.betrag, 0);
    const frac = kat.anteil != null
      ? kat.anteil
      : (implicitFinSum > 0 ? (katSum / implicitFinSum) * remainingFrac : 0);
    const w = frac * BW;
    cols.push({ ...kat, katSum, frac, w, x: xAcc });
    xAcc += w;
  }

  // First pass: collect callouts to know which sides need extra space
  const callouts = [];
  for (const col of cols) {
    const side = col.x + col.w / 2 >= W / 2 ? 'right' : 'left';
    let blockY = BT;
    for (const fin of col.finanzierung) {
      const bh = col.katSum > 0 ? (fin.betrag / col.katSum) * BH : 0;
      if (bh < CALLOUT_MIN_HEIGHT || col.w < 80) {
        const pct = (fin.betrag / gesamtsumme * 100).toFixed(1);
        callouts.push({
          naturalY: blockY + bh / 2,
          blockLeftX: col.x,
          blockRightX: col.x + col.w,
          side,
          l1: `${fin.name}: ${fmtBetrag(fin.betrag)} (~${pct}\u00a0%)`,
          l2: `Zinssatz: ${fmtZins(fin.zins)}`,
        });
      }
      blockY += bh;
    }
  }

  const leftPad  = callouts.some(c => c.side === 'left')  ? CALLOUT_PAD : MARGIN_PAD;
  const rightPad = callouts.some(c => c.side === 'right') ? CALLOUT_PAD : MARGIN_PAD;
  const totalW   = W + leftPad + rightPad;

  const out = [];
  out.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-leftPad} 0 ${totalW} ${H}" width="${totalW}" height="${H}" style="display:block;">`);
  out.push(`<rect x="${-leftPad}" width="${totalW}" height="${H}" fill="white"/>`);
  out.push(`<defs><clipPath id="bc"><rect x="${MX}" y="${BT}" width="${BW}" height="${BH}"/></clipPath></defs>`);

  // Second pass: render blocks (reuse callouts array for line/label rendering below)
  callouts.length = 0;
  out.push(`<g clip-path="url(#bc)">`);
  for (const col of cols) {
    if (col.finanzierung.length === 0) {
      out.push(`<rect x="${col.x.toFixed(1)}" y="${BT}" width="${col.w.toFixed(1)}" height="${BH}" fill="${lighten(col.farbe, 0.65)}"/>`);
      continue;
    }
    const side = col.x + col.w / 2 >= W / 2 ? 'right' : 'left';
    let blockY = BT;
    col.finanzierung.forEach((fin, i) => {
      const bh = (fin.betrag / col.katSum) * BH;
      const fill = i % 2 === 0 ? col.farbe : lighten(col.farbe, 0.38);
      const pct = (fin.betrag / gesamtsumme * 100).toFixed(1);
      const tooltip = esc(`${fin.name}\n${fmtBetrag(fin.betrag)} (~${pct}\u00a0%)\nZinssatz: ${fmtZins(fin.zins)}`);
      out.push(`<rect x="${col.x.toFixed(1)}" y="${blockY.toFixed(1)}" width="${col.w.toFixed(1)}" height="${bh.toFixed(1)}" fill="${fill}"><title>${tooltip}</title></rect>`);

      const l1 = esc(`${fin.name}: ${fmtBetrag(fin.betrag)} (~${pct}\u00a0%)`);
      const l2 = esc(`Zinssatz: ${fmtZins(fin.zins)}`);
      const cx = col.x + col.w / 2;
      const cy = blockY + bh / 2;
      const hasLinks = fin.links && fin.links.length > 0;
      const linksAttr = hasLinks ? ` data-links="${esc(JSON.stringify(fin.links))}"` : '';

      if (bh >= 44 && col.w >= 80) {
        out.push(`<text x="${cx.toFixed(1)}" y="${(cy - 8).toFixed(1)}" text-anchor="middle" dominant-baseline="middle" font-size="11" fill="#1a1a1a" font-family="Arial,sans-serif">${l1}</text>`);
        out.push(`<text x="${cx.toFixed(1)}" y="${(cy + 8).toFixed(1)}" text-anchor="middle" dominant-baseline="middle" font-size="11" fill="#1a1a1a" font-family="Arial,sans-serif">${l2}</text>`);
      } else if (bh >= CALLOUT_MIN_HEIGHT && col.w >= 80) {
        out.push(`<text x="${cx.toFixed(1)}" y="${cy.toFixed(1)}" text-anchor="middle" dominant-baseline="middle" font-size="11" fill="#1a1a1a" font-family="Arial,sans-serif">${l1}</text>`);
      } else {
        callouts.push({
          naturalY: cy,
          blockLeftX: col.x,
          blockRightX: col.x + col.w,
          side,
          l1: `${fin.name}: ${fmtBetrag(fin.betrag)} (~${pct}\u00a0%)`,
          l2: `Zinssatz: ${fmtZins(fin.zins)}`,
          links: fin.links || [],
        });
      }

      if (hasLinks && bh >= 16) {
        const bx = (col.x + col.w - 10).toFixed(1);
        const by = (blockY + 10).toFixed(1);
        out.push(`<g class="link-badge"${linksAttr} style="cursor:pointer;">`);
        out.push(`<circle cx="${bx}" cy="${by}" r="7" fill="rgba(255,255,255,0.85)" stroke="rgba(0,0,0,0.25)" stroke-width="0.8"/>`);
        out.push(`<text x="${bx}" y="${by}" text-anchor="middle" dominant-baseline="middle" font-size="9" font-weight="bold" fill="#336" font-family="Arial,sans-serif">?</text>`);
        out.push(`</g>`);
      }

      blockY += bh;
    });
  }
  out.push(`</g>`);

  // Dashed teile separators within categories
  for (const col of cols) {
    if (!col.teile || col.teile.length < 2) continue;
    const totalTeilAnteil = col.teile.reduce((s, t) => s + (t.anteil ?? col.frac / col.teile.length), 0);
    let teilX = col.x;
    for (let t = 0; t < col.teile.length; t++) {
      const teilAnteil = col.teile[t].anteil ?? col.frac / col.teile.length;
      const tw = (teilAnteil / totalTeilAnteil) * col.w;
      teilX += tw;
      if (t < col.teile.length - 1) {
        out.push(`<line x1="${teilX.toFixed(1)}" y1="${BT}" x2="${teilX.toFixed(1)}" y2="${BB}" stroke="rgba(255,255,255,0.7)" stroke-width="1.5" stroke-dasharray="7,5"/>`);
      }
    }
  }

  // Solid separators between categories
  for (let i = 0; i < cols.length - 1; i++) {
    const sx = cols[i + 1].x.toFixed(1);
    out.push(`<line x1="${sx}" y1="${BT}" x2="${sx}" y2="${BB}" stroke="#1a1a1a" stroke-width="1.5"/>`);
  }

  // House outline
  const pts = [
    `${RPX},${RPY}`,
    `${(W - MX).toFixed(1)},${BT}`,
    `${(W - MX).toFixed(1)},${BB}`,
    `${MX},${BB}`,
    `${MX},${BT}`
  ].join(' ');
  out.push(`<polygon points="${pts}" fill="none" stroke="#1a1a1a" stroke-width="2.5" stroke-linejoin="miter"/>`);

  // Baukosten in roof peak
  if (data.baukosten != null) {
    const bkY = (RPY + BT) / 2 - 10;
    out.push(`<text x="${(W / 2).toFixed(1)}" y="${bkY.toFixed(1)}" text-anchor="middle" dominant-baseline="middle" font-size="13" font-weight="bold" fill="#1a1a1a" font-family="Arial,sans-serif">${esc('Baukosten: ' + fmtBetrag(data.baukosten))}</text>`);
  }

  // Category labels in roof
  const labelBaseY = BT - (BT - RPY) * 0.25;
  for (const col of cols) {
    const cx = (col.x + col.w / 2).toFixed(1);
    out.push(`<text x="${cx}" y="${labelBaseY.toFixed(1)}" text-anchor="middle" dominant-baseline="middle" font-size="13" font-weight="bold" fill="#1a1a1a" font-family="Arial,sans-serif">${esc(col.name)}</text>`);

    const avg = avgZins(col.finanzierung);
    if (avg !== null) {
      const avgStr = avg.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
      out.push(`<text x="${cx}" y="${(labelBaseY + 17).toFixed(1)}" text-anchor="middle" dominant-baseline="middle" font-size="10" fill="#555" font-family="Arial,sans-serif">${esc('\u00d8 Zins: ~' + avgStr + '\u00a0%')}</text>`);
    }

    if (col.teile && col.teile.length > 1) {
      const totalTeilAnteil = col.teile.reduce((s, t) => s + (t.anteil ?? col.frac / col.teile.length), 0);
      let teilX = col.x;
      col.teile.forEach(teil => {
        const teilAnteil = teil.anteil ?? col.frac / col.teile.length;
        const tw = (teilAnteil / totalTeilAnteil) * col.w;
        const tcx = (teilX + tw / 2).toFixed(1);
        const pct = Math.round(teilAnteil * 100);
        out.push(`<text x="${tcx}" y="${(BT - 10).toFixed(1)}" text-anchor="middle" dominant-baseline="middle" font-size="9" fill="#444" font-family="Arial,sans-serif">${esc(teil.name + ' ' + pct + '%')}</text>`);
        teilX += tw;
      });
    }
  }

  // Callout lines and labels
  const rightCallouts = spreadCallouts(callouts.filter(c => c.side === 'right'));
  const leftCallouts  = spreadCallouts(callouts.filter(c => c.side === 'left'));

  const ANCHOR_OFFSET = 12; // gap between house edge and line bend
  const TEXT_OFFSET = 6;    // gap between line end and text

  for (const c of rightCallouts) {
    const anchorX = (W - MX + ANCHOR_OFFSET).toFixed(1);
    const labelX  = W - MX + ANCHOR_OFFSET + TEXT_OFFSET;
    const linksAttr = c.links && c.links.length > 0 ? ` data-links="${esc(JSON.stringify(c.links))}"` : '';
    out.push(`<path d="M ${c.blockRightX.toFixed(1)},${c.naturalY.toFixed(1)} H ${anchorX} L ${anchorX},${c.displayY.toFixed(1)}" fill="none" stroke="#888" stroke-width="0.8"/>`);
    out.push(`<text x="${labelX}" y="${(c.displayY - 7).toFixed(1)}" dominant-baseline="middle" font-size="10" fill="#1a1a1a" font-family="Arial,sans-serif">${esc(c.l1)}</text>`);
    out.push(`<text x="${labelX}" y="${(c.displayY + 7).toFixed(1)}" dominant-baseline="middle" font-size="10" fill="#555" font-family="Arial,sans-serif">${esc(c.l2)}</text>`);
    if (linksAttr) {
      const bx = (W - MX + ANCHOR_OFFSET + TEXT_OFFSET - 8).toFixed(1);
      const by = (c.displayY - 20).toFixed(1);
      out.push(`<g class="link-badge"${linksAttr} style="cursor:pointer;"><circle cx="${bx}" cy="${by}" r="7" fill="rgba(255,255,255,0.85)" stroke="rgba(0,0,0,0.25)" stroke-width="0.8"/><text x="${bx}" y="${by}" text-anchor="middle" dominant-baseline="middle" font-size="9" font-weight="bold" fill="#336" font-family="Arial,sans-serif">?</text></g>`);
    }
  }

  for (const c of leftCallouts) {
    const anchorX = (MX - ANCHOR_OFFSET).toFixed(1);
    const labelX  = MX - ANCHOR_OFFSET - TEXT_OFFSET;
    const linksAttr = c.links && c.links.length > 0 ? ` data-links="${esc(JSON.stringify(c.links))}"` : '';
    out.push(`<path d="M ${c.blockLeftX.toFixed(1)},${c.naturalY.toFixed(1)} H ${anchorX} L ${anchorX},${c.displayY.toFixed(1)}" fill="none" stroke="#888" stroke-width="0.8"/>`);
    out.push(`<text x="${labelX}" y="${(c.displayY - 7).toFixed(1)}" text-anchor="end" dominant-baseline="middle" font-size="10" fill="#1a1a1a" font-family="Arial,sans-serif">${esc(c.l1)}</text>`);
    out.push(`<text x="${labelX}" y="${(c.displayY + 7).toFixed(1)}" text-anchor="end" dominant-baseline="middle" font-size="10" fill="#555" font-family="Arial,sans-serif">${esc(c.l2)}</text>`);
    if (linksAttr) {
      const bx = (MX - ANCHOR_OFFSET - TEXT_OFFSET + 8).toFixed(1);
      const by = (c.displayY - 20).toFixed(1);
      out.push(`<g class="link-badge"${linksAttr} style="cursor:pointer;"><circle cx="${bx}" cy="${by}" r="7" fill="rgba(255,255,255,0.85)" stroke="rgba(0,0,0,0.25)" stroke-width="0.8"/><text x="${bx}" y="${by}" text-anchor="middle" dominant-baseline="middle" font-size="9" font-weight="bold" fill="#336" font-family="Arial,sans-serif">?</text></g>`);
    }
  }

  // Footer
  const footerCX = (W / 2).toFixed(1);
  out.push(`<text x="${footerCX}" y="${(BB + 30).toFixed(1)}" text-anchor="middle" dominant-baseline="middle" font-size="16" fill="#1a1a1a" font-family="Arial,sans-serif">${esc(data.titel + ': ' + fmtBetrag(gesamtsumme))}</text>`);
  if (data.baukosten != null) {
    const diff = gesamtsumme - data.baukosten;
    const sign = diff >= 0 ? '+' : '\u2212';
    const diffColor = diff >= 0 ? '#267326' : '#c00';
    out.push(`<text x="${footerCX}" y="${(BB + 52).toFixed(1)}" text-anchor="middle" dominant-baseline="middle" font-size="13" fill="#333" font-family="Arial,sans-serif">${esc('Baukosten: ' + fmtBetrag(data.baukosten))}</text>`);
    out.push(`<text x="${footerCX}" y="${(BB + 71).toFixed(1)}" text-anchor="middle" dominant-baseline="middle" font-size="13" fill="${diffColor}" font-family="Arial,sans-serif">${esc('Differenz: ' + sign + fmtBetrag(Math.abs(diff)))}</text>`);
  }
  out.push(`</svg>`);
  return out.join('');
}
