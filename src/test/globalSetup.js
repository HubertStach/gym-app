// Fixed DST-observing zone so date tests (toDateKey, DST boundaries) are deterministic on any machine.
module.exports = () => {
  process.env.TZ = 'Europe/Warsaw';
};
