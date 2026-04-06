import type { NextConfig } from 'next'

const config: NextConfig = {
  // Habilita React strict mode — detecta side effects e usos incorretos
  reactStrictMode: true,

  images: {
    remotePatterns: [
      // WhatsApp Cloud API — URLs de mídia
      { protocol: 'https', hostname: '*.fbcdn.net' },
      // Avatares de usuários (se usar upload próprio, adicionar seu bucket aqui)
      { protocol: 'https', hostname: '*.supabase.co' },
    ],
  },

  // Cabeçalhos de segurança para produção
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        ],
      },
      // Webhook: aceita apenas POST sem autenticação de sessão
      {
        source: '/api/webhooks/:path*',
        headers: [
          { key: 'Cache-Control', value: 'no-store' },
        ],
      },
    ]
  },
}

export default config
