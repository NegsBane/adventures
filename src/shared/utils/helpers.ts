/**
 * String utility functions
 */
export const stringUtils = {
  capitalize: (str: string): string => 
    str.charAt(0).toUpperCase() + str.slice(1).toLowerCase(),

  truncate: (str: string, length: number, suffix = '...'): string => 
    str.length <= length ? str : str.slice(0, length) + suffix,

  kebabCase: (str: string): string => 
    str.replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase(),

  camelCase: (str: string): string => 
    str.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase()),

  slugify: (str: string): string => 
    str.toLowerCase()
       .replace(/[^\w\s-]/g, '')
       .replace(/[\s_-]+/g, '-')
       .replace(/^-+|-+$/g, '')
};

/**
 * Number utility functions
 */
export const numberUtils = {
  clamp: (value: number, min: number, max: number): number => 
    Math.min(Math.max(value, min), max),

  random: (min: number, max: number): number => 
    Math.floor(Math.random() * (max - min + 1)) + min,

  formatCurrency: (amount: number, currency = 'USD'): string => 
    new Intl.NumberFormat('en-US', { 
      style: 'currency', 
      currency 
    }).format(amount),

  round: (value: number, decimals = 2): number => 
    Math.round(value * Math.pow(10, decimals)) / Math.pow(10, decimals)
};

/**
 * Array utility functions
 */
export const arrayUtils = {
  unique: <T>(array: T[]): T[] => [...new Set(array)],

  groupBy: <T, K extends keyof T>(array: T[], key: K): Record<string, T[]> => 
    array.reduce((groups, item) => {
      const group = String(item[key]);
      groups[group] = groups[group] || [];
      groups[group].push(item);
      return groups;
    }, {} as Record<string, T[]>),

  shuffle: <T>(array: T[]): T[] => {
    const shuffled = [...array];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
  },

  chunk: <T>(array: T[], size: number): T[][] => {
    const chunks: T[][] = [];
    for (let i = 0; i < array.length; i += size) {
      chunks.push(array.slice(i, i + size));
    }
    return chunks;
  }
};

/**
 * Date utility functions
 */
export const dateUtils = {
  formatDate: (date: Date, locale = 'en-US'): string => 
    date.toLocaleDateString(locale),

  formatDateTime: (date: Date, locale = 'en-US'): string => 
    date.toLocaleString(locale),

  isToday: (date: Date): boolean => {
    const today = new Date();
    return date.toDateString() === today.toDateString();
  },

  daysBetween: (date1: Date, date2: Date): number => {
    const diffTime = Math.abs(date2.getTime() - date1.getTime());
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  }
};
