import type { Config } from 'tailwindcss'

const config: Config = {
  content: [
    './app/**/*.{ts,tsx}',
    './components/**/*.{ts,tsx}',
    './lib/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      // Paleta intencional: neutros como base, sem cores primárias forçadas.
      // O visual é definido pelas classes utilitárias — sem overrides de tema.
    },
  },
  plugins: [
    require('@tailwindcss/forms'),
  ],
}

export default config
