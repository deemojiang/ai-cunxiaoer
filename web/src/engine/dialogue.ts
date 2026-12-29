export type Slots = Record<string,string>;

export function cartIntent(q:string) {
  if(!/手推车|小推车/.test(q))return '';
  if(/借给|借出|我有|我能提供|我可以提供|我来帮/.test(q))return 'assist';
  return /借|需要|求助|求一|想用|要用/.test(q) ? 'help' : '';
}
export function cartRequest(q:string):Slots {
  const values:Slots={互助类型:'邻里求助',公开标题:'借用手推车'};
  const time=q.match(/(?:今天|明天|后天|周[一二三四五六日天]|星期[一二三四五六日天]|周末|今晚|明早)(?:上午|下午|晚上|早上|中午)?(?:[一二三四五六七八九十两\d]{1,2}点半?)?|(?:上午|下午|晚上|早上|中午)(?:[一二三四五六七八九十两\d]{1,2}点半?)?|[一二三四五六七八九十两\d]{1,2}点半?/)?.[0];
  const duration=q.match(/(?:半|[一二三四五六七八九十两\d]{1,2}个?)(?:小时|天|日)/)?.[0];
  if(time||duration) values.公开说明=(time||'')+'想借用手推车'+(duration||'');
  return values;
}
export const directory = /有哪些|有哪几|都有谁|有哪些人|哪几位|找谁|名单|谁负责|谁管|谁分管|有什么岗位|有谁/;
export const asking = /[?？]|怎么|咋办|如何|能否|可不可以|能不能|为什么|为啥|哪些|什么|多少|多久|多长时间|几天能|哪位|哪儿|哪里|谁|几时|何时|吗[。！]?$/;
export const timing = /多久|几天|啥时候|什么时候|何时|多长时间|多就能|何时能/;
const equipment = /路灯|街灯|照明灯|健身器材|监控|摄像头|垃圾桶|水管|自来水管/;
const fault = /坏了|损坏|故障|不亮|没亮|灭了|一直闪|一闪一闪|忽明忽暗|时亮时灭|歪了|断了|漏水|爆管|破裂|裂了|破了|不能用|没画面|松了/;
const topics: [RegExp,string][] = [
  [/垃圾|污水|脏乱|臭味|没人清|没人扫|乱倒|卫生太差/, '环境卫生'],
  [/路.{0,6}坑|路面开裂|道路破损|坑坑洼洼|大坑|路面塌陷/, '道路破损'],
  [/噪音|噪声|太吵|吵得|扰民|吵死|吵到/, '噪音扰民'],
  [/违建|违规搭建|乱搭乱建/, '违建举报'],
  [/邻里纠纷|邻居.{0,6}(纠纷|矛盾)/, '邻里纠纷'],
  [/安全隐患|漏电|井盖.{0,4}(丢|没|缺)/, '安全隐患'],
];
const classify = (q:string) => topics.find(([pattern])=>pattern.test(q))?.[1];
export const correction = /(?:位置|地点|地址|设施|类型)?(?:改成|改为|换成)|说错了|不是.+[，,]?(?:而是|是在|是)/;
export function feedbackMode(q:string) {
  if (/不要匿名|不想匿名|不匿名|改为实名|改成实名/.test(q)) return '实名';
  if (/匿名|不想留|不用留|不留|不想回访|不用回访|不实名/.test(q)) return '匿名';
  return /实名|需要回访|请回电/.test(q) ? '实名' : '';
}

export function routeIssue(q:string) {
  if (/反馈问题|反映问题|上报问题|我要反馈|我要反映|问题反馈|投诉问题/.test(q)) return 'problem';
  if (/报修|帮忙修|修一下/.test(q) || (equipment.test(q) && fault.test(q))) return 'repair';
  if (classify(q) && !/垃圾桶/.test(q)) return 'problem';
  return '';
}

export function place(text:string) {
  for (const piece of text.split(/[，。！？,；]/)) {
    const part = piece.replace(/^.*(?:位置是|地点是|地址是|位于|就在|发生在|改到|改为|改成|是在)/,'')
      .replace(/^(?:昨天晚上|昨天|今天|昨晚|早上|晚上|刚才|我要|我想|请帮我|帮忙|反馈问题|反映问题|设施报修|报修|反馈|反映|匿名|在|：|\s)+/,'')
      .replace(/^.+(?:坏了|不亮|漏水|堆积)在/,'');
    const prefix=part.split(equipment)[0].split(/路面|道路破损|垃圾|污水|有人|有个|有一|堆满|太吵|每天|噪音/)[0];
    const match = prefix.match(/^(.{0,32}(?:村口|村委会|学校|小区|广场|公园|桥头|路口|门口|超市|菜场|公交站|停车场|卫生院|[东南西北大]门|村道|街道|\d+号|[街巷桥路])(?:附近|旁边|对面|边上|旁|门前|东侧|西侧|南侧|北侧)?(?:第[一二三四五六七八九十\d]+盏)?)/)?.[1];
    if(match && match!=='路' && !fault.test(match) && !/\d{7}/.test(match)) return match;
  }
  return '';
}

export function details(q:string,key:string,choices:Record<string,string[]>,ai:Slots={}) {
  const result:Slots={...ai};
  const field=key==='repair'?'设施':'问题类型';
  const category=choices[field]?.find(x=>x!=='其他' && q.includes(x));
  if(category) result[field]=category;
  else if(key==='problem' && classify(q)) result.问题类型=classify(q)!;
  else if(key==='repair' && /街灯|照明灯/.test(q)) result.设施='路灯';
  else if(key==='repair' && /摄像头/.test(q)) result.设施='监控';
  const location=place(q);
  if(location && !result.位置) result.位置=location;
  if(choices.反馈方式 && feedbackMode(q)) result.反馈方式=feedbackMode(q);
  const description=key==='repair'?'故障描述':'情况说明';
  if(!result[description] && (fault.test(q) || /有坑|大坑|堆积|太吵|乱倒|没人清|开裂|堵了|没人扫|乱堆|吵得|吵到|满地|到处是|堆满|坑坑洼洼|漏电|乱搭乱建/.test(q)) && q.length<=240 && !/\d{7}/.test(q))
    result[description]=q;
  return result;
}

// Only ask for a refinement once. A manually entered address is always accepted.
export function refinements(values:Slots) {
  const pending:string[]=[];
  if (/^(村口|广场|公园|小区|学校)$/.test(values.位置)) pending.push('位置');
  if (values.设施==='路灯' && /坏了|损坏|故障/.test(values.故障描述) &&
      !/亮|灭|闪|歪|断|倒/.test(values.故障描述)) pending.push('故障描述');
  return pending;
}
export function clarify(field:string,values:Slots) {
  return field==='位置'
    ? '在'+values.位置+'的哪一侧？附近有商店、路口或其他地标吗？'
    : '这盏路灯是完全不亮、时亮时灭，还是灯杆损坏了？';
}
export function syncPlace(previous:Slots, values:Slots) {
  const old=previous.位置;
  if(!old || !values.位置 || values.位置===old) return values;
  const next={...values};
  for(const field of ['情况说明','故障描述']){
    if(!next[field] || next[field].includes(values.位置)) continue;
    next[field]=next[field].replace(old,()=>values.位置);
  }
  return next;
}
export function revise(q:string,values:Slots):Slots|undefined {
  const replacement=q.replace(/^.*(?:改成|改为|换成|而是|是在|，是|,是|说错了[，,]?)/,'').replace(/^不是.+是/,'').replace(/^在/,'').trim();
  if(!replacement || replacement===q || replacement.length>240) return;
  if(/位置|地址|地点/.test(q)||place(replacement)) {
    return {...values,位置:replacement};
  }
  if(values.故障描述 && fault.test(replacement)) return {...values,故障描述:replacement};
}

export function supplement(values:Slots,field:string,q:string) {
  const before=values[field];
  if(/^(跳过|不清楚|不知道|没注意|不用补充|就这样|不确定)[。！]?$/.test(q)) return values;
  const extra=q.replace(/^(就在|在|是)/,'');
  const combined=extra.includes(before) ? extra :
    before+(field==='位置'?'':'，')+extra;
  return {...values,[field]:combined};
}
