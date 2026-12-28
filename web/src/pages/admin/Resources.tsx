import { useEffect, useState } from 'react';
import { req, post, type Resource, type Catalog } from '../../api/client';
const empty: Resource = {
  id: '',
  key: 'event',
  title: '',
  description: '',
  price: 0,
  points: 0,
  capacity: 1,
  date: '',
  active: true,
};
export default function Resources() {
  const [items, set] = useState<Resource[]>([]),
    [data, fill] = useState(empty),
    [msg, info] = useState(''),
    [forms, load] = useState<Catalog['forms']>({});
  async function refresh() {
    try {
      set(await req<Resource[]>('/admin/resources'));
      load((await req<Catalog>('/catalog')).forms);
    } catch (e) {
      info(String(e));
    }
  }
  useEffect(() => {
    refresh();
  }, []);
  async function save(r: Resource) {
    try {
      await post('/admin/resources', r);
      fill(empty);
      await refresh();
      info('已保存');
    } catch (e) {
      info(String(e));
    }
  }
  return (
    <>
      <h2>资源与名额</h2>
      <p role="status">{msg}</p>
      <form
        className="admin-card manage"
        onSubmit={(e) => {
          e.preventDefault();
          save(data);
        }}
      >
        <label>
          服务
          <select
            value={data.key}
            disabled={!!data.id}
            onChange={(e) => fill({ ...data, key: e.target.value })}
          >
            {Object.entries(forms)
              .filter(([, f]) => f.resource)
              .map(([k, f]) => (
                <option key={k} value={k}>
                  {f.name}
                </option>
              ))}
          </select>
        </label>
        {Object.entries({
          title: '资源名称及场次',
          description: '公开说明',
          date: '服务日期（可选）',
          capacity: '剩余数量',
          price: '线下单价（元）',
          points: '每笔积分（兑换扣减，活动、志愿、培训办结奖励）',
        }).map(([k, t]) => {
          const value = data[k as keyof Resource],
            num = typeof value === 'number';
          return (
            <label key={k}>
              {t}
              <input
                required={k !== 'date'}
                type={num ? 'number' : k === 'date' ? 'date' : 'text'}
                min={num ? 0 : undefined}
                step={k === 'price' ? 0.01 : 1}
                value={String(value)}
                onChange={(e) => fill({ ...data, [k]: num ? +e.target.value : e.target.value })}
              />
            </label>
          );
        })}
        <button className="btn">{data.id ? '保存修改' : '发布资源'}</button>{' '}
        <button className="btn ghost" type="button" onClick={() => fill(empty)}>
          重置
        </button>
      </form>
      <div className="admin-card">
        <table className="admin-table">
          <thead>
            <tr>
              <th>类别</th>
              <th>资源</th>
              <th>余量</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            {items.map((r) => (
              <tr key={r.id}>
                <td>{forms[r.key]?.name || r.key}</td>
                <td>
                  {r.date} {r.title}
                </td>
                <td>{r.capacity}</td>
                <td>
                  <button
                    className="btn ghost sm"
                    onClick={() => {
                      fill(r);
                      window.scrollTo(0, 0);
                    }}
                  >
                    编辑
                  </button>{' '}
                  <button className="btn sm" onClick={() => save({ ...r, active: !r.active })}>
                    {r.active ? '下架' : '上架'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
