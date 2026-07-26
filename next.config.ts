const nextConfig = {
  output: "standalone",
  serverExternalPackages: ["playwright"],
  experimental: {
    outputFileTracingIncludes: {
      "/*": ["./.scraped/**/*"],
    },
  },
};

export default nextConfig;
