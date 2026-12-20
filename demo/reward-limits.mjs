export function roundedUnits(value) {
  return Math.round(value * 1000);
}

export function checkRewardWindows(
  rows,
  points,
  daily,
  weekly,
  clock = new Date(),
) {
  const start = new Date(clock);
  start.setUTCHours(0, 0, 0, 0);
  const day = start.toISOString();
  start.setUTCDate(start.getUTCDate() - ((start.getUTCDay() + 6) % 7));
  const week = start.toISOString();
  for (const [date, cap, label] of [
    [day, daily, "daily"],
    [week, weekly, "weekly"],
  ]) {
    if (cap == null) continue;
    const total = rows
      .filter((row) => row.reviewed_at >= date)
      .reduce(
        (units, row) => units + roundedUnits(Number(row.points)),
        roundedUnits(points),
      );
    if (total > roundedUnits(cap)) throw Error(label + " reward limit");
  }
}
