const nextConfig = {
  reactStrictMode: true,
  devIndicators: false,
  output: "export",
  images: {
    unoptimized: true,
  },
  experimental: {
    // Habilita src/app/global-not-found.tsx: con dos layouts raíz no hay otro
    // sitio del que colgar una 404 con su <html>, su título y su fuente.
    globalNotFound: true,
  },
};

export default nextConfig;
