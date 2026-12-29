import type { Express, Request, Response, NextFunction } from 'express';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { overviewRows, loadDb, saveDb, uuid, genOrderNo, now, type Db, type Order } from './db.js';
import { forms, isDay, localDay, validate, type Resource } from './catalog.js';
const sessions = new Map<string, number>();
const failures = new Map<string, number[]>();
const hash = (x: string) => createHash('sha256').update(x).digest();
const token = (req: Request) => req.headers.authorization?.replace(/^Bearer /, '') || '';
function admin(req: Request, res: Response, next: NextFunction) {
  if ((sessions.get(token(req)) || 0) <= Date.now())
    return res.status(401).json({ error: '请重新登录' });
  next();
}
const fail = (res: Response, error: string, code = 400) => res.status(code).json({ error });
const valid = (v: unknown, n = 240): v is string =>
  typeof v === 'string' && !!v.trim() && v.length <= n;
const mine = (db: Db, res: Response) => db.orders.filter((o) => o.userId === res.locals.uid);
const balance = (os: Order[]) => os.reduce((n, o) => n + (o.points || 0), 0);
function catalog(db: Db) {
  const list = Object.entries(forms).filter(
    ([k]) => !db.services.some((s) => s.key === k && !s.enabled),
  );
  return Object.fromEntries(
    list.map(([k, f]) => {
      const custom = db.config[k];
      return [
        k,
        {
          ...f,
          route: custom?.route || f.route,
          fields: custom?.extra ? [...f.fields, custom.extra] : f.fields,
        },
      ];
    }),
  );
}
function visible(r: Resource) {
  return r.active && (!r.date || r.date >= localDay());
}
function release(db: Db, o: Order) {
  const r = db.resources.find((x) => x.id === o.resourceId);
  if (r) r.capacity += Number(o.fields?.数量 || 1);
  o.points = 0;
  o.cancelled = true;
  o.status = 'ok';
}
function log(o: Order, txt: string) {
  o.detail.timeline.forEach((t) => (t.cur = false));
  o.detail.timeline.push({ t: now(), txt, cur: true });
}
function create(req: Request, res: Response) {
  const db = loadDb();
  const { key, requestId, answers, resourceId, photo, confirm, revision } = req.body || {};
  const own = mine(db, res);
  if (!valid(requestId, 80) || confirm !== true || !valid(key, 30))
    return fail(res, '请先核对并确认提交');
  const previous = own.find((o) => o.requestId === requestId);
  if (previous) return res.json(previous);
  const all = catalog(db);
  if (!Object.hasOwn(all, key)) return fail(res, '该服务暂不可用', 409);
  const f = all[key];
  let fields;
  try {
    fields = validate(f, answers);
  } catch (e) {
    return fail(res, (e as Error).message);
  }
  if (
    photo &&
    (!valid(photo, 750000) || !/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/.test(photo))
  )
    return fail(res, '图片格式或大小错误');
  if (fields.反馈方式 === '实名' && !/^1\d{10}$/.test(answers.联系电话 || ''))
    return fail(res, '请填写手机号');
  if (fields.反馈方式 === '实名') fields.联系电话 = String(answers.联系电话);
  const publicListing =
    key === 'sell'
      ? [fields.商品名称, fields.规格]
      : key === 'help'
        ? [fields.公开标题, fields.公开说明]
        : key === 'landlord' && fields.登记类型 === '房源发布'
          ? [fields.房屋位置, fields.租约说明]
          : [];
  if (
    publicListing.length &&
    (publicListing[0].length > 80 || publicListing.some((t) => /\d{7,}/.test(t)))
  )
    return fail(res, '公开标题限80字，请勿公开个人号码');
  const rows = Object.entries(fields);
  const resource = f.resource
    ? db.resources.find((x) => x.id === resourceId && x.key === key && visible(x))
    : undefined;
  const count = Number(fields.数量 || 1);
  if (f.resource && (!resource || resource.capacity < count))
    return fail(res, '资源已失效或余量不足', 409);
  if (
    resource &&
    revision !==
      JSON.stringify([
        resource.title,
        resource.date,
        resource.description,
        resource.price,
        resource.points,
      ])
  )
    return fail(res, '内容已更新，请重新选择', 409);
  if (
    resource &&
    own.some((o) => o.resourceId === resource.id && !o.cancelled) &&
    !['meal', 'buy', 'redeem'].includes(key)
  )
    return fail(res, '已登记，请勿重复提交', 409);
  if (key === 'redeem' && resource && balance(own) < resource.points)
    return fail(res, '积分不足', 409);
  if (own.filter((o) => o.status !== 'ok').length >= 50) return fail(res, '待处理事项过多', 429);
  if (resource) {
    resource.capacity -= count;
    rows.unshift(['资源', [resource.date, resource.title].join(' ').trim()]);
  }
  const amount = (Math.round((resource?.price || 0) * 100) * count) / 100;
  if (amount) rows.push(['线下结算', amount + ' 元']);
  const ts = now();
  const order: Order = {
    id: uuid(),
    no: genOrderNo(f.prefix),
    userId: res.locals.uid,
    service: key,
    resourceId: resource?.id,
    requestId,
    cat: ['problem', 'repair', 'idea'].includes(key)
      ? 'feedback'
      : key === 'sell'
        ? 'product'
        : resource
          ? 'book'
          : 'other',
    icon: db.services.find((x) => x.key === key)?.icon || '📋',
    title: f.name,
    type: resource?.title || f.name,
    route: f.route,
    status: 'wait',
    statusText: '待受理',
    summary: rows
      .slice(0, 2)
      .map((a) => a[1])
      .join(' · '),
    time: ts,
    priority: /安全隐患|触电|塌方|漏电|火灾|紧急/.test(JSON.stringify(fields)),
    fields,
    photo: photo || undefined,
    amount,
    points: key === 'redeem' ? -(resource?.points || 0) : 0,
    detail: { rows, timeline: [{ t: ts, txt: '提交申请 · ' + f.route, cur: true }] },
  };
  db.orders.unshift(order);
  saveDb(db);
  res.status(201).json(order);
}
export function validAdminPassword(value: string) {
  const types = [/[0-9]/, /[A-Z]/, /[a-z]/, /[\p{P}\p{S}]/u];
  return Array.from(value).length >= 8 && types.filter((type) => type.test(value)).length >= 2;
}

export function register(app: Express) {
  app.use('/api', (req, res, next) => {
    const id = req.get('X-Resident');
    if (id && /^[a-f0-9-]{36}$/.test(id)) res.locals.uid = hash(id).toString('hex');
    if (!res.locals.uid) res.locals.uid = uuid();
    if (
      /^\/(orders|me)(\/|$)/i.test(req.path) &&
      res.locals.uid.length !== 64 &&
      req.method !== 'PATCH'
    )
      return fail(res, '需要本机身份', 403);
    next();
  });
  app.post('/api/admin/login', (req, res) => {
    const password = process.env.ADMIN_PASSWORD;
    if (!password || !validAdminPassword(password)) return fail(res, '管理员未配置，请联系部署负责人', 503);
    const ip = req.ip || 'unknown',
      stamp = Date.now();
    const recent = (failures.get(ip) || []).filter((t) => t > stamp - 60000);
    if (recent.length >= 8) return fail(res, '请稍后重试', 429);
    if (
      req.body?.username !== 'admin' ||
      typeof req.body.password !== 'string' ||
      !timingSafeEqual(hash(req.body.password), hash(password))
    ) {
      failures.set(ip, [...recent, stamp]);
      return fail(res, '账号或密码错误', 401);
    }
    failures.delete(ip);
    for (const [id, end] of sessions) if (end <= stamp) sessions.delete(id);
    const id = randomBytes(32).toString('hex');
    sessions.set(id, stamp + 8 * 3600000);
    res.json({ username: 'admin', token: id });
  });
  app.use('/api/admin', admin);
  app.post('/api/admin/logout', (req, res) => {
    sessions.delete(token(req));
    res.json({ ok: true });
  });
  app.get('/api/me', (_, res) => {
    const db = loadDb(),
      os = mine(db, res);
    const hours = os.reduce((n, o) => n + (o.hours || 0), 0);
    res.json({
      name: '本机村民',
      group: db.village.name,
      phone: '积分 ' + balance(os) + ' · 志愿 ' + hours + ' 小时',
      points: balance(os),
      hours,
    });
  });
  app.get('/api/services', (_, res) =>
    res.json(
      loadDb()
        .services.filter((s) => s.enabled)
        .sort((a, b) => a.sort - b.sort),
    ),
  );
  app.get('/api/catalog', (_, res) => {
    const db = loadDb();
    res.json({
      forms: catalog(db),
      addressEnabled: Boolean(process.env.BAIDU_MAP_AK?.trim()),
      resources: db.resources.filter(visible).map(({ owner, ...item }) => item),
      vision: !!process.env.AI_URL && !!process.env.AI_KEY && !!process.env.AI_MODEL,
    });
  });
  app.get('/api/village', (_, res) => res.json(loadDb().village));
  app.get('/api/knowledge', (req, res) => {
    const q = String(req.query.q || '').trim();
    res.json(
      loadDb().knowledge.filter(
        (k) =>
          !q ||
          k.title.includes(q) ||
          k.content.includes(q) ||
          q.includes(k.title) ||
          k.tags.some((t) => q.includes(t) || t.includes(q)),
      ),
    );
  });
  app.get('/api/orders', (req, res) =>
    res.json(
      mine(loadDb(), res).filter(
        (o) => !req.query.cat || req.query.cat === 'all' || req.query.cat === o.cat,
      ),
    ),
  );
  app.get('/api/orders/:id', (req, res) => {
    const o = mine(loadDb(), res).find((o) => o.id === req.params.id || o.no === req.params.id);
    return o ? res.json(o) : fail(res, '找不到工单', 404);
  });
  app.post('/api/orders', create);
  app.post('/api/orders/:id/action', (req, res) => {
    const db = loadDb(),
      o = mine(db, res).find((o) => o.id === req.params.id);
    if (!o) return fail(res, '找不到工单', 404);
    const { action, rating } = req.body || {};
    if (action === 'cancel' && o.status === 'wait') {
      release(db, o);
      o.statusText = '已撤回';
      log(o, '村民撤回');
    } else if (
      action === 'rate' &&
      o.status === 'ok' &&
      !o.cancelled &&
      !o.rating &&
      [1, 2, 3, 4, 5].includes(rating)
    ) {
      o.rating = rating;
      log(o, '村民评价 ' + rating + ' 星');
    } else return fail(res, '当前状态不允许操作', 409);
    saveDb(db);
    res.json(o);
  });
  app.get('/api/admin/overview', (_, res) => {
    const day = localDay(),
      orders = overviewRows();
    const counts = new Map<string, number>();
    let wait = 0,
      doing = 0,
      ok = 0,
      cancelled = 0,
      amount = 0;
    const devices = new Set<string>();
    for (const o of orders) {
      if (o.time.startsWith(day)) devices.add(o.userId);
      counts.set(o.title, (counts.get(o.title) || 0) + 1);
      if (o.cancelled) cancelled++;
      else if (o.status === 'wait') wait++;
      else if (o.status === 'doing') doing++;
      else {
        ok++;
        if (o.service === 'buy') amount += o.amount || 0;
      }
    }
    res.json({
      today: devices.size,
      wait,
      doing,
      ok,
      cancelled,
      amount,
      total: orders.length,
      counts: Array.from(counts),
    });
  });
  app.get('/api/admin/metrics', (_, res) => {
    const rows = loadDb().orders.filter((o) => o.time.startsWith(localDay()));
    res.json({ today: new Set(rows.map((o) => o.userId)).size });
  });
  app.get('/api/admin/orders', (_, res) =>
    res.json(
      loadDb()
        .orders.sort((a, b) => Number(!!b.priority) - Number(!!a.priority))
        .map(({ requestId, userId, ...o }) => o),
    ),
  );
  app.patch('/api/orders/:id', admin, (req, res) => {
    const db = loadDb(),
      o = db.orders.find((o) => o.id === req.params.id);
    if (!o) return fail(res, '找不到工单', 404);
    const { status, note, hours } = req.body || {};
    if (!valid(note, 500)) return fail(res, '请填写办理意见');
    if (o.status === 'ok') return fail(res, '工单已结束', 409);
    if (status === 'reject') {
      release(db, o);
      o.statusText = '已退回';
    } else if (o.status === 'wait' && status === 'doing') {
      o.status = 'doing';
      o.statusText = '处理中';
    } else if (o.status === 'doing' && status === 'ok') {
      o.status = 'ok';
      o.statusText = '已完成';
      const r = db.resources.find((x) => x.id === o.resourceId);
      if (o.service === 'volunteer') {
        if (!Number.isInteger(hours) || hours < 1 || hours > 24) return fail(res, '请核实志愿时长');
        o.hours = hours;
      }
      if (r && ['volunteer', 'event', 'skill'].includes(r.key)) o.points = r.points;
      if (o.fields?.类型 === '好人好事') o.points = 1;
      if (o.service === 'skill') o.detail.rows.push(['培训记录编号', 'PX-' + o.no]);
      if (r?.owner && o.fields && ['buy', 'assist', 'rent'].includes(r.key)) {
        const original = db.orders.find((x) => x.publishedId === r.id && x.userId === r.owner);
        const text = o.fields.给卖家的留言 || o.fields.留言 || '有看房需求，请联系村委';
        if (original) log(original, '收到回应 · ' + text.replace(/\d{7,}/g, '[号码已隐藏]'));
      }
      if (
        o.fields &&
        (['sell', 'help'].includes(o.service || '') ||
          (o.service === 'landlord' && o.fields.登记类型 === '房源发布'))
      ) {
        const f = o.fields,
          sell = o.service === 'sell',
          rent = o.service === 'landlord';
        o.publishedId = uuid();
        db.resources.unshift({
          id: o.publishedId,
          owner: o.userId,
          key: rent ? 'rent' : sell ? 'buy' : 'assist',
          date: '',
          active: true,
          title: rent ? f.房屋位置 : sell ? f.商品名称 : f.公开标题,
          description: rent ? f.租约说明 : sell ? f.规格 : f.公开说明,
          capacity: sell ? Number(f.数量) : 1,
          price: sell ? Number(f['单价（元）']) : 0,
          points: 0,
        });
        o.statusText = '审核通过并发布';
      }
    } else return fail(res, '请先受理，不能重复办理', 409);
    log(o, o.statusText + ' · ' + note);
    saveDb(db);
    res.json({ ok: true });
  });
  app.get('/api/admin/services', (_, res) => {
    const db = loadDb();
    res.json(
      db.services.map((s) => ({
        ...s,
        ...db.config[s.key],
        route: db.config[s.key]?.route || forms[s.key]?.route,
      })),
    );
  });
  app.patch('/api/admin/services/:key', (req, res) => {
    const db = loadDb(),
      s = db.services.find((s) => s.key === req.params.key);
    if (!s) return fail(res, '服务不存在', 404);
    const { enabled, featured, route, extra, sort } = req.body || {};
    if (typeof enabled === 'boolean') s.enabled = enabled;
    if (typeof featured === 'boolean') s.featured = featured;
    if (Number.isInteger(sort) && sort >= 0) s.sort = sort;
    if (route !== undefined) {
      if (
        !valid(route, 30) ||
        typeof extra !== 'string' ||
        extra.length > 16 ||
        (extra && !/^[\u4e00-\u9fa5]+$/.test(extra)) ||
        (extra &&
          [...forms[s.key].fields, '补充说明', '数量', '年龄', '桌数', '联系电话', '反馈方式', '资源'].includes(
            extra,
          ))
      )
        return fail(res, '请检查岗位和附加字段');
      db.config[s.key] = { route, extra };
    }
    saveDb(db);
    res.json(s);
  });
  app.get('/api/admin/resources', (_, res) =>
    res.json(loadDb().resources.map(({ owner, ...r }) => r)),
  );
  app.post('/api/admin/resources', (req, res) => {
    const db = loadDb(),
      { key, title, description, capacity, date, points, price, id, active } = req.body || {};
    if (
      typeof key !== 'string' ||
      !Object.hasOwn(forms, key) ||
      !forms[key].resource ||
      !valid(title, 80) ||
      !valid(description, 500) ||
      typeof date !== 'string' ||
      (date && !isDay(date)) ||
      typeof active !== 'boolean' ||
      ![points, capacity].every((n) => Number.isInteger(n) && n >= 0 && n <= 100000) ||
      !Number.isFinite(price) ||
      price < 0 ||
      price > 999999 ||
      (key === 'redeem' && !points)
    )
      return fail(res, '请检查资源、日期、库存和积分');
    const old = db.resources.find((x) => x.id === id);
    if (id && (!old || old.key !== key)) return fail(res, '请重新加载', 409);
    if (
      old &&
      db.orders.some((o) => o.resourceId === id && o.status !== 'ok') &&
      (old.capacity !== capacity ||
        old.points !== points ||
        old.date !== date ||
        old.title !== title ||
        old.price !== price)
    )
      return fail(res, '有在办申请，只能修改说明或下架', 409);
    const item: Resource = {
      id: old?.id || uuid(),
      key,
      title,
      description,
      capacity,
      date,
      points,
      price,
      active,
    };
    if (old) Object.assign(old, item);
    else db.resources.unshift(item);
    saveDb(db);
    res.json(item);
  });
  app.put('/api/admin/village', (req, res) => {
    const db = loadDb(),
      v = req.body;
    if (
      !v ||
      !['name', 'intro', 'rulesHtml', 'region', 'hours', 'address', 'hotline'].every((k) =>
        valid(v[k], 5000),
      ) ||
      !Array.isArray(v.cadres) ||
      !Array.isArray(v.grids) ||
      !v.cadres.every(
        (c: any) => valid(c?.name) && valid(c.role) && valid(c.phone) && valid(c.av),
      ) ||
      !v.grids.every((g: any) => valid(g?.name) && valid(g.lead) && valid(g.households))
    )
      return fail(res, '村务字段不完整');
    db.village = v;
    saveDb(db);
    res.json(v);
  });
  app.get('/api/admin/knowledge', (_, res) => res.json(loadDb().knowledge));
  app.post('/api/admin/knowledge', (req, res) => {
    const db = loadDb(),
      { id, title, content, tags, category } = req.body || {};
    if (
      !valid(title, 120) ||
      !valid(content, 20000) ||
      !valid(category, 40) ||
      !Array.isArray(tags) ||
      !tags.every((t) => valid(t, 40))
    )
      return fail(res, '条目格式错误');
    const k = { id: id || uuid(), title, content, tags, category };
    const i = db.knowledge.findIndex((x) => x.id === id);
    if (id && i < 0) return fail(res, '条目不存在', 404);
    if (id) db.knowledge[i] = k;
    else db.knowledge.unshift(k);
    saveDb(db);
    res.status(id ? 200 : 201).json(k);
  });
  app.delete('/api/admin/knowledge/:id', (req, res) => {
    const db = loadDb();
    const i = db.knowledge.findIndex((x) => x.id === req.params.id);
    if (i < 0) return fail(res, '条目不存在', 404);
    db.knowledge.splice(i, 1);
    saveDb(db);
    res.json({ ok: true });
  });
}
