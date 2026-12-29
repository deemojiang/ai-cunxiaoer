import './login.css';
import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { api } from '../../api/client';

export default function LoginPage() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState('');
  const [pending, wait] = useState(false);
  const [slow, hint] = useState(false);
  const [visible, reveal] = useState(false);
  const next = useLocation().state?.next;
  const nav = useNavigate();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (pending) return;
    if (!username.trim() || !password) {
      setErr('请填写用户名和密码');
      return;
    }
    if (
      Array.from(password).length < 8 ||
      [/[0-9]/, /[A-Z]/, /[a-z]/, /[\p{P}\p{S}]/u].filter((t) => t.test(password)).length < 2
    ) {
      setErr('密码至少 8 位，需包含数字、大写字母、小写字母、符号中的至少两类');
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
    <main className="village-login">
      <form className="access-panel" onSubmit={submit} onChange={() => setErr('')}>
        <div className="login-brand">
          <svg viewBox="0 0 40 32" width="34" aria-hidden="true">
            <circle cx="29" cy="8" r="6" fill="#ffad34" />
            <path fill="currentColor" d="M0 28 13 5Q16 1 19 6L26 18 30 13 40 29Q19 21 0 28Z" />
            <path d="M1 31Q20 24 38 31" stroke="#36b7bc" strokeWidth="2" fill="none" />
          </svg>
          未来乡村
        </div>
        <h1>AI 村小二管理后台</h1>
        <label htmlFor="account">管理员账号</label>
        <input
          id="account"
          autoComplete="username"
          disabled={pending}
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          placeholder="用户名"
        />
        <label htmlFor="password">登录密码</label>
        <div className="secret-field">
          <input
            id="password"
            autoComplete="current-password"
            disabled={pending}
            type={visible ? 'text' : 'password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="密码"
            aria-describedby="password-rule"
          />
          <button
            type="button"
            aria-label={visible ? '隐藏密码' : '显示密码'}
            onClick={() => reveal(!visible)}
          >
            <svg
              width="21"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              aria-hidden="true"
            >
              <path d="M2 12Q12 -3 22 12Q12 27 2 12Z" />
              <circle cx="12" cy="12" r="3" />
              {visible && <path d="M3 3L21 21" />}
            </svg>
          </button>
        </div>
        <p id="password-rule" role={err ? 'alert' : 'status'} className={err ? 'login-error' : ''}>
          {err ||
            (slow
              ? '服务响应较慢，请稍候，无需重复提交。'
              : '至少 8 位，数字、大写字母、小写字母、符号中任选两类。')}
        </p>
        <button disabled={pending} type="submit" className="login-submit">
          {pending ? '正在登录…' : '登录'}
        </button>
        <a href="/">← 返回村民端</a>
      </form>
    </main>
  );
}
