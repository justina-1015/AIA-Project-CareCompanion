'use client';

import React, { useState } from 'react';
import {
  Check,
  Crosshair,
  Home,
  List,
  Map as MapIcon,
  MapPin,
  Minus,
  Plus,
  Store,
} from 'lucide-react';
import {
  estimateDistanceMeters,
  estimateHomeMapCoords,
} from '@/lib/calendar-utils';
import type { PharmacyPartner } from '@/lib/types';

export interface PharmacyWithDistance {
  pharmacy: PharmacyPartner;
  meters: number;
  walkMinutes: number;
  coords: { x: number; y: number };
}

interface SimulatedPharmacyMapProps {
  careeNickname: string;
  careeAddress: string;
  careeDistrict: string;
  pharmacies: PharmacyPartner[];
  selectedPharmacyId: string | null;
  onSelectPharmacy: (pharmacyId: string) => void;
}

export function sortPharmaciesByAddress(
  pharmacies: PharmacyPartner[],
  careeAddress: string,
  careeDistrict: string
): PharmacyWithDistance[] {
  const homeCoords = estimateHomeMapCoords(careeAddress, careeDistrict);
  return pharmacies
    .map((pharmacy, idx) => {
      const coords = pharmacy.mapCoords
        ? { x: pharmacy.mapCoords.x, y: pharmacy.mapCoords.y }
        : { x: 25 + idx * 18, y: 35 + (idx % 2) * 28 };
      const { meters, walkMinutes } = estimateDistanceMeters(homeCoords, coords);
      return { pharmacy, meters, walkMinutes, coords };
    })
    .sort((a, b) => a.meters - b.meters);
}

export default function SimulatedPharmacyMap({
  careeNickname,
  careeAddress,
  careeDistrict,
  pharmacies,
  selectedPharmacyId,
  onSelectPharmacy,
}: SimulatedPharmacyMapProps) {
  const [zoom, setZoom] = useState<number>(1);
  const [viewMode, setViewMode] = useState<'map' | 'list'>('map');
  const homeCoords = estimateHomeMapCoords(careeAddress, careeDistrict);
  const rankedPharmacies = sortPharmaciesByAddress(
    pharmacies,
    careeAddress,
    careeDistrict
  );
  const activeEntry =
    rankedPharmacies.find(
      (item) => item.pharmacy.pharmacyId === selectedPharmacyId
    ) ?? rankedPharmacies[0] ?? null;

  return (
    <div className="rounded-2xl border border-[#ECE6DB] bg-[#FFFEFC] overflow-hidden shadow-[0_1px_2px_rgba(36,49,60,0.04)]">
      {/* Clean Header: Address on left, Map | List segmented toggle on right */}
      <div className="bg-[#FFFEFC] border-b border-[#EFE9DD] px-4 py-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <MapPin className="h-4 w-4 text-[#4A6B82] shrink-0" />
          <p className="text-sm font-bold text-[#24313C] truncate">
            {careeAddress || careeDistrict}
          </p>
        </div>

        <div
          role="group"
          aria-label="藥局檢視模式切換"
          className="inline-flex items-center rounded-xl bg-[#EFECE5] p-1 shrink-0 gap-1"
        >
          <button
            type="button"
            data-testid="pharmacy-view-map-btn"
            aria-pressed={viewMode === 'map'}
            onClick={() => setViewMode('map')}
            className={`min-h-[38px] px-3 rounded-lg text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
              viewMode === 'map'
                ? 'bg-[#FFFEFC] text-[#24313C] shadow-xs'
                : 'text-[#6B7682] hover:text-[#24313C]'
            }`}
          >
            <MapIcon className="h-3.5 w-3.5 shrink-0" />
            <span>地圖</span>
          </button>
          <button
            type="button"
            data-testid="pharmacy-view-list-btn"
            aria-pressed={viewMode === 'list'}
            onClick={() => setViewMode('list')}
            className={`min-h-[38px] px-3 rounded-lg text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
              viewMode === 'list'
                ? 'bg-[#FFFEFC] text-[#24313C] shadow-xs'
                : 'text-[#6B7682] hover:text-[#24313C]'
            }`}
          >
            <List className="h-3.5 w-3.5 shrink-0" />
            <span>列表</span>
          </button>
        </div>
      </div>

      {viewMode === 'map' ? (
        /* Interactive Simulated Map Viewport */
        <div
          data-testid="pharmacy-map-viewport"
          className="relative h-[260px] sm:h-[300px] w-full overflow-hidden select-none bg-[#EAECE6]"
        >
          {/* Zoomable Street Map Layer */}
          <div
            className="absolute inset-0 transition-transform duration-300 ease-out origin-center"
            style={{ transform: `scale(${zoom})` }}
          >
            {/* Green Park Blocks */}
            <div className="absolute left-[8%] top-[12%] w-[20%] h-[22%] rounded-xl bg-[#CBE4C3]" />
            <div className="absolute left-[38%] top-[56%] w-[18%] h-[20%] rounded-xl bg-[#CBE4C3]" />
            <div className="absolute right-[8%] top-[14%] w-[16%] h-[26%] rounded-xl bg-[#CBE4C3]" />
            <div className="absolute left-[14%] bottom-[8%] w-[22%] h-[14%] rounded-xl bg-[#CFE5C8]" />

            {/* Water / Canal Accent */}
            <div className="absolute left-0 top-[7%] w-full h-3 bg-[#BBD7F6]/75 -rotate-2" />

            {/* Secondary Street Grid */}
            <div
              className="absolute inset-0 opacity-65"
              style={{
                backgroundImage:
                  'linear-gradient(to right, rgba(255,255,255,0.9) 2px, transparent 2px), linear-gradient(to bottom, rgba(255,255,255,0.9) 2px, transparent 2px)',
                backgroundSize: '52px 52px',
              }}
            />

            {/* Major Taipei Arterial Roads */}
            <div className="absolute inset-x-0 top-[24%] h-3 bg-[#FFF8DB] border-y border-[#E6D499]" />
            <div className="absolute inset-x-0 top-[46%] h-3.5 bg-[#FFF6D1] border-y border-[#E6D499]" />
            <div className="absolute inset-x-0 top-[68%] h-3 bg-[#FFF8DB] border-y border-[#E6D499]" />
            <div className="absolute inset-y-0 left-[25%] w-3 bg-[#FFF8DB] border-x border-[#E6D499]" />
            <div className="absolute inset-y-0 left-[54%] w-3.5 bg-[#FFF6D1] border-x border-[#E6D499]" />
            <div className="absolute inset-y-0 left-[76%] w-3 bg-[#FFF8DB] border-x border-[#E6D499]" />

            {/* Subtle Street Labels */}
            <span className="absolute left-[12%] top-[21.5%] text-[10px] font-bold text-[#6E6755] bg-[#FFF8DB]/90 px-1 rounded">
              民生東路
            </span>
            <span className="absolute left-[56%] top-[43.5%] text-[10px] font-bold text-[#6E6755] bg-[#FFF6D1]/90 px-1 rounded">
              仁愛路四段
            </span>
            <span className="absolute left-[14%] top-[65.5%] text-[10px] font-bold text-[#6E6755] bg-[#FFF8DB]/90 px-1 rounded">
              和平東路一段
            </span>
            <span className="absolute left-[72%] top-[73%] text-[10px] font-bold text-[#6E6755] bg-[#FFF8DB]/90 px-1 rounded">
              光復南路
            </span>
            <span className="absolute left-[40%] top-[61%] text-[10px] font-semibold text-[#3C6A42]">
              大安森林公園
            </span>

            {/* Connection Line from Home to Selected Pharmacy */}
            {activeEntry && (
              <svg
                aria-hidden="true"
                className="absolute inset-0 w-full h-full pointer-events-none"
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
              >
                <line
                  x1={homeCoords.x}
                  y1={homeCoords.y}
                  x2={activeEntry.coords.x}
                  y2={activeEntry.coords.y}
                  stroke="#4A6B82"
                  strokeWidth="0.7"
                  strokeDasharray="1.8 1.4"
                />
              </svg>
            )}

            {/* Caree Home Pin */}
            <div
              style={{ left: `${homeCoords.x}%`, top: `${homeCoords.y}%` }}
              className="absolute -translate-x-1/2 -translate-y-1/2 z-10 pointer-events-none flex flex-col items-center"
            >
              <span className="relative flex h-8 w-8 items-center justify-center rounded-full bg-[#4A6B82] text-white shadow-md ring-4 ring-[#4A6B82]/25">
                <Home className="h-4 w-4" />
              </span>
              <span className="mt-0.5 rounded-md bg-[#4A6B82] px-1.5 py-0.5 text-[10px] font-bold text-white shadow whitespace-nowrap">
                {careeNickname}的家
              </span>
            </div>

            {/* Clickable Partner Pharmacy Pins */}
            {rankedPharmacies.map(({ pharmacy, meters, walkMinutes, coords }) => {
              const isSelected = activeEntry?.pharmacy.pharmacyId === pharmacy.pharmacyId;
              const shortName = pharmacy.name.split('（')[0];

              return (
                <button
                  key={pharmacy.pharmacyId}
                  type="button"
                  onClick={() => onSelectPharmacy(pharmacy.pharmacyId)}
                  style={{ left: `${coords.x}%`, top: `${coords.y}%` }}
                  aria-pressed={isSelected}
                  aria-label={`選擇 ${pharmacy.name}，距離約 ${meters} 公尺`}
                  className={`absolute -translate-x-1/2 -translate-y-full transition-all focus-visible:outline-2 focus-visible:outline-[#4A6B82] flex flex-col items-center group ${
                    isSelected ? 'z-30 scale-110' : 'z-20 hover:scale-105'
                  }`}
                >
                  <span
                    className={`mb-0.5 rounded-lg px-2 py-0.5 text-[10px] font-extrabold shadow-sm border whitespace-nowrap transition-colors ${
                      isSelected
                        ? 'bg-[#B5653B] text-white border-[#8C4E2B]'
                        : 'bg-[#FFFEFC]/95 text-[#24313C] border-[#D9D0C3] group-hover:bg-[#FBF1EB]'
                    }`}
                  >
                    {shortName} ·{' '}
                    {meters >= 1000 ? `${(meters / 1000).toFixed(1)}km` : `${meters}m`}
                  </span>
                  <span
                    className={`h-8 w-8 rounded-full flex items-center justify-center shadow-md border-2 transition-colors ${
                      isSelected
                        ? 'bg-[#B5653B] text-white border-white ring-4 ring-[#B5653B]/25'
                        : 'bg-[#FFFEFC] text-[#B5653B] border-[#B5653B]'
                    }`}
                  >
                    <Store className="h-4 w-4" />
                  </span>
                  {isSelected && (
                    <span className="sr-only">
                      已選取，步行約 {walkMinutes} 分鐘
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Map Zoom & Recenter Controls */}
          <div className="absolute right-2.5 bottom-3 z-30 flex flex-col rounded-xl border border-[#D4DCD6] bg-[#FFFEFC]/95 shadow-sm overflow-hidden">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(1.35, Number((z + 0.15).toFixed(2))))}
              aria-label="放大地圖"
              className="h-9 w-9 flex items-center justify-center text-[#3C4A56] hover:bg-[#F2F5F3] border-b border-[#E6ECE8]"
            >
              <Plus className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.9, Number((z - 0.15).toFixed(2))))}
              aria-label="縮小地圖"
              className="h-9 w-9 flex items-center justify-center text-[#3C4A56] hover:bg-[#F2F5F3] border-b border-[#E6ECE8]"
            >
              <Minus className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setZoom(1)}
              aria-label="重設檢視"
              className="h-9 w-9 flex items-center justify-center text-[#4A6B82] hover:bg-[#EDF3F7]"
            >
              <Crosshair className="h-4 w-4" />
            </button>
          </div>
        </div>
      ) : (
        /* Clean Compact List Mode */
        <div
          data-testid="pharmacy-list-viewport"
          className="divide-y divide-[#EFE9DD]"
        >
          {rankedPharmacies.map(({ pharmacy, meters, walkMinutes }) => {
            const isSelected = activeEntry?.pharmacy.pharmacyId === pharmacy.pharmacyId;
            return (
              <button
                key={`list-${pharmacy.pharmacyId}`}
                type="button"
                aria-pressed={isSelected}
                onClick={() => onSelectPharmacy(pharmacy.pharmacyId)}
                className={`w-full text-left px-4 py-3.5 min-h-[54px] flex items-center justify-between gap-3 transition-colors ${
                  isSelected
                    ? 'bg-[#FBF7F2]'
                    : 'bg-[#FFFEFC] hover:bg-[#FAF7F2]'
                }`}
              >
                <div className="min-w-0 space-y-0.5">
                  <p className="text-sm sm:text-base font-bold text-[#24313C] leading-snug break-words whitespace-normal">
                    {pharmacy.name}
                  </p>
                  <p className="text-xs sm:text-sm text-[#6B7682] tabular-nums">
                    距住家約{' '}
                    {meters >= 1000
                      ? `${(meters / 1000).toFixed(1)} 公里`
                      : `${meters} 公尺`}{' '}
                    · 步行約 {walkMinutes} 分鐘
                  </p>
                </div>
                {isSelected && (
                  <span className="h-7 w-7 rounded-full bg-[#B5653B]/15 text-[#B5653B] flex items-center justify-center shrink-0">
                    <Check className="h-4 w-4" />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
