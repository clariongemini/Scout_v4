const nextConfig = {
  output: "standalone",
  serverExternalPackages: ["playwright"],
  outputFileTracingIncludes: {
    "/*": ["./.scraped/**/*"],
  },
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "img.sofascore.com" },
    ],
  },
};

export default nextConfig;
