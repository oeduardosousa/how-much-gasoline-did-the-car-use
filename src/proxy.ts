import createMiddleware from "next-intl/middleware";
import { routing } from "./i18n/routing";

// Picks the browser language when it is pt/es/en, otherwise pt-BR, and keeps
// the choice in a cookie once the user switches.
export default createMiddleware(routing);

export const config = {
  matcher: ["/((?!api|_next|_vercel|.*\\..*).*)"],
};
