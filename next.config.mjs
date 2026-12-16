/** @type {import('next').NextConfig} */
const nextConfig = {
  outputFileTracingIncludes: {
    "/*": ["./prisma/certs/isrgrootx1.pem"],
  },
};

export default nextConfig;
