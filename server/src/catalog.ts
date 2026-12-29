// All inputs and choices are shared with the client via /api/catalog.
export type Resource = {
  id: string;
  key: string;
  title: string;
  description: string;
  capacity: number;
  points: number;
  price: number;
  date: string;
  active: boolean;
  owner?: string;
};
export type Form = {
  name: string;
  prefix: string;
  fields: string[];
  choices: Record<string, string[]>;
  resource?: boolean;
  route: string;
};
const contact = '联系电话';
function form(
  name: string,
  prefix: string,
  fields: string[],
  choices: Form['choices'] = {},
  resource = false,
  route = '村委便民岗',
): Form {
  return { name, prefix, fields, choices, resource, route };
}
const qty = '数量';
export const forms: Record<string, Form> = {
  problem: form(
    '反映问题',
    'FK',
    ['问题类型', '位置', '情况说明', '反馈方式'],
    {
      问题类型: ['环境卫生', '道路破损', '噪音扰民', '违建举报', '邻里纠纷', '安全隐患', '其他'],
      反馈方式: ['匿名', '实名'],
    },
    false,
    '网格员',
  ),
  repair: form(
    '设施报修',
    'BX',
    ['设施', '位置', '故障描述', '反馈方式'],
    { 设施: ['路灯', '健身器材', '监控', '垃圾桶', '水管', '其他'], 反馈方式: ['匿名','实名'] },
    false,
    '维修岗',
  ),
  sell: form(
    '卖农产品',
    'SP',
    ['商品名称', '规格', qty, '单价（元）', contact],
    {},
    false,
    '商品审核岗',
  ),
  policy: form('政策咨询', 'YY', ['咨询事项', '希望办理日期', contact]),
  skill: form('技能咨询', 'PX', ['姓名', contact], {}, true),
  medical: form('医疗挂号', 'GH', ['就诊人', contact], {}, true, '卫生服务协调岗'),
  health: form('健康咨询', 'JK', ['需要协助的事项', contact]),
  village: form('村务公开', 'CW', ['联系对象', '预约事由', contact]),
  job: form(
    '找活干',
    'QZ',
    ['姓名', '年龄', '技能及经验', '简历授权', contact],
    { 简历授权: ['仅村委可见', '同意村委转交招聘单位'] },
    true,
  ),
  meal: form(
    '老年订餐',
    'DC',
    [qty, '取餐方式', '取餐人及地址', contact],
    { 取餐方式: ['到店自取', '申请送餐'] },
    true,
  ),
  help: form('邻里互助', 'HZ', ['互助类型', '公开标题', '公开说明', contact], {
    互助类型: ['闲置交换', '邻里求助', '创业求助'],
  }),
  hall: form(
    '礼堂预约',
    'LT',
    ['宴席类型', '桌数', '套餐调整', contact],
    { 宴席类型: ['喜宴', '白事', '其他'] },
    true,
  ),
  manual: form('转人工', 'RG', ['留言', contact]),
  idea: form('建议表扬', 'JY', ['类型', '内容'], {
    类型: ['金点子', '活动建议', '好人好事', '游客投诉'],
  }),
  buy: form(
    '村民商城',
    'DD',
    [qty, '领取方式', '给卖家的留言', contact],
    { 领取方式: ['现场领取', '联系协商'] },
    true,
  ),
  assist: form('邻里响应', 'HY', ['留言', contact], {}, true),
  event: form('村庄活动', 'HD', ['报名人', contact], {}, true),
  volunteer: form('志愿服务', 'ZY', ['报名人', contact], {}, true),
  sport: form('场地预约', 'CD', ['使用说明', contact], {}, true),
  redeem: form('积分兑换', 'DH', ['领取人', contact], {}, true),
  rent: form('出租房查询', 'ZF', ['租赁需求', contact], {}, true),
  landlord: form('房东服务', 'FD', ['登记类型', '房屋位置', '租约说明', contact], {
    登记类型: ['房源发布', '租客登记', '租约变更', '退租申请'],
  }),
  visitor: form('游客服务', 'LY', ['游玩偏好', contact], {}, true),
};
export const localDay = (offset = 0) =>
  new Date(Date.now() + 28800000 + offset * 86400000).toISOString().slice(0, 10);
export function samples() {
  const items: Resource[] = [];
  function add(
    key: string,
    title: string,
    description: string,
    capacity: number,
    points = 0,
    day = -1,
    price = 0,
  ) {
    items.push({
      id: 'sample-' + items.length,
      key,
      title,
      description,
      capacity,
      points,
      price,
      date: day < 0 ? '' : localDay(day),
      active: true,
    });
  }
  add('skill', '电商入门班', '村文化中心 · 直播与商品拍摄，报名后由村委通知。', 20, 0, 14);
  add('skill', '种植技术交流', '农技站 · 果树养护', 15, 0, 7);
  add('job', '果园采摘员', '农场短工，按日结算，需现场协商。', 6);
  add('job', '电商助理', '合作社 · 直播、客服和打包', 2);
  add('event', '村晚与亲子研学', '文化礼堂 14:00 · 报名登记', 60, 2, 7);
  add('volunteer', '河道清洁志愿活动', '村口 09:00 集合 · 服务时长由管理员确认', 12, 5, 5);
  add('redeem', '环保购物袋', '便民窗口核销，按件兑换', 30, 5);
  add('rent', '村南两居室', '租金面议，可申请看房，租客登记请联系房东及村委。', 1);
  add(
    'visitor',
    '古桥与茶山半日游',
    '村口停车场 → 古桥 → 茶园 → 农家餐厅。民宿和停车余位请先向村委确认。',
    10,
  );
  add('buy', '当季特产 · 板栗', '合作社示例 · 500 克/袋，线下结算', 15, 0, -1, 16);
  add('buy', '手工艺 · 绣娘作品展', '示例刺绣香囊，村集市自提。', 6, 0, -1, 25);
  add('assist', '借用手推车', '邻里互助 · 有空闲推车的邻居可留言。', 1);
  for (let i = 0; i < 2; i++)
    for (const t of ['午餐', '晚餐'])
      add(
        'meal',
        t + ' · 时蔬、豆腐、米饭',
        '食堂示例菜单 · 如有忌口请先和食堂确认。',
        50,
        0,
        i,
        10,
      );
  for (let i = 1; i <= 7; i++) {
    for (const t of ['午场', '晚场'])
      add(
        'hall',
        '文化礼堂 · ' + t,
        '主厨甲 400 元、帮厨乙 200 元随场预留。喜宴 10 道 800 元/桌，白事 8 道 600 元/桌，换菜或增减道数请写入套餐调整，最终以村委确认为准。',
        1,
        0,
        i,
      );
    add('sport', '篮球场 15:00–16:00', '村活动中心', 1, 0, i);
    for (const t of ['全科 09:00', '内科 10:30'])
      add('medical', t, '示例排期 · 仅向村委登记意向，不占用医院号源', 4, 0, i);
  }
  return items;
}
export function validate(form: Form, raw: Record<string, unknown>) {
  const fields: Record<string, string> = {};
  const required = form.fields.flatMap(k =>
    form.choices[k]?.includes('其他') && raw?.[k] === '其他' ? [k, '补充说明'] : [k],
  );
  if (required.includes('反馈方式') && raw?.反馈方式 === '实名') required.push(contact);
  for (const k of required) {
    const v = typeof raw?.[k] === 'string' ? (raw[k] as string).trim() : '';
    if (!v || v.length > 240 || (form.choices[k] && !form.choices[k].includes(v)))
      throw Error('请核对' + k);
    if (k === contact && !/^(1\d{10}|0\d{2,3}-?\d{7,8})$/.test(v))
      throw Error('请填写正确联系电话');
    if (
      ['数量', '桌数', '年龄'].includes(k) &&
      (!/^[1-9]\d{0,3}$/.test(v) || (k === '年龄' && +v > 120))
    )
      throw Error(k + '超出范围');
    if (k === '单价（元）' && (!/^\d{1,6}(\.\d{1,2})?$/.test(v) || +v <= 0))
      throw Error('单价无效');
    if (k === '希望办理日期' && (!isDay(v) || v < localDay()))
      throw Error('请填写今天或之后的日期 YYYY-MM-DD');
    if (/赌博招募|出售毒品|代办假证/.test(v)) throw Error('信息包含禁止发布的内容');
    fields[k] = v;
  }
  return fields;
}
export function isDay(d: string) {
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(d) &&
    Number.isFinite(Date.parse(d)) &&
    new Date(d).toISOString().startsWith(d)
  );
}
