/** @type {import('next').NextConfig} */
const nextConfig = {
  serverExternalPackages: ["better-sqlite3", "pdfkit"],
  poweredByHeader: false,
};
export default nextConfig;
