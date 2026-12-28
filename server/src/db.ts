import { samples, type Resource } from './catalog.js';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { v4 as uuid } from 'uuid';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, '..', 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');

export type TimelineItem = { t: string; txt: string; cur?: boolean };

export type Order = {
  id: string;
  no: string;
  userId: string;
  service?: string;
  resourceId?: string;
  publishedId?: string;
  requestId?: string;
  photo?: string;
  priority?: boolean;
  route?: string;
  rating?: number;
  points?: number;
  hours?: number;
  amount?: number;
  cancelled?: boolean;
  cat: string;
  icon: string;
  title: string;
  type: string;
  status: 'wait' | 'doing' | 'ok';
  statusText: string;
  summary: string;
  time: string;
  detail: { rows: [string, string][]; timeline: TimelineItem[] };
  fields?: Record<string, string>;
};

export type ServiceItem = {
  key: string;
  name: string;
  icon: string;
  tag: string;
  enabled: boolean;
  featured: boolean;
  sort: number;
  prefix: string;
};

export type Cadre = { av: string; name: string; role: string; phone: string };
export type Grid = { name: string; lead: string; households: string };
export type Knowledge = {
  id: string;
  title: string;
  content: string;
  tags: string[];
  category: string;
};

export type Db = {
  resources: Resource[];
  config: Record<string, { route: string; extra: string }>;
  users: { id: string; name: string; phone: string; group: string }[];
  admins: { id: string; username: string; password: string }[];
  orders: Order[];
  services: ServiceItem[];
  village: {
    name: string;
    region: string;
    intro: string;
    address: string;
    hotline: string;
    hours: string;
    cadres: Cadre[];
    grids: Grid[];
    rulesHtml: string;
  };
  knowledge: Knowledge[];
  tokens: Record<string, string>;
};

const TZ = 'Asia/Shanghai';

function shanghaiParts(date = new Date()) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: TZ,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    })
      .formatToParts(date)
      .map((p) => [p.type, p.value]),
  );
  return parts;
}

function now() {
  const p = shanghaiParts();
  return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}`;
}

function seed(): Db {
  return {
    tokens: {},
    resources: samples(),
    config: {},
    users: [{ id: 'u1', name: '张大叔', phone: '138****1234', group: '老虎洞村 2组' }],
    admins: [],
    services: [
      {
        key: 'problem',
        name: '反映问题',
        icon: '📋',
        tag: 'FK 问题工单',
        enabled: true,
        featured: true,
        sort: 1,
        prefix: 'FK',
      },
      {
        key: 'repair',
        name: '设施报修',
        icon: '🔧',
        tag: 'BX 报修工单',
        enabled: true,
        featured: true,
        sort: 2,
        prefix: 'BX',
      },
      {
        key: 'sell',
        name: '卖农产品',
        icon: '🌾',
        tag: 'SP 上架审核',
        enabled: true,
        featured: true,
        sort: 3,
        prefix: 'SP',
      },
      {
        key: 'policy',
        name: '政策咨询',
        icon: '📖',
        tag: '知识问答',
        enabled: true,
        featured: true,
        sort: 4,
        prefix: 'YY',
      },
      {
        key: 'hall',
        name: '礼堂预约',
        icon: '🏛️',
        tag: 'LT 红白事预约',
        enabled: true,
        featured: true,
        sort: 5,
        prefix: 'LT',
      },
      {
        key: 'medical',
        name: '医疗挂号',
        icon: '🏥',
        tag: 'GH 挂号',
        enabled: true,
        featured: true,
        sort: 6,
        prefix: 'GH',
      },
      {
        key: 'village',
        name: '村务公开',
        icon: '🏘️',
        tag: '龙溪村',
        enabled: true,
        featured: true,
        sort: 7,
        prefix: '',
      },
      {
        key: 'skill',
        name: '技能咨询',
        icon: '🎓',
        tag: 'JN 技能咨询',
        enabled: true,
        featured: false,
        sort: 8,
        prefix: 'PX',
      },
      {
        key: 'health',
        name: '健康咨询',
        icon: '💊',
        tag: '健康导引',
        enabled: true,
        featured: false,
        sort: 9,
        prefix: '',
      },
      {
        key: 'job',
        name: '找活干',
        icon: '💼',
        tag: 'QZ 求职登记',
        enabled: true,
        featured: false,
        sort: 10,
        prefix: 'QZ',
      },
      {
        key: 'meal',
        name: '老年订餐',
        icon: '🍚',
        tag: 'DC 订餐单',
        enabled: true,
        featured: false,
        sort: 11,
        prefix: 'DC',
      },
      {
        key: 'help',
        name: '邻里互助',
        icon: '🤝',
        tag: 'HZ 互助需求',
        enabled: true,
        featured: false,
        sort: 12,
        prefix: 'HZ',
      },
    ],
    village: {
      name: '龙溪村',
      region: '浙江省湖州市 · 长兴县 · 小浦镇',
      intro:
        '龙溪村位于长兴县小浦镇，因龙溪穿村而过得名。全村辖 6 个村民小组，常住人口约 1200 人。',
      address: '龙溪路 88 号',
      hotline: '0572-60****88',
      hours: '周一至周五 8:30-17:00',
      cadres: [
        { av: '👨‍💼', name: '王建国', role: '村支书 · 兼村主任', phone: '138****1001' },
        { av: '👩‍💼', name: '李秀英', role: '副书记 · 分管民政', phone: '139****1002' },
        { av: '👨‍💼', name: '张强', role: '村委委员 · 分管综治', phone: '137****1003' },
        { av: '👩‍💼', name: '陈芳', role: '村委委员 · 分管财务', phone: '136****1004' },
        { av: '👨‍💼', name: '赵明', role: '村委委员 · 分管农业', phone: '135****1005' },
      ],
      grids: [
        { name: '1组（龙溪头）', lead: '王大哥', households: '42户' },
        { name: '2组（溪南）', lead: '李大姐', households: '38户' },
        { name: '3组（溪北）', lead: '张叔', households: '45户' },
        { name: '4组（山脚）', lead: '陈婶', households: '36户' },
        { name: '5组（新村）', lead: '赵哥', households: '40户' },
        { name: '6组（龙溪尾）', lead: '刘姐', households: '35户' },
      ],
      rulesHtml:
        '<b>一、环境卫生</b><br>房前屋后保持整洁，垃圾定点投放。<br><br><b>二、邻里和睦</b><br>互尊互让，矛盾先找网格长调解。<br><br><b>三、红白喜事</b><br>简办节约，使用文化礼堂需预约。<br><br><b>四、生态保护</b><br>保护龙溪水系，禁止电鱼毒鱼。<br><br><b>五、安全治理</b><br>发现安全隐患及时报告村委。',
    },
    knowledge: [
      {
        id: 'business',
        title: '创业示例 · 农产品小批量试销',
        category: 'guide',
        tags: ['创业案例', '创业方向', '创业顾问'],
        content:
          '示例：果农联合分级包装，先小规模接受预订，再按需求采收。可从技能咨询报名电商课，从政策咨询查询适用条件，困难可在邻里互助选择创业求助。',
      },
      {
        id: 'guide',
        category: 'guide',
        title: '创业与招商咨询',
        tags: ['创业案例', '厂房', '土地', '招商'],
        content:
          '可向村委申请对接闲置厂房、土地信息和创业导师。请准备项目介绍、用途、预算，具体资源以窗口核实为准。',
      },
      {
        id: 'helpdesk',
        category: 'contact',
        title: '生活便民指南',
        tags: ['法律', '电工', '班车', '公交', '健康驿站'],
        content: '请通过村务公开查询便民窗口和网格员联系方式，核对服务时间或请求转接。',
      },
      {
        id: 'notice',
        category: 'news',
        title: '演示站使用说明',
        tags: ['公告'],
        content: '本站用于体验服务流程，请使用虚构信息。提交不代表实际行政受理、医疗挂号或付款。',
      },
      {
        id: 'k1',
        title: '生态养殖补贴',
        category: 'policy',
        tags: ['补贴', '养鸡', '养殖'],
        content:
          '条件：生态散养、规模 30 只以上。标准：每只 5 元，最高补 500 只。到村委便民窗口办理。',
      },
      {
        id: 'k2',
        title: '板栗保存小知识',
        category: 'life',
        tags: ['板栗', '保存'],
        content: '阴凉通风摊开晾 2～3 天；装透气网袋冷藏可存 1～2 个月；勿密封塑料袋以防发霉。',
      },
      {
        id: 'k3',
        title: '节气与农事 · 小暑',
        category: 'life',
        tags: ['节气', '小暑', '农事'],
        content: '水稻分蘖期浅水灌溉；玉米大豆中耕除草；注意瓜果病虫害防治。',
      },
      {
        id: 'k4',
        title: '电商入门培训',
        category: 'skill',
        tags: ['电商', '培训', '直播'],
        content: '镇电商服务站免费入门班，含短视频与直播带货基础；可约村电商达人一对一辅导。',
      },
    ],
    orders: [],
  };
}
let cache: Db | null = null;

export function loadDb(): Db {
  if (cache) return structuredClone(cache);
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(DB_FILE)) {
    cache = seed();
    saveDb(cache);
    return structuredClone(cache);
  }
  cache = JSON.parse(fs.readFileSync(DB_FILE, 'utf-8')) as Db;
  cache.config ??= {};
  cache.resources ??= samples();
  cache.tokens = {};
  cache.admins = [];
  return structuredClone(cache);
}

export function saveDb(db: Db) {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(DB_FILE + '.tmp', JSON.stringify(db), { mode: 0o600 });
  fs.renameSync(DB_FILE + '.tmp', DB_FILE);
  cache = db;
}

export function genOrderNo(prefix: string) {
  const p = shanghaiParts();
  const stamp = `${p.year}${p.month}${p.day}`;
  const rand = String(BigInt('0x' + uuid().slice(0, 8))).padStart(10, '0');
  return `${prefix || 'XX'}${stamp}${rand}`;
}

export { now, uuid };

// Restrict read-only summaries to scalar fields. Never clone or return attachment bodies.
export function overviewRows() {
  const db = cache ?? loadDb();
  return db.orders.map(({ time, userId, title, cancelled, status, service, amount }) => ({
    time,
    userId,
    title,
    cancelled,
    status,
    service,
    amount,
  }));
}
