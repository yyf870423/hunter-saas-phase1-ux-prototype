import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Icon } from "../components/Icon";
import { PasswordInput } from "../components/PasswordInput";
import { AuthBrand, AuthField, AuthStatus } from "./auth-components";
import { demoAccount, validEmail, verifyDemoPassword } from "./auth-demo";
import "./auth.css";

const phonePattern = /^1[3-9]\d{9}$/;
const legalLinks = {
  terms: "https://www.boseekai.com/terms/",
  privacy: "https://www.boseekai.com/privacy/",
  dpa: "https://www.boseekai.com/dpa/",
};

function LegalConsentText() {
  return (
    <span>
      我已阅读并同意
      <a href={legalLinks.terms} target="_blank" rel="noreferrer">
        《服务条款》
      </a>
      <a href={legalLinks.dpa} target="_blank" rel="noreferrer">
        《数据处理协议》
      </a>
      ，并确认
      <a href={legalLinks.privacy} target="_blank" rel="noreferrer">
        《隐私政策》
      </a>
    </span>
  );
}

export function UserAuthPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [mode, setMode] = useState(
    params.get("method") === "email" ? "email" : "phone",
  );
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState("idle");
  const [notice, setNotice] = useState("");
  const [countdown, setCountdown] = useState(0);
  const [resendAt, setResendAt] = useState(0);
  const [challenge, setChallenge] = useState(null);
  const timer = useRef(null);
  const isRegister = mode === "register-phone";
  const isEmail = mode === "email";

  useEffect(() => {
    const title = document.title;
    document.title = "登录 Hunter";
    return () => {
      document.title = title;
      window.clearTimeout(timer.current);
    };
  }, []);
  useEffect(() => {
    if (!countdown) return;
    const timeout = window.setTimeout(
      () =>
        setCountdown(Math.max(0, Math.ceil((resendAt - Date.now()) / 1000))),
      1000,
    );
    return () => window.clearTimeout(timeout);
  }, [countdown, resendAt]);
  const switchMode = (next) => {
    setMode(next);
    setErrors({});
    setNotice("");
    setPassword("");
    setStatus("idle");
  };
  const requestCode = () => {
    if (!phonePattern.test(phone)) {
      setErrors({ phone: "请输入有效的 11 位手机号" });
      return;
    }
    setErrors({});
    setCountdown(60);
    setResendAt(Date.now() + 60_000);
    setChallenge({ phone, expires: Date.now() + 5 * 60_000 });
    setNotice(
      `【原型说明，正式实现不展示】未发送短信，演示验证码为 ${demoAccount.code}。`,
    );
  };
  const submit = async (event) => {
    event.preventDefault();
    if (status === "submitting") return;
    const next = {};
    if (isEmail) {
      if (!validEmail(email)) next.email = "请输入有效的邮箱地址";
      if (!password) next.password = "请输入密码";
      if (
        !Object.keys(next).length &&
        (email.trim().toLowerCase() !== demoAccount.email ||
          !(await verifyDemoPassword(password)))
      )
        next.password = "邮箱或密码不正确，请重试";
    } else {
      if (!phonePattern.test(phone)) next.phone = "请输入有效的 11 位手机号";
      if (!challenge || challenge.phone !== phone)
        next.code = "请先获取当前手机号的验证码";
      else if (Date.now() >= challenge.expires)
        next.code = "验证码已过期，请重新获取";
      else if (code !== demoAccount.code) next.code = "验证码不正确，请重试";
      if (isRegister && !name.trim()) next.name = "请输入你的姓名";
      if (isRegister && !agreed)
        next.agreed =
          "注册前需要同意《服务条款》《数据处理协议》并确认《隐私政策》";
    }
    setErrors(next);
    if (Object.keys(next).length) return;
    setStatus("submitting");
    timer.current = window.setTimeout(() => {
      setPassword("");
      setChallenge(null);
      navigate("/home");
    }, 650);
  };
  const tabKey = (event) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const next = ["ArrowLeft", "Home"].includes(event.key) ? "phone" : "email";
    switchMode(next);
    window.requestAnimationFrame(() =>
      document.getElementById(`auth-tab-${next}`)?.focus(),
    );
  };
  return (
    <main className="auth-page auth-user-page">
      <AuthBrand />
      <section className="auth-panel" aria-labelledby="auth-title">
        <div className="auth-panel-inner">
          {isRegister ? (
            <button
              type="button"
              className="auth-back"
              onClick={() => switchMode("phone")}
            >
              <Icon name="chevronLeft" />
              返回登录
            </button>
          ) : null}
          <div className="auth-heading">
            <span className="auth-kicker">
              {isRegister ? "CREATE ACCOUNT" : "WELCOME BACK"}
            </span>
            <h2 id="auth-title">
              {isRegister ? "注册 Hunter" : "登录 Hunter"}
            </h2>
            <p>
              {isRegister
                ? "创建账号后继续进入现有工作台。"
                : "选择一种方式回到你的任务。"}
            </p>
          </div>
          {params.get("password") === "changed" ? (
            <AuthStatus tone="success">
              密码已更新，请重新登录。原有所有设备需重新登录，并向登记邮箱发送安全通知。
            </AuthStatus>
          ) : null}
          {!isRegister ? (
            <div
              className="auth-tabs"
              role="tablist"
              aria-label="登录方式"
              data-mode={isEmail ? "email" : "phone"}
            >
              {[
                ["phone", "phone", "手机号登录", "手机号 + 验证码"],
                ["email", "mail", "邮箱登录", "邮箱 + 密码"],
              ].map(([value, icon, title, subtitle]) => (
                <button
                  id={`auth-tab-${value}`}
                  type="button"
                  role="tab"
                  key={value}
                  aria-selected={mode === value}
                  aria-controls="auth-panel-login"
                  tabIndex={mode === value ? 0 : -1}
                  className={mode === value ? "is-active" : ""}
                  onClick={() => switchMode(value)}
                  onKeyDown={tabKey}
                >
                  <span className="auth-tab-icon">
                    <Icon name={icon} />
                  </span>
                  <span className="auth-tab-copy">
                    <strong>{title}</strong>
                    <small>{subtitle}</small>
                  </span>
                </button>
              ))}
            </div>
          ) : null}
          <form
            className="auth-form"
            id="auth-panel-login"
            role={isRegister ? undefined : "tabpanel"}
            aria-label={isRegister ? "注册表单" : "登录表单"}
            onSubmit={submit}
            noValidate
          >
            {isRegister ? (
              <AuthField
                id="auth-name"
                label="姓名"
                autoComplete="name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="如何称呼你"
                error={errors.name}
              />
            ) : null}
            {isEmail ? (
              <>
                <AuthField
                  id="auth-email"
                  label="邮箱"
                  type="email"
                  autoComplete="username"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="请输入登录邮箱"
                  error={errors.email}
                />
                <AuthField
                  id="auth-password"
                  label="密码"
                  error={errors.password}
                  control={
                    <PasswordInput
                      id="auth-password"
                      label="密码"
                      autoComplete="current-password"
                      inputClassName="auth-password"
                      value={password}
                      onChange={setPassword}
                      aria-invalid={Boolean(errors.password)}
                      placeholder="请输入密码"
                    />
                  }
                />
                <div className="auth-recovery-action">
                  <button
                    type="button"
                    className="auth-back"
                    onClick={() => navigate("/forgot-password")}
                  >
                    忘记密码？
                  </button>
                </div>
              </>
            ) : (
              <>
                <AuthField
                  id="auth-phone"
                  label="手机号"
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel"
                  value={phone}
                  onChange={(event) =>
                    setPhone(event.target.value.replace(/\D/g, "").slice(0, 11))
                  }
                  placeholder="请输入 11 位手机号"
                  error={errors.phone}
                />
                <AuthField
                  id="auth-code"
                  label="验证码"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  value={code}
                  onChange={(event) =>
                    setCode(event.target.value.replace(/\D/g, "").slice(0, 6))
                  }
                  placeholder="6 位数字验证码"
                  error={errors.code}
                  action={
                    <button
                      type="button"
                      className="auth-code-button"
                      disabled={countdown > 0}
                      onClick={requestCode}
                    >
                      {countdown > 0 ? `${countdown}s 后重试` : "获取验证码"}
                    </button>
                  }
                />
              </>
            )}
            {notice ? <AuthStatus>{notice}</AuthStatus> : null}
            {isRegister ? (
              <label
                className={`auth-consent ${errors.agreed ? "has-error" : ""}`}
              >
                <input
                  type="checkbox"
                  checked={agreed}
                  onChange={(event) => setAgreed(event.target.checked)}
                />
                <span className="auth-checkbox">
                  <Icon name="check" size={13} />
                </span>
                <LegalConsentText />
                {errors.agreed ? (
                  <small role="alert">{errors.agreed}</small>
                ) : null}
              </label>
            ) : null}
            <button
              type="submit"
              className="auth-submit"
              disabled={status === "submitting"}
            >
              {status === "submitting"
                ? "正在进入…"
                : isRegister
                  ? "注册并进入 Hunter"
                  : "登录"}
              {status !== "submitting" ? <Icon name="chevronRight" /> : null}
            </button>
          </form>
          {!isRegister ? (
            <p className="auth-switch">
              还没有账号？{" "}
              <button
                type="button"
                onClick={() => switchMode("register-phone")}
              >
                注册账号
              </button>
            </p>
          ) : null}
          <nav className="auth-legal-links" aria-label="协议">
            <a href={legalLinks.terms} target="_blank" rel="noreferrer">
              服务条款
            </a>
            <a href={legalLinks.privacy} target="_blank" rel="noreferrer">
              隐私政策
            </a>
            <a href={legalLinks.dpa} target="_blank" rel="noreferrer">
              数据处理协议
            </a>
          </nav>
          <p className="auth-disclosure">
            【原型说明，正式实现不展示】仅本地演示，不发送短信或邮件，不创建或修改真实账号。
            {isEmail
              ? `演示邮箱 ${demoAccount.email}，初始密码 ${demoAccount.password}；修改后用新密码登录，刷新恢复初始密码。`
              : ""}
          </p>
        </div>
      </section>
    </main>
  );
}
