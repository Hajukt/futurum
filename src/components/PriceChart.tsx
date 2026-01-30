"use client";

import { useMemo } from "react";

interface PriceChartProps {
  yesPrice: number; // 0-100
  noPrice: number;  // 0-100
  yesLabel?: string;
  noLabel?: string;
}

export function PriceChart({ 
  yesPrice, 
  noPrice, 
  yesLabel = "Yes", 
  noLabel = "No" 
}: PriceChartProps) {
  // Generate a simple trend line (mock data for now - can be replaced with real history)
  const trendData = useMemo(() => {
    // Create a smooth curve ending at current price
    const points = 20;
    const data: number[] = [];
    const startPrice = 50;
    const endPrice = yesPrice;
    
    for (let i = 0; i < points; i++) {
      const progress = i / (points - 1);
      // Smooth easing curve
      const eased = progress * progress * (3 - 2 * progress);
      // Add some gentle variation
      const variation = Math.sin(i * 0.8) * 3 * (1 - progress);
      const price = startPrice + (endPrice - startPrice) * eased + variation;
      data.push(Math.max(0, Math.min(100, price)));
    }
    return data;
  }, [yesPrice]);

  // Create SVG path from data
  const pathD = useMemo(() => {
    if (trendData.length === 0) return "";
    
    const width = 100;
    const height = 50;
    const padding = 2;
    
    const points = trendData.map((value, index) => {
      const x = (index / (trendData.length - 1)) * width;
      const y = height - padding - ((value / 100) * (height - padding * 2));
      return { x, y };
    });
    
    // Create smooth curve
    let d = `M ${points[0].x} ${points[0].y}`;
    for (let i = 1; i < points.length; i++) {
      const prev = points[i - 1];
      const curr = points[i];
      const cpx = (prev.x + curr.x) / 2;
      d += ` Q ${prev.x + (curr.x - prev.x) * 0.5} ${prev.y}, ${cpx} ${(prev.y + curr.y) / 2}`;
    }
    const last = points[points.length - 1];
    d += ` L ${last.x} ${last.y}`;
    
    return d;
  }, [trendData]);

  // Area fill path
  const areaD = useMemo(() => {
    if (!pathD) return "";
    return `${pathD} L 100 50 L 0 50 Z`;
  }, [pathD]);

  const yesColor = yesPrice >= 50 ? "rgb(0, 210, 180)" : "rgb(150, 150, 150)";
  const noColor = noPrice >= 50 ? "rgb(255, 100, 100)" : "rgb(150, 150, 150)";

  return (
    <div className="space-y-4">
      {/* Chart */}
      <div className="relative h-24 rounded-xl bg-white/[0.02] border border-white/[0.06] overflow-hidden">
        <svg
          viewBox="0 0 100 50"
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full"
        >
          {/* Grid lines */}
          <line x1="0" y1="25" x2="100" y2="25" stroke="rgba(255,255,255,0.05)" strokeDasharray="2,2" />
          
          {/* Area fill */}
          <path
            d={areaD}
            fill="url(#gradient)"
            opacity="0.3"
          />
          
          {/* Line */}
          <path
            d={pathD}
            fill="none"
            stroke="rgb(0, 210, 180)"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
          
          {/* Current price dot */}
          <circle
            cx="100"
            cy={50 - (yesPrice / 100) * 46 - 2}
            r="3"
            fill="rgb(0, 210, 180)"
            className="drop-shadow-lg"
          />
          
          {/* Gradient definition */}
          <defs>
            <linearGradient id="gradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="rgb(0, 210, 180)" stopOpacity="0.4" />
              <stop offset="100%" stopColor="rgb(0, 210, 180)" stopOpacity="0" />
            </linearGradient>
          </defs>
        </svg>
        
        {/* Price labels */}
        <div className="absolute top-2 right-3 text-xs text-muted-foreground">100%</div>
        <div className="absolute bottom-2 right-3 text-xs text-muted-foreground">0%</div>
      </div>

      {/* Price bars */}
      <div className="space-y-3">
        {/* Yes bar */}
        <div>
          <div className="flex justify-between text-sm mb-1.5">
            <span className="font-medium">{yesLabel}</span>
            <span className="font-bold" style={{ color: yesColor }}>{yesPrice.toFixed(1)}%</span>
          </div>
          <div className="h-2 rounded-full bg-white/[0.06] overflow-hidden">
            <div 
              className="h-full rounded-full transition-all duration-500"
              style={{ 
                width: `${yesPrice}%`,
                background: `linear-gradient(90deg, rgb(0, 210, 180), rgb(0, 180, 160))`
              }}
            />
          </div>
        </div>

        {/* No bar */}
        <div>
          <div className="flex justify-between text-sm mb-1.5">
            <span className="font-medium">{noLabel}</span>
            <span className="font-bold" style={{ color: noColor }}>{noPrice.toFixed(1)}%</span>
          </div>
          <div className="h-2 rounded-full bg-white/[0.06] overflow-hidden">
            <div 
              className="h-full rounded-full transition-all duration-500"
              style={{ 
                width: `${noPrice}%`,
                background: `linear-gradient(90deg, rgb(255, 100, 100), rgb(200, 80, 80))`
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
