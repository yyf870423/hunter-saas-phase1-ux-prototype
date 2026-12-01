import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Icon } from "../components/Icon";
import { PasswordInput } from "../components/PasswordInput";
import { AuthBrand, AuthField, AuthStatus } from "./auth-components";
import {
  changeDemoPassword,
  demoAccount,
  passwordIssue,
  validEmail,
} from "./auth-demo";
import "./auth.css";

export function ForgotPasswordPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState({});
  const [challenge, setChallenge] = useState(null);
  const [countdown, setCountdown] = useState(0);
  const [resendAt, setResendAt] = useState(0);
  const [supportOpen, setSupportOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    const title = document.title;
    document.title = "找回密码 · Hunter";
    return () => {
      document.title = title;
    };
  }, []);
  useEffect(() => {
    if (!countdown) return;
    const timer = window.setTimeout(
      () =>
        setCountdown(Math.max(0, Math.ceil((resendAt - Date.now()) / 1000))),
      1000,
    );
    return () => window.clearTimeout(timer);
  }, [countdown, resendAt]);
  const requestCode = () => {
    if (!validEmail(email)) {
      setErrors({ email: "请输入有效的登录邮箱" });
      return;
    }
    setErrors({});
    setCode("");
    setCountdown(60);
    setResendAt(Date.now() + 60_000);
    setChallenge({
      email: email.trim().toLowerCase(),
      expires: Date.now() + 300_000,
      attempts: 0,
      verifiedUntil: 0,
    });
    setStep("code");
  };
  const submit = async (event) => {
    event.preventDefault();
    if (saving) return;
    if (step === "email") {
      requestCode();
      return;
    }
    if (step === "code") {
      if (!challenge || Date.now() >= challenge.expires) {
        setErrors({ code: "验证码已过期，请重新获取" });
        return;
      }
      if (challenge.attempts >= 5) {
        setErrors({ code: "尝试次数过多，请重新获取验证码" });
        return;
      }
      if (code !== demoAccount.code || challenge.email !== demoAccount.email) {
        setChallenge({ ...challenge, attempts: challenge.attempts + 1 });
        setErrors({ code: "验证码无效或已过期，请检查后重试" });
        return;
      }
      setChallenge({ ...challenge, verifiedUntil: Date.now() + 600_000 });
      setCode("");
      setErrors({});
      setStep("password");
      return;
    }
    if (!challenge?.verifiedUntil || Date.now() >= challenge.verifiedUntil) {
      setStep("email");
      setChallenge(null);
      setPassword("");
      setConfirm("");
      setErrors({ email: "验证已失效，请重新验证登录邮箱" });
      return;
    }
    const next = {};
    const issue = passwordIssue(password);
    if (issue) next.password = issue;
    if (confirm !== password || !confirm)
      next.confirm = "两次输入的新密码不一致";
    setErrors(next);
    if (Object.keys(next).length) return;
    setSaving(true);
    await changeDemoPassword(password);
    setSaving(false);
    setPassword("");
    setConfirm("");
    setChallenge(null);
    setStep("success");
  };
  return (
    <main className="auth-page auth-user-page">
      <AuthBrand />
      <section className="auth-panel" aria-labelledby="recovery-title">
        <div className="auth-panel-inner">
          <button
            type="button"
            className="auth-back"
            onClick={() => navigate("/login?method=email")}
          >
            <Icon name="chevronLeft" />
            返回登录
          </button>
          <div className="auth-heading">
            <span className="auth-kicker">ACCOUNT RECOVERY</span>
            <h2 id="recovery-title">
              {step === "success" ? "密码已重置" : "找回密码"}
            </h2>
            <p>
              {step === "email"
                ? "使用账号的登录邮箱完成验证。"
                : step === "code"
                  ? "验证登录邮箱后设置新密码。"
                  : step === "password"
                    ? "设置新密码后，所有设备需要重新登录。"
                    : "请使用新密码或原绑定手机号重新登录。"}
            </p>
          </div>
          {step === "success" ? (
            <>
              <AuthStatus tone="success">
                原密码及原有所有会话已失效，安全通知会发送至登记邮箱。账号、工作空间和业务资料保持不变。
              </AuthStatus>
              <button
                type="button"
                className="auth-submit"
                onClick={() => navigate("/login?method=email")}
              >
                返回登录
                <Icon name="chevronRight" />
              </button>
            </>
          ) : (
            <form className="auth-form" onSubmit={submit} noValidate>
              {step === "email" ? (
                <AuthField
                  id="recovery-email"
                  label="登录邮箱"
                  type="email"
                  autoComplete="username"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  error={errors.email}
                  placeholder="请输入登录邮箱"
                />
              ) : null}
              {step === "code" ? (
                <>
                  <AuthStatus>
                    如果该邮箱可用于找回，我们会向它发送验证码。请查看收件箱或垃圾邮件。
                  </AuthStatus>
                  <p className="auth-recovery-email">
                    {email.trim()}{" "}
                    <button
                      type="button"
                      className="auth-back"
                      onClick={() => {
                        setStep("email");
                        setChallenge(null);
                        setErrors({});
                      }}
                    >
                      更换邮箱
                    </button>
                  </p>
                  <AuthField
                    id="recovery-code"
                    label="邮箱验证码"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    value={code}
                    onChange={(event) =>
                      setCode(event.target.value.replace(/\D/g, "").slice(0, 6))
                    }
                    error={errors.code}
                    placeholder="请输入 6 位验证码"
                    action={
                      <button
                        type="button"
                        className="auth-code-button"
                        disabled={countdown > 0}
                        onClick={requestCode}
                      >
                        {countdown > 0 ? `${countdown}s 后重试` : "重新获取"}
                      </button>
                    }
                  />
                </>
              ) : null}
              {step === "password" ? (
                <>
                  <AuthField
                    id="recovery-password"
                    label="新密码"
                    error={errors.password}
                    control={
                      <PasswordInput
                        id="recovery-password"
                        label="新密码"
                        inputClassName="auth-password"
                        autoComplete="new-password"
                        value={password}
                        onChange={setPassword}
                        aria-invalid={Boolean(errors.password)}
                        placeholder="8–128 个字符，避免常见弱密码"
                      />
                    }
                  />
                  <AuthField
                    id="recovery-confirm"
                    label="确认新密码"
                    error={errors.confirm}
                    control={
                      <PasswordInput
                        id="recovery-confirm"
                        label="确认新密码"
                        inputClassName="auth-password"
                        autoComplete="new-password"
                        value={confirm}
                        onChange={setConfirm}
                        aria-invalid={Boolean(errors.confirm)}
                        placeholder="再次输入新密码"
                      />
                    }
                  />
                </>
              ) : null}
              <button type="submit" className="auth-submit" disabled={saving}>
                {saving
                  ? "正在保存…"
                  : step === "email"
                    ? "获取邮箱验证码"
                    : step === "code"
                      ? "验证并继续"
                      : "重置密码"}
                <Icon name="chevronRight" />
              </button>
            </form>
          )}
          {step !== "success" ? (
            <p className="auth-switch">
              无法完成验证？{" "}
              <button
                type="button"
                onClick={() => setSupportOpen((current) => !current)}
              >
                联系客服
              </button>
            </p>
          ) : null}
          {supportOpen ? (
            <AuthStatus>
              请先尝试原绑定手机号登录。人工恢复须可靠核验账号归属，无法核验时不能恢复；不会要求你提供密码或验证码。
            </AuthStatus>
          ) : null}
          <p className="auth-disclosure">
            【原型说明，正式实现不展示】仅本地演示，不发送邮件、不修改真实账号密码或撤销真实会话。演示邮箱{" "}
            {demoAccount.email}，验证码 {demoAccount.code}
            ；客服联系方式待产品补充。密码规则为原型占位，正式安全校验由研发统一落实。
          </p>
        </div>
      </section>
    </main>
  );
}
