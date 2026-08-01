/** @type {import('next').NextConfig} */
const nextConfig = {
  typescript: { ignoreBuildErrors: false },
  experimental: {
    // photo import sends cropped face images + the contact sheet (base64) in one action
    serverActions: { bodySizeLimit: "16mb" },
  },
  webpack: (config, { dev }) => {
    // The project lives under ~/Documents (iCloud-synced), which corrupts webpack's
    // on-disk cache mid-write → CSS sometimes fails to emit. Use in-memory cache in dev
    // so there are no .pack.gz files for iCloud to mangle.
    if (dev) config.cache = { type: "memory" };
    return config;
  },
};
export default nextConfig;
