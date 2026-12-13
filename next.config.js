/** @type {import('next').NextConfig} */
const nextConfig = {
  webpack: (config) => {
    // Suppress Leaflet's self._getIconUrl warning that breaks in SSR
    config.resolve.alias = {
      ...config.resolve.alias,
    };
    return config;
  },
};
module.exports = nextConfig;
