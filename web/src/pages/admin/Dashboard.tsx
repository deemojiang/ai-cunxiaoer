import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { req } from '../../api/client';
type Summary = {
  today: number;
  wait: number;
  doing: number;
  ok: number;
  cancelled: number;
  total: number;
  amount: number;
  counts: [string, number][];
};
export default function Dashboard() {
  const [data, set] = useState<Summary>();
  const [error, warn] = useState('');
  function refresh() {
    warn('');
    req<Summary>('/admin/overview', { signal: AbortSignal.timeout(12000) })
      .then(set)
      .catch(() => warn('概览暂时加载失败'));
  }
  useEffect(refresh, []);
  if (!data)
    return (
      <div role="status" className="admin-card">
        {error || '已登录，正在加载概览…'}
        {error && (
          <button className="btn" onClick={refresh}>
            重新加载
          </button>
        )}
      </div>
    );
  const { wait, doing, ok, today, cancelled, total, amount, counts } = data;
  return (
    <div>
      <h2 style={{ marginBottom: 16 }}>概览</h2>
      <div style={{ display: 'flex', gap: 12, marginBottom: 16 }}>
        <div className="admin-card" style={{ flex: 1 }}>
          <div style={{ color: '#8a8a8a', fontSize: 13 }}>待确认</div>
          <div style={{ fontSize: 28, fontWeight: 700, color: '#d98a00' }}>{wait}</div>
        </div>
        <div className="admin-card" style={{ flex: 1 }}>
          <div style={{ color: '#8a8a8a', fontSize: 13 }}>处理中</div>
          <div style={{ fontSize: 28, fontWeight: 700, color: '#2478d9' }}>{doing}</div>
        </div>
        <div className="admin-card" style={{ flex: 1 }}>
          <div style={{ color: '#8a8a8a', fontSize: 13 }}>已完成</div>
          <div style={{ fontSize: 28, fontWeight: 700, color: '#1f7a44' }}>{ok}</div>
        </div>
      </div>
      <div className="admin-card">
        <h3>办理统计</h3>
        <p>
          今日提交申请的设备 {today ?? '—'} 台 · 撤回或退回 {cancelled} 件（计入申请总数）
        </p>
        <p>
          办结率 {total ? ((100 * ok) / total).toFixed(1) + '%' : '暂无数据'} · 已办商城订单金额{' '}
          {amount.toFixed(2)} 元（非实收）
        </p>
        <p>{counts.map(([title, count]) => title + ' ' + count + ' 件').join(' · ')}</p>
      </div>
      <div className="admin-card">
        <h3>快捷入口</h3>
        <div style={{ display: 'flex', gap: 10 }}>
          <Link className="btn" to="/admin/orders">
            处理工单
          </Link>
          <Link className="btn ghost" to="/admin/village">
            维护村务
          </Link>
          <Link className="btn ghost" to="/admin/services">
            服务配置
          </Link>
          <Link className="btn ghost" to="/admin/knowledge">
            知识库
          </Link>
        </div>
      </div>
    </div>
  );
}
