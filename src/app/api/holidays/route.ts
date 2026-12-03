import { NextResponse } from 'next/server';
import { getColombianHolidaysMap } from '@/lib/colombian-holidays';

interface NagerHolidayItem {
  date: string; // YYYY-MM-DD
  localName: string;
  name: string;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const yearsParam = searchParams.get('years') || searchParams.get('year');
  const currentYear = new Date().getFullYear();

  const years = (yearsParam ? yearsParam.split(',') : [String(currentYear), String(currentYear + 1)])
    .map((y) => Number(y.trim()))
    .filter((y) => Number.isInteger(y) && y >= 2020 && y <= 2050);

  const uniqueYears = Array.from(new Set(years.length > 0 ? years : [currentYear]));

  const holidaysByDate: Record<string, string> = {};
  let usedExternalApi = false;

  await Promise.all(
    uniqueYears.map(async (year) => {
      try {
        const res = await fetch(`https://date.nager.at/api/v3/PublicHolidays/${year}/CO`, {
          signal: AbortSignal.timeout(3000),
          next: { revalidate: 86400 },
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as NagerHolidayItem[];
        if (!Array.isArray(data) || data.length === 0) throw new Error('Empty API response');

        for (const item of data) {
          if (item.date && item.localName) {
            holidaysByDate[item.date] = item.localName;
          }
        }
        usedExternalApi = true;
      } catch {
        // Respaldo automático sin conexión: motor local Ley Emiliani
        const localMap = getColombianHolidaysMap(year);
        for (const [dateKey, name] of localMap.entries()) {
          holidaysByDate[dateKey] = name;
        }
      }
    })
  );

  return NextResponse.json({
    country: 'CO',
    years: uniqueYears,
    source: usedExternalApi ? 'nager-api' : 'local-emiliani',
    holidays: holidaysByDate,
  });
}
