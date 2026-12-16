import { useState } from 'react';

export default function ActivityTrendChart({ data = [] }) {
  const [hoveredIdx, setHoveredIdx] = useState(null);

  if (!data || data.length === 0) {
    return (
      <div className="text-center py-5 text-muted small">
        No activity data in the last 14 days.
      </div>
    );
  }

  const width = 620;
  const height = 180;
  const padLeft = 28;
  const padRight = 14;
  const padTop = 16;
  const padBottom = 26;
  const chartW = width - padLeft - padRight;
  const chartH = height - padTop - padBottom;

  const maxVal = Math.max(2, ...data.map((d) => Math.max(d.leads || 0, d.activities || 0)));
  const slotW = chartW / data.length;
  const barW = Math.max(6, Math.min(14, slotW * 0.32));

  const yPos = (val) => padTop + chartH - (val / maxVal) * chartH;
  const hovered = hoveredIdx !== null ? data[hoveredIdx] : null;

  return (
    <div>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
        <div className="d-flex align-items-center gap-3 small text-secondary">
          <span className="d-inline-flex align-items-center gap-1">
            <span style={{ width: 10, height: 10, backgroundColor: '#1e40af', borderRadius: 2, display: 'inline-block' }} />
            New leads
          </span>
          <span className="d-inline-flex align-items-center gap-1">
            <span style={{ width: 10, height: 10, backgroundColor: '#94a3b8', borderRadius: 2, display: 'inline-block' }} />
            Activities logged
          </span>
        </div>
        <div className="small text-muted tabular-nums" style={{ minHeight: '20px' }}>
          {hovered
            ? `${hovered.label}: ${hovered.leads} lead(s), ${hovered.activities} activity(ies)`
            : 'Last 14 days (hover bar for daily breakdown)'}
        </div>
      </div>

      <div className="w-100 overflow-hidden">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-100"
          style={{ maxHeight: '200px', display: 'block' }}
          role="img"
          aria-label="14-day leads and activity chart"
        >
          {[0, 0.5, 1].map((ratio, idx) => {
            const val = Math.round(maxVal * ratio);
            const y = yPos(val);
            return (
              <g key={idx}>
                <line x1={padLeft} y1={y} x2={width - padRight} y2={y} stroke="#eceae4" strokeWidth="1" />
                <text
                  x={padLeft - 6}
                  y={y + 4}
                  textAnchor="end"
                  fill="#78716c"
                  fontSize="10"
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                >
                  {val}
                </text>
              </g>
            );
          })}

          {data.map((d, idx) => {
            const centerX = padLeft + idx * slotW + slotW / 2;
            const leadH = chartH - (yPos(d.leads) - padTop);
            const actH = chartH - (yPos(d.activities) - padTop);
            const isHovered = hoveredIdx === idx;

            return (
              <g
                key={d.date}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                style={{ cursor: 'pointer' }}
              >
                <rect
                  x={padLeft + idx * slotW}
                  y={padTop}
                  width={slotW}
                  height={chartH}
                  fill={isHovered ? '#f2f0eb' : 'transparent'}
                />
                <rect
                  x={centerX - barW - 1}
                  y={yPos(d.leads)}
                  width={barW}
                  height={Math.max(0, leadH)}
                  rx="2"
                  fill="#1e40af"
                />
                <rect
                  x={centerX + 1}
                  y={yPos(d.activities)}
                  width={barW}
                  height={Math.max(0, actH)}
                  rx="2"
                  fill="#94a3b8"
                />
                {(idx % 2 === 0 || idx === data.length - 1) && (
                  <text
                    x={centerX}
                    y={height - 6}
                    textAnchor="middle"
                    fill="#78716c"
                    fontSize="10"
                    style={{ fontVariantNumeric: 'tabular-nums' }}
                  >
                    {d.label}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
