import type { NextConfig } from 'next'
import path from 'path'
import { fileURLToPath } from 'url'
import { config as dotenvConfig } from 'dotenv'
import { loadEnvConfig } from '@next/env'

const diretorioFrontend = path.dirname(fileURLToPath(import.meta.url))
const diretorioRaiz = path.resolve(diretorioFrontend, '..')
const caminhoEnv = path.join(diretorioRaiz, '.env')

dotenvConfig({ path: caminhoEnv })
const { combinedEnv } = loadEnvConfig(diretorioRaiz, false)

const urlPublicaDaApi =
  combinedEnv.NEXT_PUBLIC_API_URL?.trim() ||
  process.env.NEXT_PUBLIC_API_URL?.trim() ||
  ''

const destinoApiInterno =
  combinedEnv.API_PROXY_DESTINO?.trim() ||
  process.env.API_PROXY_DESTINO?.trim() ||
  `http://127.0.0.1:${combinedEnv.PORT?.trim() || process.env.PORT?.trim() || '8886'}`

const buildDeProducao = process.env.NODE_ENV === 'production'

if (
  buildDeProducao &&
  (!urlPublicaDaApi ||
    urlPublicaDaApi.includes('localhost') ||
    urlPublicaDaApi.includes('127.0.0.1'))
) {
  throw new Error(
    `Build de produ????o bloqueado: NEXT_PUBLIC_API_URL="${urlPublicaDaApi || '(vazia)'}" em ${caminhoEnv}. ` +
      'Use a URL p??blica com /api (ex.: https://erp.avadesk.com.br/api).'
  )
}

const nextConfig: NextConfig = {
  outputFileTracingRoot: diretorioFrontend,
  // Default do proxy interno do Next ?? 30s (hardcoded). As opera????es longas
  // (sync Focus, confer??ncia por IA) j?? respondem 202 e s??o acompanhadas por
  // poll em /jobs/:id, mas a margem cobre uploads grandes e relat??rios em PDF.
  experimental: {
    proxyTimeout: 200_000,
  },
  env: {
    NEXT_PUBLIC_API_URL: urlPublicaDaApi || process.env.NEXT_PUBLIC_API_URL,
    NEXT_PUBLIC_APP_URL:
      combinedEnv.NEXT_PUBLIC_APP_URL?.trim() ||
      process.env.NEXT_PUBLIC_APP_URL,
    ERP_TEMPO_TRANSICAO_TELAS_MS:
      combinedEnv.ERP_TEMPO_TRANSICAO_TELAS_MS?.trim() ||
      process.env.ERP_TEMPO_TRANSICAO_TELAS_MS,
  },
  webpack: (config) => {
    config.resolve.alias = {
      ...config.resolve.alias,
      '@versao-sistema': path.join(diretorioRaiz, 'versao-sistema.json'),
    }
    return config
  },
  async rewrites() {
    return [
      {
        source: '/api/:path*',
        destination: `${destinoApiInterno}/:path*`,
      },
      {
        source: '/uploads/:path*',
        destination: `${destinoApiInterno}/uploads/:path*`,
      },
    ]
  },
}

export default nextConfig
