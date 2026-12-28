import { useState, useEffect } from 'react';
import { api, type Village } from '../../api/client';
export default function VillagePage() {
  const [v, set] = useState<Village>(),
    [msg, info] = useState('');
  useEffect(() => {
    api
      .village()
      .then(set)
      .catch((e) => info(e.message));
  }, []);
  if (!v) return <p>{msg || '加载中…'}</p>;
  return (
    <form
      className="manage"
      onSubmit={async (e) => {
        e.preventDefault();
        try {
          set(await api.putVillage(v));
          info('已保存');
        } catch (e) {
          info(String(e));
        }
      }}
    >
      <h2>村务公开</h2>
      <div className="admin-card">
        {Object.entries({
          name: '村名',
          region: '行政区划',
          intro: '简介',
          address: '地址',
          hotline: '热线',
          hours: '办公时间',
          rulesHtml: '村规民约',
        }).map(([k, n]) => (
          <label key={k}>
            {n}
            <textarea
              required
              rows={k === 'rulesHtml' ? 5 : 2}
              value={String(v[k as keyof Village])}
              onChange={(e) => set({ ...v, [k]: e.target.value })}
            />
          </label>
        ))}
      </div>
      {(['cadres', 'grids'] as const).map((k) => (
        <div className="admin-card" key={k}>
          <h3>{k === 'cadres' ? '班子成员' : '村社网格'}</h3>
          {v[k].map((row, i) => (
            <div key={i}>
              {Object.entries(row).map(([f, val]) => (
                <label key={f}>
                  {
                    (
                      {
                        av: '头像',
                        name: '名称',
                        role: '分工',
                        phone: '公开电话',
                        lead: '网格长',
                        households: '户数',
                      } as Record<string, string>
                    )[f]
                  }
                  <input
                    value={val}
                    required
                    onChange={(e) =>
                      set({
                        ...v,
                        [k]: v[k].map((r, j) => (j === i ? { ...r, [f]: e.target.value } : r)),
                      })
                    }
                  />
                </label>
              ))}
              <button
                type="button"
                className="btn ghost"
                onClick={() => set({ ...v, [k]: v[k].filter((_, j) => i !== j) })}
              >
                移除
              </button>
            </div>
          ))}
          <button
            className="btn ghost"
            type="button"
            onClick={() =>
              set({
                ...v,
                [k]: [
                  ...v[k],
                  k === 'cadres'
                    ? { av: '👤', name: '', phone: '', role: '' }
                    : { name: '', lead: '', households: '' },
                ],
              })
            }
          >
            新增
          </button>
        </div>
      ))}
      <button className="btn">保存</button> {msg}
    </form>
  );
}
