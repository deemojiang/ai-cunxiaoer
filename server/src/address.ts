import type { Express } from 'express';

export function registerAddress(app: Express) {
  let windowStart = Date.now(),
    used = 0;
  app.post('/api/address', async (req, res) => {
    const { lat, lon, consent } = req.body ?? {};
    if (
      consent !== true ||
      !Number.isFinite(lat) ||
      !Number.isFinite(lon) ||
      Math.abs(lat) > 90 ||
      Math.abs(lon) > 180
    )
      return res.status(400).json({ error: '位置不可用，请手动填写地址' });
    const ak = process.env.BAIDU_MAP_AK?.trim();
    if (!ak) return res.status(503).json({ error: '地址服务尚未配置，请手动输入街道和附近地标' });
    if (Date.now() - windowStart >= 60000) {
      windowStart = Date.now();
      used = 0;
    }
    if (++used > 60) return res.status(429).json({ error: '定位服务繁忙，请手动填写' });
    try {
      const params = new URLSearchParams({
        location: lat.toFixed(6) + ',' + lon.toFixed(6),
        coordtype: 'wgs84ll',
        output: 'json',
        ak,
      });
      const r = await fetch('https://api.map.baidu.com/reverse_geocoding/v3/?' + params, {
        redirect: 'error',
        signal: AbortSignal.timeout(5500),
      });
      if (!r.ok) throw Error();
      const data = (await r.json()) as {
        status: number;
        result?: { formatted_address?: string; addressComponent?: Record<string, string> };
      };
      if (data.status !== 0) throw Error();
      const part = data.result?.addressComponent;
      const address =
        data.result?.formatted_address?.trim() ||
        [part?.province, part?.city, part?.district, part?.town, part?.street, part?.street_number]
          .filter(Boolean)
          .join('');
      if (!address || address.length > 240 || /^[\d.,\s-]+$/.test(address)) throw Error();
      res.json({ address, street: !!part?.street });
    } catch {
      res.status(502).json({ error: '暂时无法识别街道，请手动填写位置或稍后重试' });
    }
  });
}
