const DEFAULT_THRESHOLD = 1 / 1000;
export const filterShortEvents = <T extends { start: Date; end: Date }>(
  events: T[],
  {
    min,
    max,
    threshold = DEFAULT_THRESHOLD,
  }: { min: Date; max: Date; threshold?: number }
): [T[], T[]] => {
  // A fraction of the total timeline interval.
  const duration = (max.getTime() - min.getTime()) * threshold;
  return events.reduce(
    (acc, event) => {
      const [short, long] = acc;
      const eventDuration = event.end.getTime() - event.start.getTime();
      if (eventDuration > duration) {
        long.push(event);
      } else {
        short.push(event);
      }
      return [short, long];
    },
    [[], []] as [T[], T[]]
  );
};
