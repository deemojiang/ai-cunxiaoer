import { askField, resourceQuestions } from './guidance';
import { asking, directory, routeIssue, details, cartIntent, cartRequest, type Slots } from '../../engine/dialogue';
import { clarify, correction, refinements, revise, supplement, timing, syncPlace } from '../../engine/dialogue';
import { useState, useRef, useEffect } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import {
  api,
  req,
  post,
  type Catalog,
  type Resource,
  type Order,
  type Knowledge,
  type ServiceItem,
} from '../../api/client';
import { recognizeIntent, answerGeneral, isOrderStatusQuery } from '../../engine/intent';
import { fetchLiveWeather } from '../../engine/weather';
import { createVoiceRecognizer, type VoiceRecognizer } from '../../engine/voice';
import { ChatIcon } from './ChatIcon';

const questions = [
  ['村口的路灯坏了，怎么报修？', '今天的天气怎么样？', '现在是什么节气？'],
  ['村里有哪些惠农补贴？', '今天几号，星期几？', '村干部怎么联系？'],
  ['老年食堂怎么订餐？', '想卖自家的农产品，怎么办？', '附近有招工的吗？'],
];
const keywords: Record<string, RegExp> = {
  idea: /表扬|建议征集|投诉|金点子/,
  redeem: /积分|兑换/,
  volunteer: /志愿/,
  event: /活动报名|村晚|研学|参加活动/,
  sport: /篮球|运动场/,
  landlord: /房东|退租|登记租客|出租房间/,
  rent: /租房|房源/,
  visitor: /导游|景点|旅游|停车|民宿/,
  buy: /购买|想买|商城|买点|特产|手工艺|绣娘|银匠/,
  assist: /我来帮|帮别人|闲置交换/,
  hall: /礼堂|宴席|厨师|办酒/,
  meal: /订餐|午饭|晚饭/,
  help: /搬家具|帮我搬|寻求帮助|创业求助|发布闲置/,
  policy: /政策|补贴/,
  village: /村情|村委|村规|村支书|村干部|找干部|村里有什么/,
  problem: /反映问题|上报问题|安全隐患|漏电|道路破损/,
  repair: /设施报修/,
  job: /找活干|招聘/,
  health: /健康咨询|血压|不舒服/,
};
const read = <T,>(key: string, init: T): T => {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null') ?? init;
  } catch {
    return init;
  }
};
type Line = { text: string; user?: boolean; id?: string };
type Draft = {
  key: string;
  requestId: string;
  item?: Resource;
  values: Record<string, string>;
  editing?: string;
  pending?: string[];
};
function speak(t: string) {
  if (!window.speechSynthesis) return alert('浏览器不支持朗读');
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(t);
  u.lang = 'zh-CN';
  speechSynthesis.speak(u);
}
export default function ChatPage() {
  const [aiOn,enableAI]=useState(false);
  const [offer,setOffer]=useState<{key:string;values:Slots}>();
  const [savedTask,saveTask]=useState<{draft:Draft;photo:string;step:number}>();
  const [loadFailed,setLoadFailed]=useState(false);
  const loadVersion=useRef(0);
  const [cadres,setCadres]=useState<Awaited<ReturnType<typeof api.village>>['cadres']>([]);
  const nav = useNavigate(),
    [params] = useSearchParams();
  const [catalog, setCatalog] = useState<Catalog>({ forms: {}, resources: [], vision: false }),
    [services, setServices] = useState<ServiceItem[]>([]);
  const { forms, resources } = catalog;
  const [lines, setLines] = useState<Line[]>([]),
    [draft, setDraft] = useState<Draft>(),
    [step, stage] = useState(0);
  const [text, setText] = useState(''),
    [photo, setPhoto] = useState(''),
    [error, info] = useState(''),
    [busy, setBusy] = useState(false);
  const [showAll, setShowAll] = useState(false),
    [questionGroup, setQuestionGroup] = useState(0),
    [docOpen, setDocOpen] = useState(false);
  const [history, saveHistory] = useState(() => read<Line[]>('dialog', [])),
    [saved, bookmark] = useState(() => read<Knowledge[]>('saved', []));
  const [docs, setDocs] = useState<Knowledge[]>([]),
    [tip, setTip] = useState(''),
    [prior, remember] = useState(''),
    [filter, search] = useState('');
  const [alarm, alarmAt] = useState(() => read<string>('alarm', '')),
    [notice, notify] = useState('');
  const [recording, record] = useState(false),
    voice = useRef<VoiceRecognizer>(),
    chatRef = useRef<HTMLDivElement>(null),
    run = useRef(0);
  const form = draft && forms[draft.key],
    home = !lines.length && !draft && !photo;
  function requiredFields(values: Record<string,string>) {
    if (!form) return [];
    const list = form.fields.flatMap(k =>
      form.choices[k]?.includes('其他') && values[k] === '其他' ? [k, '补充说明'] : [k],
    );
    if (values.反馈方式 === '实名') list.push('联系电话');
    return list;
  }
  const fields = requiredFields(draft?.values || {});
  const current = draft?.editing || fields.find((k) => !draft?.values[k] || draft.pending?.includes(k));
  const refining = current && !draft?.editing && draft?.pending?.includes(current);
  const choosing = form?.resource && !draft?.item;
  const input = useRef<HTMLInputElement>(null);
  const locator = useRef(0);
  const [locating, locatingNow] = useState(false);
  const [locationTip, locationHint] = useState('');
  function stopLocator() {
    locator.current++;
    locatingNow(false);
    locationHint('');
  }
  const question = current && draft ? refining ? clarify(current,draft.values) : askField(current, draft.key, draft.values) : '';
  const resourceQuestion = draft ? resourceQuestions[draft.key] || '您想选择哪一项？' : '';
  const showStepper = step > 0;
  const allKeys = Object.keys(forms);
  const homeKeys = services
    .filter((s) => s.featured && forms[s.key])
    .slice(0, 7)
    .map((s) => s.key);
  const gridKeys = showAll ? allKeys : homeKeys;
  function say(line: string, user = false, id?: string) {
    setLines((a) => [...a, { text: line, user, id }]);
  }
  useEffect(() => {
    const c = chatRef.current;
    if (c) c.scrollTop = home ? 0 : c.scrollHeight;
  }, [lines, draft, step, home, error, tip]);
  useEffect(() => {
    if (!lines.length) return;
    const last = lines.at(-1)!;
    if ((step >= 2 && step <= 5) || last.id || /\d{7}/.test(last.text)) return;
    saveHistory((prev) => [last, ...prev].slice(0, 60));
  }, [lines]);
  useEffect(() => {
    localStorage.setItem('dialog', JSON.stringify(history));
  }, [history]);
  useEffect(() => {
    localStorage.setItem('saved', JSON.stringify(saved));
  }, [saved]);
  useEffect(() => {
    localStorage.setItem('alarm', JSON.stringify(alarm));
    if (!alarm) return;
    let fired = '';
    function tick() {
      const d = new Date();
      if (d.toTimeString().slice(0, 5) === alarm && fired !== d.toDateString()) {
        fired = d.toDateString();
        notify('您设置的用药提醒时间到了，请核对医嘱。');
      }
    }
    tick();
    const timer = setInterval(tick, 15000);
    return () => clearInterval(timer);
  }, [alarm]);
  async function load() {
    const version=++loadVersion.current;
    setLoadFailed(false);
    try {
      const [cat, ss, know] = await Promise.all([
        req<Catalog>('/catalog'), api.services(), api.knowledge(),
      ]);
      if(version!==loadVersion.current)return;
      setCatalog(cat);
      setServices(ss);
      setDocs(know);
    } catch {
      if(version===loadVersion.current)setLoadFailed(true);
    }
  }
  useEffect(() => {
    let active = true;
    void load();
    api
      .orders()
      .then((list) => {
        if (!active) return;
        const pending = list.find((o) => o.status === 'ok' && !o.cancelled && !o.rating);
        if (pending) notify(pending.title + '已办结，欢迎到「我的」评价。');
        const upcoming = list.find(
          (o) =>
            !o.cancelled &&
            o.detail.rows.some(
              ([k, v]) =>
                k === '资源' &&
                v.startsWith(new Date(Date.now() + 32 * 3600000).toISOString().slice(0, 10)),
            ),
        );
        if (upcoming) notify('明日安排：' + upcoming.summary + '，请向服务方核实。');
      })
      .catch(() => {});
    return () => {
      active = false;
      voice.current?.abort();
      window.speechSynthesis?.cancel();
      locator.current++;
      run.current++;
    };
  }, []);
  const initial = useRef(false);
  useEffect(() => {
    if (!initial.current && allKeys.length && params.has('service')) {
      initial.current = true;
      start(params.get('service')!);
      return;
    }
    if (!initial.current && params.has('tools')) {
      initial.current = true;
      setDocOpen(true);
      return;
    }
    if (!initial.current && params.has('more')) {
      initial.current = true;
      setShowAll(true);
      return;
    }
    if (!initial.current && allKeys.length && params.get('q')) {
      initial.current = true;
      sendText(params.get('q')!);
    }
  }, [catalog]);
  function goHome() {
    setOffer(undefined);
    stopLocator();
    locator.current++;
    run.current++;
    voice.current?.abort();
    record(false);
    window.speechSynthesis?.cancel();
    setDraft(undefined);
    setLines([]);
    setText('');
    setPhoto('');
    setTip('');
    info('');
    stage(0);
    setBusy(false);
    setShowAll(false);
    remember('');
    search('');
    if (params.toString()) nav('/', { replace: true });
    void load();
  }
  async function start(k: string, q = '', values:Slots={}) {
    if (busy) return;
    loadVersion.current++;
    setOffer(undefined);
    run.current++;
    const f = forms[k];
    info('');
    setText('');
    setTip('');
    search('');
    if (!f) {
      info('当前服务未启用');
      return;
    }
    remember(k);
    say(q || f.name, true);
    stopLocator();
    const described=k==='repair' && values.设施 && values.位置 && values.故障描述;
    const pending=k==='repair' && !described?refinements(values):[];
    const carts=k==='assist' && cartIntent(q)==='assist'
      ? resources.filter(r=>r.key==='assist' && r.title==='借用手推车' && r.capacity>0) : [];
    const item=carts.length===1?carts[0]:undefined;
    setDraft({ key: k, item, values:item?{留言:'我可以借出手推车'}:values, pending, requestId: crypto.randomUUID() });
    if(Object.keys(values).length && !described && k!=='help') say('已记下：'+Object.entries(values).map(([k,v])=>k+'：'+v).join('；'));
    const complete = !pending.length && values.反馈方式==='匿名' && f.fields.every(field=>values[field] && values[field]!=='其他');
    stage(complete ? 4 : ['health', 'village', 'policy'].includes(k) ? 2 : 3);
    if (k === 'landlord') {
      say(
        '可登记租客、变更租约或申请退租，请勿填写证件号码。选择房源发布时，审核通过后房屋位置和租约说明将公开，请使用概略位置。',
      );
      return;
    }
    if (k === 'health') {
      say(
        '这里只能提供就医导引，不能诊断或开药。如有紧急情况，请立即联系当地急救服务。可选择医疗挂号，或登记回电需求。',
      );
      return;
    }
    if (k === 'village') {
      const id = run.current;
      try {
        const v = await api.village();
        if (run.current !== id) return;
        setCadres(v.cadres);
        if (/干部|联系|支书|找谁|名单|谁管|谁负责|谁分管/.test(q)) {
          const relevant=v.cadres.filter(c=>q.includes(c.name)||c.role.split(/ · |兼|分管/).some(r=>r&&q.includes(r)));
          say(['可以联系以下村干部：',...(relevant.length?relevant:v.cadres).map(c=>c.name+' · '+c.role+' '+c.phone),'村委电话：'+v.hotline,'如需反映问题，也可以直接描述发生了什么。'].join('\n'));
          return;
        }
        say(
          [
            v.name + ' · ' + v.region,
            v.intro,
            v.hours,
            v.address + ' ' + v.hotline,
            '班子成员',
            ...v.cadres.map((c) => [c.name, c.role, c.phone].join(' ')),
            '村社网格',
            ...v.grids.map((g) => [g.name, g.lead, g.households].join(' ')),
            v.rulesHtml.replace(/<br.*?>/gi, '\n').replace(/<[^>]*>/g, ''),
          ].join('\n'),
        );
      } catch {
        if (run.current === id) say('暂时无法读取村务信息，请稍后重试。');
      }
      return;
    }
    if (k === 'policy' || k === 'skill') {
      const list = docs
        .filter((x) => x.category === k)
        .sort(
          (a, b) =>
            Number(b.tags.some((t) => q.includes(t))) - Number(a.tags.some((t) => q.includes(t))),
        );
      say(list.map((x) => x.title + '\n' + x.content).join('\n\n') || '暂无匹配资料。');
    } else if (k === 'redeem') {
      const id = run.current;
      try {
        const me = await api.me();
        if (id === run.current) say(me.phone);
      } catch {
        if (id === run.current) info('积分读取失败');
      }
    }
  }
  function advance(values:Slots,pending=draft?.pending||[]) {
    if(!draft) return;
    values=syncPlace(draft.values,values);
    if(Object.values(values).some(v=>v.length>240)){info('补充后超过 240 字，请简短描述。');return;}
    if(values.反馈方式==='匿名') delete values.联系电话;
    setDraft({...draft,editing:undefined,values,pending});
    if(requiredFields(values).every(k=>values[k] && !pending.includes(k))) stage(4);
  }
  function answer(v: string) {
    if (!draft || !current || choosing || step !== 3) return;
    const val = v.trim();
    if (!val || val.length > 240) {
      info('请填写 1 至 240 字');
      return;
    }
    if (current === '联系电话' && !/^(1\d{10}|0\d{2,3}-?\d{7,8})$/.test(val)) {
      info('请核对联系电话');
      return;
    }
    if (['数量', '年龄', '桌数'].includes(current) && !/^[1-9]\d{0,3}$/.test(val)) {
      info('请输入 1 至 9999 的整数');
      return;
    }
    if (form?.choices[current] && !form.choices[current].includes(val)) {
      info('请选择给出的选项');
      return;
    }
    if (current === '年龄' && Number(val) > 120) {
      info('请填写 1 到 120 岁');
      return;
    }
    if (current === '单价（元）' && (!/^\d{1,6}(\.\d{1,2})?$/.test(val) || Number(val) <= 0)) {
      info('请输入大于零的单价，最多两位小数');
      return;
    }
    if (
      current === '希望办理日期' &&
      (!/^\d{4}-\d{2}-\d{2}$/.test(val) ||
        !Number.isFinite(Date.parse(val)) ||
        !new Date(val).toISOString().startsWith(val) ||
        val < new Date(Date.now() + 28800000).toISOString().slice(0, 10))
    ) {
      info('请选择今天或以后有效的日期');
      return;
    }
    if (current === '数量' && draft.item && Number(val) > draft.item.capacity) {
      info('余量只有 ' + draft.item.capacity + ' 份，请减少数量');
      return;
    }
    stopLocator();
    say(question);
    const values = refining ? supplement(draft.values,current,val) : { ...draft.values, [current]: val };
    if(values[current].length>240) {info('补充后超过 240 字，请简短描述。');return;}
    if (form?.choices[current]?.includes('其他') && val !== '其他') delete values.补充说明;
    if (values.反馈方式 === '匿名') delete values.联系电话;
    setText('');
    info('');
    say(val, true);
    advance(values,draft.pending?.filter(k=>k!==current));
  }
  async function submit() {
    if (!draft || step !== 4 || busy) return;
    const id = run.current,
      r = draft.item;
    setBusy(true);
    stage(5);
    info('');
    try {
      const o = await post<Order>('/orders', {
        requestId: draft.requestId,
        key: draft.key,
        answers: draft.values,
        confirm: true,
        resourceId: r?.id,
        revision: r && JSON.stringify([r.title, r.date, r.description, r.price, r.points]),
        photo,
      });
      if (run.current !== id) return;
      stage(6);
      say(
        '申请已登记 · ' + o.no + '\n' + o.statusText + ' · ' + o.route + '\n' + o.summary,
        false,
        o.id,
      );
      setDraft(undefined);
      setPhoto('');
      setText('');
    } catch (e) {
      if (id === run.current) {
        stage(4);
        info(e instanceof Error ? e.message : '提交失败，请重试。');
      }
    } finally {
      if (id === run.current) setBusy(false);
    }
  }
  async function sendText(raw: string) {
    const q = raw.trim();
    if (!q || busy) return;
    if(offer && /^(好的?|是的?|可以|开始办理|确认办理|我要报修|报修|我要反馈|反馈问题|帮我办理|继续办理)[。！]?$/.test(q) &&
      (!routeIssue(q)||routeIssue(q)===offer.key)) return start(offer.key,q,offer.values);
    setOffer(undefined);
    if(!draft && /谁管|谁负责|谁分管|找谁/.test(q) && /农业|民政|综治|财务|村干部|书记/.test(q)) return start('village',q);
    if (draft && /^(取消办理|取消|不办了)$/.test(q)) {
      goHome();
      return;
    }
    if (draft && step === 2 && /^(确认办理|好的|确认|是|开始办理)$/.test(q)) {
      stage(3);
      setText('');
      return;
    }
    const service=draft?.key;
    const issue=service==='problem'||service==='repair';
    const explicit=routeIssue(q);
    const status = isOrderStatusQuery(q);
    const respond=(msg:string)=>{
      if(step===3 && question) say(question);
      say(q,true);say(msg);setText('');info('');
    };
    const contactStep=current==='联系电话'||current==='反馈方式';
    if(/^(?:请|帮我|我要|我想)?(?:转接?|找)?人工(?:客服|服务)?[。！？?]?$/.test(q)){
      say(q,true);say('这里没有在线人工客服。');setText('');info('');return;
    }
    const cart=cartIntent(q);
    if(cart && !status && !correction.test(q)){
      if(draft && service!==cart && !savedTask && !choosing){saveTask({draft,photo,step});setPhoto('');}
      if(cart==='help')return start('help',q,cartRequest(q));
      return start('assist',q);
    }
    if(savedTask && /^(继续报修|继续之前的办理|恢复报修)$/.test(q))return resumeTask();
    if(draft && step===3 && !status && contactStep){
      if(/^(跳过|暂不提供|先不填|不填|略过|暂不补充)[。！]?$/.test(q)){
        if(issue){
          respond('可以选择匿名，无需填写电话。');
          setDraft({...draft,editing:'反馈方式'});
        }else respond('可以先问其他问题。这项业务提交前需要联系电话。');
        return;
      }
      const number=q.replace(/^(?:我的)?(?:手机号码?|联系电话|电话号码|电话|手机|号码)(?:是|为|：|:)?\s*/,'').replace(/\s/g,'');
      if(/^(1\d{10}|0\d{2,3}-?\d{7,8})$/.test(number)){
        if(current==='联系电话')return answer(number);
        respond('已按实名登记回访电话，提交前可以改为匿名。');
        advance({...draft.values,反馈方式:'实名',联系电话:number});return;
      }
      if(issue && /^(?:我想|我要|改成|换成|选择|改为)?匿名(?:报修|反馈)?[。！]?$/.test(q)){
        respond('已选择匿名，不需要联系电话。');
        advance({...draft.values,反馈方式:'匿名'});return;
      }
      if(issue && /^(?:补充说明|补充一下|补充|还有一点)[：:，,]?./.test(q) && !asking.test(q)){
        const field=service==='repair'?'故障描述':'情况说明';
        const extra=q.replace(/^(?:补充说明|补充一下|补充|还有一点)[：:，,]?/,'');
        if(/\d{7}/.test(extra))return respond('为避免公开联系方式，请把电话和情况说明分开发送。');
        const description=draft.values[field]+'，'+extra;
        if(description.length>240)return respond('说明超过 240 字，请精简后再补充。');
        respond('已补充到'+field+'。');
        setDraft({...draft,values:{...draft.values,[field]:description}});return;
      }
      if(/^[\d -]+$/.test(q)){
        return respond(issue?'号码似乎不完整。可以重新发号码，或选择匿名。':'号码似乎不完整，可以重新发送，也可以先问其他问题。');
      }
    }
    if(!status && timing.test(q) && /审核|上架|审完|通过|受理|处理|修好|维修|办完|办好/.test(q)) {
      const last=lines.filter(l=>l.id).at(-1);
      return respond((last?'上次查询结果：'+last.text+'\n':'')+'暂时没有准确的完成时间。可以在「我的工单」查看最新进度，查询无需留下电话。');
    }
    if(draft && issue && step===3 && correction.test(q) && !asking.test(q)){
      const updated=revise(q,draft.values);
      if(updated){
        stopLocator();
        const changed=updated.故障描述!==draft.values.故障描述?'故障描述':'位置';
        respond('已更新'+changed+'：'+updated[changed]);
        advance(updated,draft.pending?.filter(k=>k!==changed));return;
      }
      if(!/匿名|实名/.test(q))return respond('想修改哪一项？可以说“地址改成村委会东门”，也可以在核对时点选修改。');
    }
    let ai:{intent?:string;values?:Slots}={};
    if(aiOn && catalog.vision && (!draft||issue||service==='village') && !status &&
      !draft?.editing && !/\d{7}/.test(q) && !directory.test(q) && q.length<=240 &&
      !form?.choices[current||'']?.includes(q) && current!=='联系电话'){
      const id=run.current;
      setBusy(true);
      try {
        ai=await post('/assistant',{mode:'extract',text:q,service,field:current,consent:true});
      } catch { /* Local rules remain available when offline. */ }
      finally { if(id===run.current) setBusy(false); }
      if(id!==run.current)return;
    }
    const detected=explicit||(['problem','repair'].includes(ai.intent||'')?ai.intent:'');
    if(draft && issue && current==='联系电话' && /不想留|不留电话|不用回访|不留手机/.test(q) && !asking.test(q) && !status){
      respond('已改为匿名反馈，请核对内容。');
      advance({...draft.values,反馈方式:'匿名'});return;
    }
    if(!status && (asking.test(q)||ai.intent==='question') && (detected||/反馈问题|反映问题|报修/.test(q)) && (!draft||service==='village'||issue)){
      if(!draft && detected && forms[detected]){
        const statement=q.split(/[，,。]|怎么|如何|咋办|能不能|可以吗/).map(s=>s.trim()).filter(s=>s&&!asking.test(s)&&!/(?:报修|办理)$/.test(s)).join('，');
        const values=details(statement,detected,forms[detected].choices);
        delete values.反馈方式;
        if(/怎么|如何|咋|能不能|可以|帮我/.test(q) && (values.故障描述||values.情况说明))
          return start(detected,q,values);
        setOffer({key:detected,values});
      }
      return respond(detected==='repair'?'请说明设施、位置和故障。可以匿名报修，选择实名才需要回访电话。':'可以直接说“反馈问题”，再告诉我发生了什么、在哪里。选择匿名反馈就不用留电话。');
    }
    if(draft && contactStep && step===3 && !status && !/匿名|实名|电话|手机|跳过/.test(q)){
      const next=explicit || Object.keys(keywords).find(k=>keywords[k].test(q)) || recognizeIntent(q);
      if(next && next!==service && forms[next]){
        if(!savedTask){
          saveTask({draft,photo,step});
          setPhoto('');
          return start(next,q,['problem','repair'].includes(next)?details(q,next,forms[next].choices):{});
        }
        return respond('已保留一项未完成的办理，请先继续或取消该事项。');
      }
    }
    if(!status && detected && detected!==service && forms[detected] &&
      (!draft || service==='village' || (issue && /反馈问题|反映问题|设施报修|我要报修/.test(q))) &&
      !asking.test(q)){
      const values=details(q,detected,forms[detected].choices,ai.intent===detected?ai.values:{});
      if(draft && service==='repair' && detected==='problem' && /^反馈问题[。！]?$/.test(q)){
        const previous=draft.values;
        if(previous.位置) values.位置=previous.位置;
        if(previous.故障描述) values.情况说明=previous.故障描述;
      }
      return start(detected,q,values);
    }
    if(!draft && ai.intent==='directory') return start('village',q);
    if(service==='village' && (directory.test(q)||ai.intent==='directory'||/村干部怎么联系/.test(q)|| (asking.test(q)&&cadres.some(c=>q.includes(c.name))))){
      let list=cadres;
      if(!list.length){
        const id=++run.current;
        setBusy(true);
        try {
          const village=await api.village();
          if(id!==run.current)return;
          list=village.cadres;
          setCadres(list);
          if(!list.length)return respond('暂未公布名单，可联系村委：'+village.hotline);
        } catch {
          if(id===run.current)respond('暂时无法读取名单，请稍后重试。');
          return;
        } finally {
          if(id===run.current)setBusy(false);
        }
      }
      const matches=list.filter(c=>q.includes(c.name)||c.role.split(/ · |兼|分管/).some(r=>r&&q.includes(r)));
      return respond((matches.length?matches:list).map(c=>c.name+' · '+c.role+' '+c.phone).join('\n')+'\n想反映问题，可以直接说具体情况。');
    }
    if(service==='village' && step===2 && cadres.some(c=>q.includes(c.name))){
      say(q,true);setText('');setDraft({...draft!,values:{联系对象:cadres.find(c=>q.includes(c.name))!.name}});stage(3);return;
    }
    if(draft && (status || /天气|气温|下雨|几号|星期几|几点了|节气|今天.*日期|快递|公交|班车/.test(q))){
      if(step===3 && question)say(question);
      return query(q,status);
    }
    if(draft && step===3 && !choosing && current && !status){
      if(asking.test(q)||ai.intent==='question'||directory.test(q)){
        if(issue && current==='联系电话' && /匿名|不留|电话|手机/.test(q)){
          respond('匿名反馈无需电话。请选择反馈方式，选匿名后请检查描述里没有个人信息。');
          setDraft({...draft,editing:'反馈方式'});return;
        }
        if(/电话|手机|匿名|联系我/.test(q))return respond(issue?'选择匿名就不用留电话。如已选实名，可在核对时修改。':'电话用于工作人员回访。只想咨询可以取消办理，不用留电话。');
        if(contactStep)return query(q,false);
        const options=form?.choices[current];
        return respond(options?'可选：'+options.join('、')+'。':current==='位置'?'可以直接写附近的地标，也可以使用定位。':'这条我先当作咨询，暂时没有足够资料确认。您可以继续填写，或取消办理后换个问题。');
      }
      if(issue && form && !draft.editing && current!=='补充说明' && q.length<=240){
        if(refining && /^(1\d{10}|0\d{2,3}-?\d{7,8})$/.test(q)){
          respond('已留好回访电话。可以继续补充，也可以选择“暂不补充”。');
          advance({...draft.values,联系电话:q});return;
        }
        const found=details(q,draft.key,form.choices,ai.intent===service?ai.values:{});
        if(found.反馈方式==='匿名' && current==='联系电话'){
          respond('已改为匿名反馈，请核对内容。');
          advance({...draft.values,反馈方式:'匿名'});return;
        }
        for(const k of draft.pending||[]) {
          if(found[k]) found[k]=supplement(draft.values,k,found[k])[k];
        }
        if(current==='位置' && !refining && !found.故障描述 && !found.情况说明 && found.位置) found.位置=q;
        if(Object.values(found).some(x=>x.length>240)){info('补充后超过 240 字，请简短描述。');return;}
        const fresh=Object.fromEntries(Object.entries(found).filter(([k])=>!draft.values[k] || draft.pending?.includes(k)));
        if(Object.keys(fresh).length){
          stopLocator();respond('已记下：'+Object.entries(fresh).map(([k,v])=>k+'：'+v).join('；'));
          const values={...draft.values,...fresh};
          const pending=(draft.pending||[]).filter(k=>!fresh[k]);
          if(service==='repair')pending.push(...refinements(values).filter(k=>fresh[k]&&!draft.values[k] && k!==current));
          advance(values,pending);
          return;
        }
      }
      if(contactStep && !form?.choices[current]?.includes(q))return query(q,false);
      answer(q);
      return;
    }
    if (draft) {
      setDraft(undefined);
      stage(0);
    }
    setText('');
    info('');
    setTip('');
    if (/取消|不办了/.test(q)) {
      goHome();
      return;
    }
    const k =
      Object.keys(keywords).find((k) => keywords[k].test(q)) ||
      recognizeIntent(q) ||
      (/刚才|这个|如何申请|怎么办理/.test(q) ? prior : '');
    if (!status && k && !/保存|放多久|常识/.test(q)) {
      start(k, q);
      return;
    }
    stage(0);
    return query(q,status);
  }
  function resumeTask(){
    if(!savedTask||busy)return;
    run.current++;stopLocator();setText('');info('');setOffer(undefined);
    setDraft(savedTask.draft);setPhoto(savedTask.photo);stage(savedTask.step);
    remember(savedTask.draft.key);say('继续办理'+forms[savedTask.draft.key].name,true);
    saveTask(draft ? {draft,photo,step} : undefined);
  }
  async function query(q:string,status:boolean){
    setText('');info('');say(q,true);
    const id = run.current;
    setBusy(true);
    try {
      if (status) {
        const no = q.match(/[A-Z]{2}\d{8,}/)?.[0],
          os = await api.orders();
        if (id !== run.current) return;
        const o = no ? os.find((x) => x.no === no) : os.find((x) => x.status !== 'ok') || os[0];
        if (o)
          say([o.title, o.no, o.statusText, o.detail.timeline.at(-1)?.txt].join('\n'), false, o.id);
        else say(no ? '本机未找到该工单。' : '暂无工单。');
        return;
      }
      if (/缴费|快递|班车|公交|律师|法律|电工|健康驿站|公告/.test(q)) {
        const hits = docs.filter(
          (x) => x.tags.some((t) => q.includes(t)) || (x.category === 'news' && q.includes('公告')),
        );
        say(
          hits.map((x) => x.title + '\n' + x.content).join('\n') ||
            '可在微信的生活缴费中办理缴费，快递可前往 EMS 查询。其他服务信息请联系村委核实。',
        );
        return;
      }
      const result = await answerGeneral(q);
      if (id !== run.current) return;
      if (result.type === 'weather') {
        const w = await fetchLiveWeather();
        if (id === run.current)
          say(
            w.name +
              ' ' +
              w.emoji +
              w.condition +
              ' ' +
              w.temp +
              '℃\n湿度 ' +
              w.humidity +
              '% · ' +
              w.windLabel +
              '\n' +
              w.tip +
              '\n来源 ' +
              w.source,
          );
      } else if (result.type === 'knowledge')
        say(result.title + '\n' + result.body + '\n' + result.source);
      else if (result.type === 'fallback') {
        const r = await post<{ sources: Knowledge[] }>('/assistant', { text: q });
        if (id !== run.current) return;
        say(
          r.sources.length
            ? '村务资料参考（请核对适用性）\n' +
                r.sources.map((x) => x.title + ' · ' + x.content).join('\n')
            : '暂时没有准确答案，可以换个说法。',
        );
        setTip(q);
      } else say(result.text);
    } catch (e) {
      if (id === run.current) say(draft?'暂时无法查询，已保留当前办理内容。请稍后重试。':'暂时无法查询，请稍后重试。');
    } finally {
      if (id === run.current) setBusy(false);
    }
  }
  async function model() {
    if (
      !window.confirm(
        '仅将本次问题或所选照片发送至部署方配置的外部模型服务。请勿包含个人信息。继续吗？',
      )
    )
      return;
    const id = run.current;
    setBusy(true);
    try {
      const result = await post<{ reply?: string }>('/assistant', {
        text: photo ? '请判断图片适合办理哪种村务服务' : tip,
        photo,
        consent: true,
      });
      if (run.current === id) say(result.reply || '未配置模型，请手动选择服务。');
    } catch (e) {
      if (run.current === id) info(String(e));
    } finally {
      if (run.current === id) setBusy(false);
    }
  }
  function mic() {
    stopLocator();
    if (recording) {
      voice.current?.stop();
      return;
    }
    try {
      voice.current = createVoiceRecognizer({
        onInterim: setText,
        onEnd: (t) => {
          record(false);
          if (t) setText(t);
        },
        onError: (t) => {
          record(false);
          info(t);
        },
      });
      record(true);
      voice.current.start();
    } catch {
      info('当前浏览器不支持语音，请用文字输入。');
    }
  }
  async function attach(file?: File) {
    if (!file) return;
    const id = run.current;
    try {
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 10000000)
        throw Error();
      const img = await createImageBitmap(file),
        scale = Math.min(1, 920 / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = img.width * scale;
      canvas.height = img.height * scale;
      canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
      img.close();
      const url = canvas.toDataURL('image/jpeg', 0.77);
      if (url.length > 750000) throw Error();
      if (id !== run.current) return;
      setPhoto(url);
      info('');
      if (!draft) {
        stage(0);
        say('图片已在本机预览，确认提交时随申请上传。请选择用途。');
      }
    } catch {
      info('请换用较小的 JPG、PNG 或 WebP 图片。');
    }
  }
  function locate() {
    const seq = ++locator.current;
    const fail = (message: string) => {
      if (seq !== locator.current) return;
      locatingNow(false);
      locationHint(message);
      input.current?.focus();
    };
    if (!catalog.addressEnabled) return fail('地址服务尚未配置，请直接输入街道或附近地标。');
    if (!navigator.geolocation) return fail('当前浏览器不支持定位，请手动填写。');
    locatingNow(true);
    locationHint('正在定位，您也可以直接输入地址。');
    navigator.geolocation.getCurrentPosition(
      async (p) => {
        if (seq !== locator.current) return;
        locationHint('正在查询街道地址…');
        try {
          const result = await req<{ address: string; street: boolean }>('/address', {
            method: 'POST',
            signal: AbortSignal.timeout(8000),
            body: JSON.stringify({
              lat: p.coords.latitude,
              lon: p.coords.longitude,
              consent: true,
            }),
          });
          if (seq !== locator.current) return;
          setText(result.address);
          fail(
            result.street
              ? '已填入地址，请核对并补充门牌后发送。'
              : '已定位到附近区域，请补充街道或地标。',
          );
        } catch {
          fail('未能查询街道，请手动输入地址。');
        }
      },
      (e) =>
        fail(e.code === 1 ? '定位权限未开启，请手动输入地址。' : '定位未成功，请手动输入或重试。'),
      { timeout: 8000, maximumAge: 60000, enableHighAccuracy: true },
    );
  }
  const words = lines.filter((m) => m.user).at(-1)?.text || '';
  const score = (r: Resource) => {
    const info = r.title + r.description;
    return Array.from(
      new Set(
        words.match(
          /采摘|客服|电商|养殖|种植|手工|摄影|茶叶|板栗|导游|保洁|家政|餐饮|驾驶|打包|直播|民宿/g,
        ) || [],
      ),
    ).filter((w) => info.includes(w)).length;
  };
  const matches = resources
    .filter((r) => r.key === draft?.key && (r.title + r.description + r.date).includes(filter))
    .sort((a, b) => score(b) - score(a));
  const controls = (keys: string[]) => (
    <div className="options">
      {keys
        .filter((k) => forms[k])
        .map((k) => (
          <button disabled={busy} className="opt" key={k} onClick={() => start(k)}>
            {forms[k].name}
          </button>
        ))}
    </div>
  );
  const paused = busy || (step >= 4 && !!draft) || (step === 3 && !!choosing && draft?.key!=='assist');

  return (
    <div className="app-shell village-shell">
      <aside className="side-panel">
        <div className="brand">
          <ChatIcon name="brand" />
          未来乡村
        </div>
        <h2>AI 村小二</h2>
        <p>有问题，问村小二</p>
        <button className="link" onClick={() => nav('/my')}>
          <ChatIcon name="orders" />
          我的工单
        </button>
        <button className="link" onClick={() => setDocOpen(true)}>
          <ChatIcon name="doc" />
          便民工具
        </button>
        <a className="link" href="/admin">
          <ChatIcon name="settings" />
          管理后台
        </a>
      </aside>

      <div className="phone">
        <div className={home ? 'screen at-home' : 'screen'}>
          <div className="navbar">
            {home ? (
              <div className="brand">
                <ChatIcon name="brand" />
                未来乡村
              </div>
            ) : (
              <>
                <button
                  className="back-btn show"
                  aria-label={step === 3 ? '取消办理' : '返回首页'}
                  onClick={goHome}
                >
                  {step === 3 ? '取消' : <ChatIcon name="back" />}
                </button>
                <div className="avatar" />
                <div className="tt">
                  <div className="n">AI 村小二</div>
                  <div className="s">
                    <span className="dot-online" />
                    随时为您服务
                  </div>
                </div>
              </>
            )}
            <button
              className="guide"
              title="历史、收藏与提醒"
              aria-label="便民工具"
              onClick={() => setDocOpen(true)}
            >
              <ChatIcon name="doc" />
            </button>
            <button className="my-btn" onClick={() => nav('/my')}>
              <ChatIcon name="person" />
              我的
            </button>
          </div>

          {showStepper && (
            <div className="stepper">
              {(['填写信息', '核对信息', '提交申请', '查看结果'] as const).map((lbl, i) => {
                const n = i + 3;
                return (
                  <div
                    key={lbl}
                    className={`step ${Math.max(step, 3) === n ? 'active' : ''} ${step > n ? 'done' : ''}`}
                  >
                    <div className="circle">{i + 1}</div>
                    <div className="lbl">{lbl}</div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="chat" ref={chatRef}>
            {home && (
              <div className="welcome">
                <div className="landscape">
                  <h1>
                    您好，
                    <br />
                    我是 <strong>AI 村小二</strong>
                  </h1>
                  <p>村里的事，随时问我</p>
                </div>
                <section className="services">
                  {notice && (
                    <Link className="morelink" to="/my">
                      {notice}
                    </Link>
                  )}
                  <div className="section-head">
                    <h2>{showAll ? '全部服务' : '便民服务'}</h2>
                    {showAll ? (
                      <button onClick={() => setShowAll(false)}>
                        收起
                        <ChatIcon name="right" />
                      </button>
                    ) : (
                      <button onClick={() => sendText('帮我查一下工单进度')}>
                        查进度
                        <ChatIcon name="right" />
                      </button>
                    )}
                  </div>
                  <div className="grid">
                    {gridKeys.map((k) => {
                      const s = forms[k];
                      if (!s) return null;
                      return (
                        <button key={k} className="g" onClick={() => start(k)} disabled={busy}>
                          <ChatIcon name={k} />
                          {s.name}
                        </button>
                      );
                    })}
                    {!showAll && allKeys.some((k) => !homeKeys.includes(k)) && (
                      <button className="g" onClick={() => setShowAll(true)}>
                        <ChatIcon name="more" />
                        更多服务
                      </button>
                    )}
                  </div>
                </section>
                {loadFailed && <p className="warning">服务列表暂时无法更新。<button onClick={load}>重新加载</button></p>}
                {error && <p className="warning">{error}</p>}
                <section className="prompts">
                  <div className="section-head">
                    <h2>
                      <ChatIcon name="stars" />
                      试试这样问
                    </h2>
                    <button onClick={() => setQuestionGroup((v) => (v + 1) % questions.length)}>
                      <ChatIcon name="refresh" />
                      换一换
                    </button>
                  </div>
                  <div aria-live="polite">
                    {questions[questionGroup].map((q) => (
                      <button key={q} className="question" onClick={() => sendText(q)}>
                        {q}
                        <ChatIcon name="ask" />
                      </button>
                    ))}
                  </div>
                </section>
              </div>
            )}

            {lines.map((m, i) => (
              <div key={i} className={m.user ? 'msg user' : 'msg bot'}>
                {!m.user && <div className="av" />}
                <div className="bubble">
                  {m.text}
                  {m.id && (
                    <Link className="morelink" to={'/my/' + m.id}>
                      查看详情 ›
                    </Link>
                  )}
                  {!m.user && (
                    <button className="read" onClick={() => speak(m.text)}>
                      朗读
                    </button>
                  )}
                </div>
              </div>
            ))}
            {!home && notice?.startsWith('您设置的') && (
              <Link className="morelink" to="/my">
                {notice}
              </Link>
            )}
            {photo && (
              <div className="pick">
                <img width="100" src={photo} alt="图片预览" />
                <button onClick={() => setPhoto('')}>移除图片</button>
              </div>
            )}
            {photo && !draft && controls(['problem', 'repair', 'sell'])}
            {(tip || photo) && catalog.vision && !draft && (
              <div className="pick">
                <button disabled={busy} onClick={model}>
                  {photo ? '模型识图' : '智能解读'}
                </button>
              </div>
            )}
            {tip && (
              <div className="pick">
                <a
                  href={'https://www.bing.com/search?q=' + encodeURIComponent(tip)}
                  target="_blank"
                  rel="noreferrer"
                >
                  自行联网搜索 ↗
                </a>
              </div>
            )}
            {lines.some((m) => m.text.includes('EMS')) && (
              <div className="pick">
                <a href="https://www.ems.com.cn/" target="_blank" rel="noreferrer">
                  EMS 查询 ↗
                </a>
              </div>
            )}
            {offer && !draft && <div className="options"><button className="opt" onClick={()=>start(offer.key,'继续办理',offer.values)}>继续办理{forms[offer.key].name}</button></div>}
            {draft && form && step === 3 && (
              <div className="msg bot" aria-live="polite">
                <div className="av" />
                <div className="bubble">
                  {choosing ? resourceQuestion : question}
                  <button
                    className="read"
                    onClick={() => speak(choosing ? resourceQuestion : question)}
                  >
                    朗读
                  </button>
                  {!choosing && current && form.choices[current] && (
                    <div className="answer-choices">
                      {form.choices[current].map((v) => (
                        <button disabled={busy} key={v} onClick={() => answer(v)}>
                          {v}
                        </button>
                      ))}
                      {current === '反馈方式' && (
                        <small>匿名时请勿在内容或图片中留下身份信息。</small>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}
            {draft && form && (
              <div className="pick">
                {step === 2 && (
                  <>
                    {draft.key === 'health' && controls(['medical'])}
                    {draft.key === 'policy' &&
                      docs
                        .filter((k) => k.category === 'policy')
                        .map((k) => (
                          <button
                            key={k.id}
                            onClick={() => bookmark((a) => [k, ...a.filter((t) => t.id !== k.id)])}
                          >
                            {saved.some((t) => t.id === k.id) ? '已收藏' : '收藏'} · {k.title}
                          </button>
                        ))}
                    <button
                      className="primary"
                      onClick={() => {
                        setText('');
                        stage(3);
                      }}
                    >
                      {draft.key === 'village'
                        ? '联系村干部'
                        : draft.key === 'policy'
                          ? '预约咨询'
                          : draft.key === 'health'
                            ? '申请回电'
                            : '确认办理'}
                    </button>
                  </>
                )}
                {step === 3 && choosing && (
                  <>
                    {draft.key==='assist' && forms.help && <button className="opt" onClick={()=>start('help','借用手推车',cartRequest('借用手推车'))}>借用手推车</button>}
                    {draft.key === 'job' && (
                      <p>输入擅长的技能筛选岗位，登记后由村委按授权范围对接。</p>
                    )}
                    <input
                      placeholder="按日期、名称或技能筛选"
                      value={filter}
                      onChange={(e) => search(e.target.value)}
                    />
                    {!matches.length && <p>暂无匹配资源，请调整条件或联系村委。</p>}
                    {matches.map((r) => (
                      <button
                        key={r.id}
                        className="resource"
                        disabled={!r.capacity}
                        onClick={() => {
                          say(resourceQuestion);
                          say(draft.key==='assist' && r.title==='借用手推车'?'我可以借出手推车':r.date + ' ' + r.title, true);
                          setDraft({ ...draft, item: r, values:draft.key==='assist' && r.title==='借用手推车'?{留言:'我可以借出手推车'}:draft.values });
                          search('');
                        }}
                      >
                        <b>
                          {score(r) > 0 && '匹配 · '}
                          {r.date} {draft.key==='assist' && r.title==='借用手推车'?'我可以借出手推车':r.title} · 余 {r.capacity}
                        </b>
                        <span>
                          {r.description} {r.price > 0 && '每份 ' + r.price + ' 元'}{' '}
                          {r.points > 0 && r.points + ' 积分'}
                        </span>
                      </button>
                    ))}
                  </>
                )}
                {step === 3 && !choosing && current && (
                  <>
                    {current==='联系对象' && cadres.map(c=><button disabled={busy} key={c.name+c.role} onClick={()=>answer(c.name)}>{c.name} · {c.role}</button>)}
                    {refining && <button onClick={()=>answer('跳过')}>暂不补充</button>}
                    {current==='公开说明' && draft.values.公开标题==='借用手推车' && <button onClick={()=>answer('借用时间可协商')}>时间可协商</button>}
                    {current === '位置' && !refining && (
                      <>
                        <button onClick={locate} disabled={locating}>
                          {locating ? '正在定位…' : '获取街道地址'}
                        </button>
                        <button
                          onClick={() => {
                            stopLocator();
                            input.current?.focus();
                          }}
                        >
                          手动填写
                        </button>
                        <p role="status">
                          {locationTip ||
                            (catalog.addressEnabled
                              ? '点击获取后，将使用百度地图解析本次位置。'
                              : '自动定位暂不可用，请手动填写地址。')}
                        </p>
                      </>
                    )}
                    {current === '希望办理日期' && (
                      <input
                        type="date"
                        aria-label="选择办理日期"
                        min={new Date(Date.now() + 28800000).toISOString().slice(0, 10)}
                        onChange={(e) => setText(e.target.value)}
                      />
                    )}
                    {current === '套餐调整' && (
                      <button onClick={() => answer('不调整')}>不调整</button>
                    )}
                    {current === '给卖家的留言' && <button onClick={() => answer('无')}>无</button>}
                  </>
                )}
                {step === 4 && (
                  <>
                    <div className="summary-head">
                      <h3>核对{form.name}申请</h3>
                      <small>点选内容可修改</small>
                    </div>
                    {draft.item && (
                      <p>
                        {draft.item.date} {draft.item.title}{' '}
                        {draft.item.price > 0 &&
                          '线下结算 ' +
                            (draft.item.price * Number(draft.values.数量 || 1)).toFixed(2) +
                            ' 元'}
                        {draft.key === 'redeem' && '扣减 ' + draft.item.points + ' 积分'}
                      </p>
                    )}
                    {fields.map((k) => (
                      <button
                        className="summary-line"
                        aria-label={'修改' + k + '，' + draft.values[k]}
                        key={k}
                        onClick={() => {
                          stage(3);
                          setText(form.choices[k] ? '' : draft.values[k] || '');
                          setDraft({ ...draft, editing: k });
                          info('');
                        }}
                      >
                        <span>{k}</span>
                        <strong>{draft.values[k]}</strong>
                      </button>
                    ))}
                    <p className="summary-foot">
                      提交后由{form.route}处理。
                      {['sell', 'help'].includes(draft.key) &&
                        '审核通过后将公开展示，请勿在公开内容中填写个人信息。'}
                      {['buy', 'assist'].includes(draft.key) && '留言将转达给发布人。'}
                      {photo ? '附图 1 张' : ''}
                    </p>
                    <button className="primary" onClick={submit}>
                      确认提交
                    </button>
                  </>
                )}
                {(step === 2 || step === 4) && <button onClick={goHome}>取消办理</button>}
              </div>
            )}
            {busy && <p role="status">正在处理…</p>}
            {!home && error && (
              <p className="warning" role="alert">
                {error}
              </p>
            )}
          </div>
          {recording && <p className="warning">正在聆听，轻触话筒结束并核对文字</p>}
          {catalog.vision && <label style={{fontSize:12,textAlign:'center'}}><input type="checkbox" checked={aiOn} disabled={busy} onChange={e=>enableAI(e.target.checked && window.confirm('本页开启后，咨询、报修和反馈文本将发送给配置的第三方 AI 识别。请勿输入隐私信息。是否开启？'))}/> AI 识别办事信息</label>}
          {savedTask && <div className="options"><button disabled={busy} className="opt" onClick={resumeTask}>继续办理{forms[savedTask.draft.key]?.name}</button><button className="opt" onClick={()=>saveTask(undefined)}>放弃{forms[savedTask.draft.key]?.name}</button></div>}
          <div className="inputbar">
            <button
              className={'mic ' + (recording ? 'rec' : '')}
              aria-label="语音输入"
              disabled={paused}
              onClick={mic}
            >
              <ChatIcon name="mic" />
            </button>
            <input
              ref={input}
              aria-label="输入问题"
              value={text}
              onChange={(e) => {
                stopLocator();
                setText(e.target.value);
              }}
              onKeyDown={(e) => {
                if (!e.nativeEvent.isComposing && e.key === 'Enter') sendText(text);
              }}
              placeholder={
                paused
                  ? '请在上方选择'
                  : step === 3 && current
                    ? current==='联系电话'||current==='反馈方式'?'可输入电话或其他问题':'请输入' + current
                    : '有事问村小二…'
              }
              disabled={paused}
              enterKeyHint="send"
            />
            <label className="attach">
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                aria-label="上传图片"
                disabled={busy}
                onChange={(e) => {
                  attach(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
              <ChatIcon name="clip" />
            </label>
            <button
              className="send"
              aria-label="发送"
              disabled={paused || !text.trim()}
              onClick={() => sendText(text)}
            >
              <ChatIcon name="send" />
            </button>
          </div>
          <small className="notice">演示环境 · 请勿提交真实个人信息</small>
        </div>
      </div>
      {docOpen && (
        <div
          className="doc-modal show"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDocOpen(false);
          }}
        >
          <div className="doc-panel">
            <div className="doc-h">
              便民工具
              <button aria-label="关闭" onClick={() => setDocOpen(false)}>
                ×
              </button>
            </div>
            <div className="doc-body pick">
              <a href="/docs/需求文档摘要.md" target="_blank" rel="noreferrer">
                需求资料
              </a>
              <h3>每日用药提醒（仅页面打开时）</h3>
              <input type="time" value={alarm} onChange={(e) => alarmAt(e.target.value)} />
              <label>
                语音识别
                <select
                  defaultValue={localStorage.getItem('speechLang') || 'zh-CN'}
                  onChange={(e) => localStorage.setItem('speechLang', e.target.value)}
                >
                  <option value="zh-CN">普通话</option>
                  <option value="zh-HK">粤语（需设备支持）</option>
                </select>
              </label>
              <h3>收藏与公告</h3>
              {saved.map((x) => {
                const live = docs.find((k) => k.id === x.id);
                return (
                  <p key={x.id}>
                    {x.title} ·{' '}
                    {live ? (live.content === x.content ? '已收藏' : '有更新') : '已下架'}{' '}
                    {live?.content}
                    <button onClick={() => bookmark((a) => a.filter((k) => k.id !== x.id))}>
                      移除
                    </button>
                  </p>
                );
              })}
              {docs
                .filter((x) => x.category === 'news')
                .map((x) => (
                  <p key={x.id}>
                    {x.title} · {x.content}
                  </p>
                ))}
              <h3>本机近期问答</h3>
              <button onClick={() => saveHistory([])}>清空记录</button>
              {history.map((l, i) => (
                <p key={i}>
                  {l.user ? '我' : '村小二'} · {l.text}
                </p>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
