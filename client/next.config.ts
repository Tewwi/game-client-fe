import { networkInterfaces } from "node:os"
import { resolve } from "node:path"
import type { NextConfig } from "next"

function getLocalDevOrigins() {
  const origins = new Set(["localhost", "127.0.0.1"])
  for (const entries of Object.values(networkInterfaces())) {
    for (const entry of entries ?? []) {
      if (entry.family === "IPv4" && !entry.internal) {
        origins.add(entry.address)
      }
    }
  }
  return [...origins]
}

const nextConfig: NextConfig = {
  allowedDevOrigins: getLocalDevOrigins(),
  turbopack: { root: resolve(".") },
}

export default nextConfig
