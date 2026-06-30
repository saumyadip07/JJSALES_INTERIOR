export const math_round = (num) => {
  const convert = Math.round(num * 100) / 100;
  return convert;
};
