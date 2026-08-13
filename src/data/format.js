const number = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 2, minimumFractionDigits: 2 });

export const seconds = (value) => `${number.format(value)} s`;
export const secondsPerMove = (value) => `${number.format(value)} s/move`;
export const movesPerHour = (value) => `${number.format(value)} moves/h`;
export const count = (value) => new Intl.NumberFormat('en-GB', { maximumFractionDigits: 0 }).format(value);
export const percent = (value) => `${value >= 0 ? '+' : ''}${number.format(value)}%`;
export const interval = (lower, upper, unit = '') => `${number.format(lower)} to ${number.format(upper)}${unit ? ` ${unit}` : ''}`;
export const clock = (value) => {
  const total = Math.max(0, Math.floor(value));
  const hours = String(Math.floor(total / 3600)).padStart(2, '0');
  const minutes = String(Math.floor((total % 3600) / 60)).padStart(2, '0');
  const secondsValue = String(total % 60).padStart(2, '0');
  return `${hours}:${minutes}:${secondsValue}`;
};
