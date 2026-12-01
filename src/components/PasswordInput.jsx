import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import "./password-input.css";

export function PasswordInput({
  value,
  onChange,
  label,
  inputClassName = "s4-input",
  ...props
}) {
  const [visible, setVisible] = useState(false);
  return (
    <span className="password-input-control">
      <input
        {...props}
        className={inputClassName}
        aria-label={label}
        type={visible ? "text" : "password"}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
      <button
        type="button"
        className="s1-icon-button password-input-toggle"
        aria-label={`${visible ? "隐藏" : "显示"}${label}`}
        title={`${visible ? "隐藏" : "显示"}${label}`}
        aria-pressed={visible}
        onClick={() => setVisible((current) => !current)}
      >
        {visible ? <EyeOff size={16} /> : <Eye size={16} />}
      </button>
    </span>
  );
}
