import type { Express } from 'express';
type Reading = {
  temperature_2m: number;
  relative_humidity_2m: number;
  weather_code: number;
  wind_speed_10m: number;
  wind_direction_10m: number;
  time: string;
};
type Forecast = {
  current: Reading;
  source: string;
  daily: { temperature_2m_max: number | null; temperature_2m_min: number | null };
};
const cache = new Map<string, { value: Forecast; until: number }>();
const ongoing = new Map<string, Promise<Forecast>>();
function checked(data: Forecast) {
  const c = data.current;
  if (
    !c ||
    ![
      c.temperature_2m,
      c.relative_humidity_2m,
      c.weather_code,
      c.wind_speed_10m,
      c.wind_direction_10m,
    ].every(Number.isFinite)
  )
    throw Error('天气数据不完整');
  return data;
}
async function forecast(lat: number, lon: number): Promise<Forecast> {
  try {
    const params = new URLSearchParams({
      latitude: String(lat),
      longitude: String(lon),
      current: 'temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m,wind_direction_10m',
      daily: 'temperature_2m_max,temperature_2m_min',
      timezone: 'Asia/Shanghai',
      forecast_days: '1',
    });
    const r = await fetch('https://api.open-meteo.com/v1/forecast?' + params, {
      signal: AbortSignal.timeout(3500),
    });
    if (!r.ok) throw Error(String(r.status));
    const v = (await r.json()) as { current: Reading; daily?: Record<string, number[]> };
    return checked({
      current: v.current,
      source: 'Open-Meteo',
      daily: {
        temperature_2m_max: v.daily?.temperature_2m_max?.[0] ?? null,
        temperature_2m_min: v.daily?.temperature_2m_min?.[0] ?? null,
      },
    });
  } catch (e) {
    console.warn('Open-Meteo', e instanceof Error ? e.message : 'unavailable');
  }
  const r = await fetch(
    'https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=' + lat + '&lon=' + lon,
    {
      signal: AbortSignal.timeout(4500),
      headers: { 'User-Agent': 'Cunxiaoer/1.0 https://github.com/deemojiang/ai-cunxiaoer' },
    },
  );
  if (!r.ok) throw Error(String(r.status));
  const data = (await r.json()) as {
    properties: {
      timeseries: {
        time: string;
        data: {
          instant: { details: Record<string, number> };
          next_1_hours?: { summary: { symbol_code: string } };
        };
      }[];
    };
  };
  const row = data.properties.timeseries[0],
    c = row.data.instant.details;
  const type = row.data.next_1_hours?.summary.symbol_code || '';
  const code = type.includes('thunder')
    ? 95
    : type.includes('snow')
      ? 71
      : type.includes('sleet')
        ? 61
        : type.includes('rain')
          ? 61
          : type.includes('fog')
            ? 45
            : type.includes('partlycloudy')
              ? 2
              : type.includes('cloudy')
                ? 3
                : type.includes('fair')
                  ? 1
                  : type.includes('clearsky')
                    ? 0
                    : -1;
  return checked({
    source: 'MET Norway · 小时预报',
    current: {
      temperature_2m: c.air_temperature,
      relative_humidity_2m: c.relative_humidity,
      weather_code: code,
      wind_speed_10m: c.wind_speed * 3.6,
      wind_direction_10m: c.wind_from_direction,
      time: row.time,
    },
    daily: { temperature_2m_max: null, temperature_2m_min: null },
  });
}
export function weather(app: Express) {
  app.get('/api/weather', async (req, res) => {
    const lat = Number(Number(req.query.lat ?? 31.026).toFixed(2)),
      lon = Number(Number(req.query.lon ?? 119.91).toFixed(2));
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180)
      return res.status(400).json({ error: '位置不正确' });
    const key = lat + ',' + lon,
      name = String(req.query.name || '长兴').slice(0, 50);
    const hit = cache.get(key);
    if (hit && hit.until > Date.now()) return res.json({ ...hit.value, lat, lon, name });
    try {
      let task = ongoing.get(key);
      if (!task) {
        task = forecast(lat, lon)
          .then((value) => {
            if (cache.size >= 256) cache.delete(cache.keys().next().value!);
            cache.set(key, { value, until: Date.now() + 600000 });
            return value;
          })
          .finally(() => ongoing.delete(key));
        ongoing.set(key, task);
      }
      res.json({ ...(await task), lat, lon, name });
    } catch (e) {
      console.warn('MET Norway', e instanceof Error ? e.message : 'unavailable');
      res.status(502).json({ error: '天气服务暂不可用，请稍后重试' });
    }
  });
}
