import { Continent, Period } from "../data/periods";

export const groupEventsByType = (data: Period[]): Record<string, Period[]> => {
  const result = {} as Record<string, Period[]>;

  for (const period of data) {
    for (const type of period.type) {
      if (!result[type]) {
        result[type] = [];
      }
      result[type].push(period);
    }
  }

  return result;
};

export const groupEventsByRegion = (
  data: Period[]
): Record<string, Period[]> => {
  const result = {} as Record<string, Period[]>;

  for (const period of data) {
    for (const region of period.regions) {
      if (!result[region]) {
        result[region] = [];
      }
      result[region].push(period);
    }
  }

  return result;
};

export const groupEventsByContinent = (
  data: Period[]
): Record<Continent, Period[]> => {
  const result = {} as Record<Continent, Period[]>;

  for (const period of data) {
    for (const continent of period.continents) {
      if (!result[continent]) {
        result[continent] = [];
      }
      result[continent].push(period);
    }
  }

  return result;
};

export const groupEventsByFirstContinent = (
  data: Period[]
): Record<Continent, Period[]> => {
  const result = {} as Record<Continent, Period[]>;

  for (const period of data) {
    const continent = period.continents[0];
    if (!result[continent]) {
      result[continent] = [];
    }
    result[continent].push(period);
  }

  return result;
};
