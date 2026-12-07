// Next.js reads .env.local only when the server starts, so say clearly at
// startup when a key the site needs is missing instead of failing at login.
for (const name of ["NEXT_PUBLIC_API_URL", "NEXT_PUBLIC_TURNSTILE_SITE_KEY"]) {
  if (!process.env[name]) {
    console.warn(
      `\n⚠  ${name} is not set. Add it to frontend/.env.local (or the host's environment variables) and restart the server.\n`
    );
  }
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  experimental: {
    agentUpgrade: false,
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          {
            key: "Permissions-Policy",
            value: "unload=*",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
