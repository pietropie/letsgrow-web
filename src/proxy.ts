import { NextRequest, NextResponse } from "next/server";
import { REFRESH_COOKIE } from "@/lib/server/session";

/** Telas abertas sem sessão. Boas-vindas, entrar e criar conta mandam quem já entrou para o Início. */
const PUBLIC = ["/boas-vindas", "/comecar", "/conhecer", "/conhecer/diario", "/conhecer/bobby", "/seus-dados", "/instalar", "/entrar", "/criar-conta", "/confirmar-email", "/esqueci-a-senha", "/nova-senha", "/termos", "/privacidade", "/excluir-conta", "/offline"];
const GUEST_ONLY = ["/boas-vindas", "/comecar", "/entrar", "/criar-conta"];

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  if (pathname === "/cultivo") {
    const landing = new URL("/", process.env.LANDING_SITE_URL || "https://letsgrowapp.com.br");
    landing.search = search;
    return NextResponse.redirect(landing, 308);
  }
  const signedIn = Boolean(request.cookies.get(REFRESH_COOKIE)?.value);

  if (!signedIn && !PUBLIC.includes(pathname)) {
    // A raiz sem sessão abre as boas-vindas (como o app); qualquer outra tela pede para entrar e volta para ela.
    if (pathname === "/") return NextResponse.redirect(new URL("/boas-vindas", request.url));
    const login = new URL("/entrar", request.url);
    login.searchParams.set("de", pathname + search);
    return NextResponse.redirect(login);
  }
  if (signedIn && GUEST_ONLY.includes(pathname)) {
    // Já logado vindo de um plano da landing (criar conta ou entrar): segue direto para o plano escolhido.
    const params = request.nextUrl.searchParams;
    const back = params.get("de");
    const plan = params.get("plano");
    let next = "/";
    if (back && back.startsWith("/") && !back.startsWith("//")) next = back;
    else if (plan && /^[a-z_]{1,32}$/.test(plan)) {
      next = `/conta/planos?plano=${plan}&periodo=${params.get("periodo") === "yearly" ? "yearly" : "monthly"}`;
    }
    const target = new URL(next, request.url);
    // "/\\site" vira "//site" no parser de URL: só segue se continuar no mesmo domínio.
    return NextResponse.redirect(target.origin === request.nextUrl.origin ? target : new URL("/", request.url));
  }
  return NextResponse.next();
}

export const config = {
  // Fora: API do Next, arquivos do build e qualquer arquivo com extensão (ícones, manifest, sw.js).
  matcher: ["/((?!api|_next/static|_next/image|.*\\.[a-zA-Z0-9]+$).*)"],
};
