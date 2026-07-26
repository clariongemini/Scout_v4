const nextConfig = {
  output: "standalone",
  serverExternalPackages: ["playwright"],
  outputFileTracingIncludes: {
    "/*": ["./.scraped/**/*"],
  },
};

export default nextConfig;
