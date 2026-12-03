import createNextIntlPlugin from "next-intl/plugin";
import type { NextConfig } from "next";

// Static policy without nonces: a nonce would force every route to render dynamically.
// Next.js inlines its bootstrap and RSC payload scripts, and the server-rendered markup and
// the design system set inline style attributes, so scripts and styles keep 'unsafe-inline'.
// React needs 'unsafe-eval' only in development, to rebuild server error stacks.
function contentSecurityPolicy(development: boolean) {
  return [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline'${development ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    "connect-src 'self'",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}

const nextConfig: NextConfig = {
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          {
            key: "Content-Security-Policy",
            value: contentSecurityPolicy(process.env.NODE_ENV === "development"),
          },
          { key: "X-Frame-Options", value: "DENY" },
          // Not "no-referrer": it would send "Origin: null" on Server Action POSTs, which the
          // same-origin check rejects.
          { key: "Referrer-Policy", value: "same-origin" },
          {
            key: "Permissions-Policy",
            value:
              "camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()",
          },
          { key: "X-Content-Type-Options", value: "nosniff" },
        ],
      },
    ];
  },
  async redirects() {
    return [
      { source: "/dieta", destination: "/nutrition", permanent: true },
      { source: "/treino/atividade/:id", destination: "/workout/activity/:id", permanent: true },
      { source: "/treino", destination: "/workout", permanent: true },
    ];
  },
  agentRules: false,
  poweredByHeader: false,
  reactStrictMode: true,
};

export default createNextIntlPlugin()(nextConfig);
