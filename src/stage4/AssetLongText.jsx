import ReactMarkdown from "react-markdown";
import { formatAssetLongText } from "./asset-long-text";

function SafeLink({ href, children }) {
  let safe = false;
  try {
    const url = new URL(href);
    safe = ["https:", "http:"].includes(url.protocol) && !url.username && !url.password;
  } catch { /* Untrusted or missing URL stays readable, not clickable. */ }
  return safe ? <a href={href} target="_blank" rel="noopener noreferrer">{children}</a> : <span>{children}</span>;
}

const components = {
  a: SafeLink,
  img: ({ alt }) => <span>{alt}</span>,
  h1: ({ children }) => <h4>{children}</h4>,
  h2: ({ children }) => <h4>{children}</h4>,
  h3: ({ children }) => <h4>{children}</h4>,
};

export function AssetLongText({ value, kind = "body" }) {
  return (
    <div className="s4-asset-long-text">
      <ReactMarkdown components={components}>{formatAssetLongText(value, kind)}</ReactMarkdown>
    </div>
  );
}
