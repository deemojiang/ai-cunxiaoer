export type Slots = Record<string,string>;
export const directory = /有哪些|有哪几|都有谁|有哪些人|哪几位|找谁|名单|谁负责|谁管|有什么岗位|有谁/;
export const asking = /[?？]|怎么|如何|能否|可不可以|为什么|为啥|哪些|什么|多少|多久|哪位|哪儿|哪里|谁|几时|何时|吗[。！]?$/;

export function routeIssue(q:string) {
  if (/反馈问题|反映问题|上报问题|我要反馈|我要反映|问题反馈/.test(q)) return 'problem';
  if (/报修|路灯.{0,8}(坏|不亮|故障)|水管.{0,8}(破|漏)/.test(q)) return 'repair';
  if (/道路破损|路面.{0,4}坑|垃圾堆积|噪音扰民|乱倒垃圾/.test(q)) return 'problem';
  return '';
}

export function details(q:string,key:string,choices:Record<string,string[]>,ai:Slots={}) {
  const result:Slots={...ai};
  const field=key==='repair'?'设施':'问题类型';
  const category=choices[field]?.find(x=>x!=='其他' && q.includes(x));
  if(category) result[field]=category;
  else if(key==='problem') {
    if(/垃圾|污水|脏乱/.test(q)) result.问题类型='环境卫生';
    else if(/路.{0,4}坑|路面开裂/.test(q)) result.问题类型='道路破损';
    else if(/噪音|太吵/.test(q)) result.问题类型='噪音扰民';
  }
  const location=q.replace(/^(?:我要|我想|请帮我|反馈问题|反映问题|设施报修|报修|反馈|反映|在|[，,：: ])+/,'')
    .match(/^([^，。！？,]{0,18}?(?:村口|村委会|学校|小区|广场|公园|桥头|路口|[东南西北大]门|\d+号)(?:[东南西北大]门|门口|附近|旁边|对面)?)/)?.[1];
  if(location && !result.位置 && !/坏了|不亮|漏水|垃圾|有坑/.test(location)) result.位置=location;
  const description=key==='repair'?'故障描述':'情况说明';
  if(!result[description] && /坏了|不亮|漏水|破裂|有坑|堆积|太吵|乱倒|没人清|开裂|堵了/.test(q) && q.length<=240 && !/\d{7}/.test(q))
    result[description]=q;
  return result;
}
