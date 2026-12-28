import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { api } from '../../api/client';

export default function LoginPage() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState('');
  const [pending, wait] = useState(false);
  const [slow, hint] = useState(false);
  const next = useLocation().state?.next;
  const nav = useNavigate();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (pending) return;
    if (!username.trim() || !password) {
      setErr('请填写用户名和密码');
      return;
    }
    wait(true);
    hint(false);
    const timer = window.setTimeout(() => hint(true), 2500);
    setErr('');
    try {
      const r = await api.adminLogin(username.trim(), password);
      localStorage.setItem('admin_token', r.token);
      nav(
        String(next)?.match(/^\/admin\/(orders|services|resources|village|knowledge)$/)?.[0] ||
          '/admin',
        { replace: true },
      );
    } catch (e2) {
      setErr(
        (e2 as Error).name === 'TimeoutError'
          ? '连接超时，请稍后重试'
          : e2 instanceof TypeError
            ? '网络连接失败，请检查网络后重试'
            : (e2 as Error).message,
      );
    } finally {
      clearTimeout(timer);
      wait(false);
      hint(false);
    }
  }

  return (
    <div className="admin-layout">
      <form className="login-box" onSubmit={submit}>
        <h2>管理后台登录</h2>
        <input
          autoComplete="username"
          disabled={pending}
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          placeholder="用户名"
        />
        <input
          autoComplete="current-password"
          disabled={pending}
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="密码"
        />
        {err && <div style={{ color: '#c0392b', fontSize: 13, marginBottom: 10 }}>{err}</div>}
        {slow && <p role="status">服务响应较慢，请稍候，无需重复提交。</p>}
        <button disabled={pending} className="btn" type="submit" style={{ width: '100%' }}>
          {pending ? '正在登录…' : '登录'}
        </button>
      </form>
    </div>
  );
}
