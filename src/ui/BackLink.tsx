// Top-of-page back link that returns to wherever you came from, same as the
// browser's back button. `to` and `label` are only for a page opened
// directly (shared link, new tab), when there is nothing to go back to,
// or when the caller sets followHistory to false.
// Use historyLabel when the caller knows which page is behind it.

import { Link, useNavigate } from "react-router-dom";

export function BackLink({ to, label, historyLabel = "Back", followHistory = true }: {
  to: string;
  label: string;
  historyLabel?: string;
  followHistory?: boolean;
}) {
  const navigate = useNavigate();
  const className =
    "-mx-2 inline-flex min-h-11 items-center rounded-sm px-2 text-sm text-text-muted transition-colors hover:text-accent";
  // React Router numbers its history entries; 0 is the first page opened.
  if (followHistory && (window.history.state?.idx ?? 0) > 0)
    return (
      <button type="button" onClick={() => navigate(-1)} className={className}>
        ← {historyLabel}
      </button>
    );
  return (
    <Link to={to} className={className}>
      ← {label}
    </Link>
  );
}
