window.EloChart = (function () {
  function renderSVG(container, points, color = '#e8b954') {
    if (!points || points.length === 0) {
      container.innerHTML = `<div class="empty-chart">${UnmatchedI18n.t('chartEmpty')}</div>`;
      return;
    }

    const data = [{ label: UnmatchedI18n.t('chartStart'), value: EloEngine.BASE_ELO }, ...points];
    const width = 360;
    const height = 175;
    const padX = 40;
    const padY = 22;

    const values = data.map((d) => d.value);
    const minVal = Math.min(...values, 1150) - 18;
    const maxVal = Math.max(...values, 1250) + 18;
    const range = maxVal - minVal || 1;

    const coords = data.map((d, idx) => {
      const x = padX + (idx / Math.max(1, data.length - 1)) * (width - padX * 2);
      const y = height - padY - ((d.value - minVal) / range) * (height - padY * 2);
      return { x, y, ...d };
    });

    const polylinePoints = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
    const areaPoints = `${coords[0].x.toFixed(1)},${height - padY} ${polylinePoints} ${coords[coords.length - 1].x.toFixed(1)},${height - padY}`;
    const gradId = `eloGrad_${Math.random().toString(36).slice(2, 7)}`;

    const midVal = Math.round((minVal + maxVal) / 2);
    const gridLines = [maxVal, midVal, minVal].map((val) => {
      const y = height - padY - ((val - minVal) / range) * (height - padY * 2);
      return `
        <line x1="${padX}" y1="${y.toFixed(1)}" x2="${width - padX}" y2="${y.toFixed(1)}" stroke="rgba(244,239,230,0.12)" stroke-dasharray="3,4" stroke-width="1" />
        <text x="${padX - 8}" y="${(y + 4).toFixed(1)}" fill="#a39bb0" font-size="10" text-anchor="end">${Math.round(val)}</text>
      `;
    }).join('');

    const dots = coords.map((c, idx) => `
      <circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="${idx === coords.length - 1 ? 5 : 3.5}" fill="${color}" stroke="#110f16" stroke-width="2">
        <title>${c.label}: ${c.value}</title>
      </circle>
    `).join('');

    container.innerHTML = `
      <svg viewBox="0 0 ${width} ${height}" class="elo-svg" dir="ltr">
        <defs>
          <linearGradient id="${gradId}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="${color}" stop-opacity="0.34" />
            <stop offset="100%" stop-color="${color}" stop-opacity="0.02" />
          </linearGradient>
        </defs>
        ${gridLines}
        <polygon points="${areaPoints}" fill="url(#${gradId})" />
        <polyline points="${polylinePoints}" fill="none" stroke="${color}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" />
        ${dots}
      </svg>
    `;
  }

  return { renderSVG };
})();
