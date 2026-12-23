// Shows the login popup over the whole site until a backend URL and
// password are stored. Not dismissible.

import { isLoggedIn, useAuth } from "../data/auth.ts";
import { LoginModal } from "./LoginModal.tsx";

export function LoginGate() {
  const auth = useAuth();
  if (isLoggedIn(auth)) return null;
  // `auth` here is either null (never logged in / logged out) or a
  // profile whose password was rejected: preselect it.
  return <LoginModal previous={auth} />;
}
