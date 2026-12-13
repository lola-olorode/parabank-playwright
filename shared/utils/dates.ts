/** ParaBank's transaction search takes dates as MM-dd-yyyy */
export function toParaBankDate(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(date.getMonth() + 1)}-${pad(date.getDate())}-${date.getFullYear()}`;
}

/**
 * A from/to window around today, a day either side. The server stamps
 * transactions with *its* date, which can differ from the test machine's
 * by a day near midnight depending on time zones.
 */
export function dateWindowAroundToday(now = new Date()): { from: string; to: string } {
  const day = 24 * 60 * 60 * 1000;
  return {
    from: toParaBankDate(new Date(now.getTime() - day)),
    to: toParaBankDate(new Date(now.getTime() + day)),
  };
}
