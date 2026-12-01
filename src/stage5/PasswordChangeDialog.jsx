import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { PasswordInput } from "../components/PasswordInput";
import {
  changeDemoPassword,
  demoAccount,
  passwordIssue,
  verifyDemoPassword,
} from "../auth/auth-demo";
import { Button, FormField, Modal, StateBanner } from "../stage4/asset-ui";

export function PasswordChangeDialog({ close }) {
  const navigate = useNavigate();
  const [current, setCurrent] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const save = async () => {
    if (saving) return;
    setSaving(true);
    const next = {};
    if (!(await verifyDemoPassword(current)))
      next.current = "当前密码不正确，请重试";
    const issue = passwordIssue(password);
    if (issue) next.password = issue;
    else if (password === current) next.password = "新密码不能与当前密码相同";
    if (!confirm || confirm !== password)
      next.confirm = "两次输入的新密码不一致";
    setErrors(next);
    if (Object.keys(next).length) {
      setSaving(false);
      return;
    }
    await changeDemoPassword(password);
    setSaving(false);
    setCurrent("");
    setPassword("");
    setConfirm("");
    close();
    navigate("/login?method=email&password=changed");
  };
  return (
    <Modal
      open
      close={saving ? () => {} : close}
      title="修改密码"
      description="修改成功后，所有设备（包括当前设备）需要重新登录，并向登记邮箱发送安全通知。"
      footer={
        <>
          <Button onClick={close} disabled={saving}>
            取消
          </Button>
          <Button tone="primary" disabled={saving} onClick={save}>
            {saving ? "正在保存…" : "确认修改"}
          </Button>
        </>
      }
    >
      <div className="s4-detail-stack">
        <FormField label="当前密码" required error={errors.current}>
          <PasswordInput
            label="当前密码"
            autoComplete="current-password"
            value={current}
            onChange={setCurrent}
            aria-invalid={Boolean(errors.current)}
          />
        </FormField>
        <FormField label="新密码" required error={errors.password}>
          <PasswordInput
            label="新密码"
            autoComplete="new-password"
            value={password}
            onChange={setPassword}
            placeholder="8–128 个字符，避免常见弱密码"
            aria-invalid={Boolean(errors.password)}
          />
        </FormField>
        <FormField label="确认新密码" required error={errors.confirm}>
          <PasswordInput
            label="确认新密码"
            autoComplete="new-password"
            value={confirm}
            onChange={setConfirm}
            placeholder="再次输入新密码"
            aria-invalid={Boolean(errors.confirm)}
          />
        </FormField>
        <div>
          <Link className="s4-inline-link is-control" to="/forgot-password">
            忘记当前密码？
          </Link>
        </div>
        <StateBanner
          title="【原型说明，正式实现不展示】"
          description={`仅本地验证交互，初始演示密码 ${demoAccount.password}。同一页面内可用新密码重新登录，刷新恢复初始密码。不修改真实密码、不发送邮件或撤销真实会话；正式密码规则由研发统一落实。`}
        />
      </div>
    </Modal>
  );
}
