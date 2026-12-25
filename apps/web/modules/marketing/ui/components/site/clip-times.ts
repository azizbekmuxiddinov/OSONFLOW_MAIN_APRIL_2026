/** Written by the script that cuts the clips: when each step starts, in seconds. */
export const CLIP_TIMES = {
  aisetup: {
    en: { wide: [0, 5.2, 13.0], phone: [0, 5.2, 13.0] },
    uz: { wide: [0, 5.2, 12.9], phone: [0, 5.2, 12.9] },
    ru: { wide: [0, 5.2, 12.6], phone: [0, 5.2, 12.6] },
  },
  alerts: {
    en: { wide: [0, 4.9, 7.3], phone: [0, 4.9, 7.3] },
    uz: { wide: [0, 5.0, 7.3], phone: [0, 5.0, 7.3] },
    ru: { wide: [0, 4.9, 7.2], phone: [0, 4.9, 7.2] },
  },
  answers: {
    en: { wide: [0, 3.6, 7.6], phone: [0, 3.1, 7.1] },
    uz: { wide: [0, 3.9, 7.9], phone: [0, 3.4, 7.3] },
    ru: { wide: [0, 4.0, 8.0], phone: [0, 3.4, 7.3] },
  },
  bookings: {
    en: { wide: [0, 3.5], phone: [0, 2.9] },
    uz: { wide: [0, 3.5], phone: [0, 2.9] },
    ru: { wide: [0, 3.5], phone: [0, 2.9] },
  },
  calls: {
    en: { wide: [0, 3.5], phone: [0, 3.5] },
    uz: { wide: [0, 3.5], phone: [0, 3.5] },
    ru: { wide: [0, 3.5], phone: [0, 3.5] },
  },
  customers: {
    en: { wide: [0, 2.5, 4.7], phone: [0, 2.5, 4.7] },
    uz: { wide: [0, 2.5, 4.7], phone: [0, 2.5, 4.7] },
    ru: { wide: [0, 2.5, 4.7], phone: [0, 2.5, 4.7] },
  },
  followups: {
    en: { wide: [0, 3.5, 5.9], phone: [0, 3.5, 5.9] },
    uz: { wide: [0, 3.5, 5.9], phone: [0, 3.5, 5.9] },
    ru: { wide: [0, 3.5, 6.1], phone: [0, 3.5, 6.1] },
  },
  inbox: {
    en: { wide: [0, 4.2, 10.2], phone: [0, 3.9, 9.8] },
    uz: { wide: [0, 4.2, 10.1], phone: [0, 3.9, 9.7] },
    ru: { wide: [0, 4.2, 10.3], phone: [0, 3.9, 9.8] },
  },
  install: {
    en: { wide: [0, 3.7, 6.3], phone: [0, 3.7, 6.3] },
    uz: { wide: [0, 3.7, 6.3], phone: [0, 3.7, 6.3] },
    ru: { wide: [0, 3.7, 6.3], phone: [0, 3.7, 6.3] },
  },
  knowledge: {
    en: { wide: [0, 2.1, 6.1, 10.3], phone: [0, 2.1, 6.1, 10.3] },
    uz: { wide: [0, 2.1, 6.2, 10.4], phone: [0, 2.1, 6.2, 10.4] },
    ru: { wide: [0, 2.1, 6.0, 10.1], phone: [0, 2.1, 6.0, 10.1] },
  },
  leads: {
    en: { wide: [0, 3.0], phone: [0, 3.0] },
    uz: { wide: [0, 2.9], phone: [0, 2.9] },
    ru: { wide: [0, 2.9], phone: [0, 2.9] },
  },
  memory: {
    en: { wide: [0, 5.5], phone: [0, 5.5] },
    uz: { wide: [0, 5.5], phone: [0, 5.5] },
    ru: { wide: [0, 5.5], phone: [0, 5.5] },
  },
  orders: {
    en: { wide: [0, 3.0, 5.8], phone: [0, 4.1, 6.4] },
    uz: { wide: [0, 3.0, 5.8], phone: [0, 4.1, 6.5] },
    ru: { wide: [0, 3.0, 5.8], phone: [0, 4.1, 6.4] },
  },
  products: {
    en: { wide: [0, 2.3, 5.8], phone: [0, 2.3, 5.8] },
    uz: { wide: [0, 2.3, 5.7], phone: [0, 2.3, 5.7] },
    ru: { wide: [0, 2.3, 5.8], phone: [0, 2.3, 5.8] },
  },
  promo: {
    en: { wide: [0, 3.3, 5.4], phone: [0, 3.3, 5.4] },
    uz: { wide: [0, 3.3, 5.4], phone: [0, 3.3, 5.4] },
    ru: { wide: [0, 3.3, 5.4], phone: [0, 3.3, 5.4] },
  },
  reports: {
    en: { wide: [0, 2.3, 7.7], phone: [0, 3.2, 7] },
    uz: { wide: [0, 2.3, 7.7], phone: [0, 3.2, 7] },
    ru: { wide: [0, 2.3, 7.7], phone: [0, 3.2, 7] },
  },
  services: {
    en: { wide: [0, 7.1, 9.2], phone: [0, 7.1, 9.2] },
    uz: { wide: [0, 7.1, 9.2], phone: [0, 7.1, 9.2] },
    ru: { wide: [0, 7.3, 9.3], phone: [0, 7.3, 9.3] },
  },
  teach: {
    en: { wide: [0, 2.4, 4.5], phone: [0, 2.4, 4.5] },
    uz: { wide: [0, 2.4, 4.5], phone: [0, 2.4, 4.5] },
    ru: { wide: [0, 2.4, 4.5], phone: [0, 2.4, 4.5] },
  },
  telegram: {
    en: { wide: [0, 4.1, 6.3], phone: [0, 4.1, 6.3] },
    uz: { wide: [0, 4.1, 6.3], phone: [0, 4.1, 6.3] },
    ru: { wide: [0, 4.1, 6.5], phone: [0, 4.1, 6.5] },
  },
  tools: {
    en: { wide: [0, 1.9, 4.7], phone: [0, 1.9, 4.7] },
    uz: { wide: [0, 1.9, 4.7], phone: [0, 1.9, 4.7] },
    ru: { wide: [0, 1.9, 4.7], phone: [0, 1.9, 4.7] },
  },
  transfer: {
    en: { wide: [0, 3.4, 5.4], phone: [0, 3.4, 5.4] },
    uz: { wide: [0, 3.3, 5.4], phone: [0, 3.3, 5.4] },
    ru: { wide: [0, 3.3, 5.4], phone: [0, 3.3, 5.4] },
  },
  voice: {
    en: {
      wide: [3.2, 5.9, 9.5, 12.5, 19.1],
      phone: [3.2, 5.9, 9.5, 12.5, 19.1],
    },
    uz: {
      wide: [3.2, 6.8, 12.5, 15.2, 22.4],
      phone: [3.2, 6.8, 12.5, 15.2, 22.4],
    },
    ru: {
      wide: [3.3, 7.3, 11.1, 14.6, 20.1],
      phone: [3.3, 7.3, 11.1, 14.6, 20.1],
    },
  },
  voiceon: {
    en: { wide: [0, 4.0, 8.1], phone: [0, 4.0, 8.1] },
    uz: { wide: [0, 3.6, 7.7], phone: [0, 3.6, 7.7] },
    ru: { wide: [0, 3.6, 7.7], phone: [0, 3.6, 7.7] },
  },
  widget: {
    en: { wide: [0, 3.6, 10.2], phone: [0, 5.1, 9.8] },
    uz: { wide: [0, 3.6, 10.2], phone: [0, 5.1, 9.8] },
    ru: { wide: [0, 3.7, 10.3], phone: [0, 5.1, 9.7] },
  },
  workflow: {
    en: { wide: [0, 0.8, 3.0], phone: [0, 0.8, 3.0] },
    uz: { wide: [0, 0.8, 3.0], phone: [0, 0.8, 3.0] },
    ru: { wide: [0, 0.8, 3.0], phone: [0, 0.8, 3.0] },
  },
} as const

export type StepClip = keyof typeof CLIP_TIMES
