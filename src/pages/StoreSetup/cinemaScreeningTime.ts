export function addScreeningMinutes(value: string, minutes: number) {
  if (!value) return "";
  const [date, time] = value.split("T");
  const [year, month, day] = date.split("-").map(Number);
  const [hour, minute] = time.split(":").map(Number);
  const result = new Date(
    Date.UTC(year, month - 1, day, hour, minute + minutes),
  );
  return [
    result.toISOString().slice(0, 10),
    result.toISOString().slice(11, 16),
  ].join("T");
}

export function localScreeningMinute(value: string) {
  const [date, time] = value.split("T");
  const [year, month, day] = date.split("-").map(Number);
  const [hour, minute] = time.split(":").map(Number);
  return Date.UTC(year, month - 1, day, hour, minute) / 60000;
}
