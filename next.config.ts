import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  outputFileTracingIncludes: {
    '/': ['./config/calendar.json', './calendar.json'],
    '/program': ['./config/calendar.json', './calendar.json'],
  },
};

export default nextConfig;
