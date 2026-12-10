import tmdb from '../tmdbClient';
import { logServiceError } from './core';
import { normalizeResult, isBrowsableTitle } from './normalize';

function normalizeCredit(item, roleDepartment) {
  const withMediaType = item?.media_type
    ? item
    : {
        ...item,
        media_type: item?.first_air_date ? "tv" : item?.release_date ? "movie" : undefined,
      };
  if (!isBrowsableTitle(withMediaType)) return null;
  return {
    ...normalizeResult(withMediaType),
    roleDepartment,
  };
}

function dedupeByMediaAndId(list) {
  const seen = new Map();
  for (const item of list) {
    if (!item) continue;
    const key = `${item.mediaType || item.type || "movie"}-${item.tmdbId ?? item.id}`;
    if (!seen.has(key)) seen.set(key, item);
  }
  return [...seen.values()];
}

export const getPersonDetails = async (id) => {
  try {
    const [person, credits] = await Promise.all([
      tmdb(`/person/${id}`),
      tmdb(`/person/${id}/combined_credits`),
    ]);

    const sortedCast = [...(credits.cast || [])].sort(
      (a, b) => Number(b?.popularity || 0) - Number(a?.popularity || 0),
    );
    const sortedCrew = [...(credits.crew || [])].sort(
      (a, b) => Number(b?.popularity || 0) - Number(a?.popularity || 0),
    );

    const castCredits = dedupeByMediaAndId(
      sortedCast.map((c) => normalizeCredit(c, "Acting")).filter(Boolean),
    ).slice(0, 60);

    const crewCredits = dedupeByMediaAndId(
      sortedCrew
        .map((c) => normalizeCredit(c, c.department || c.job || "Production"))
        .filter(Boolean),
    ).slice(0, 60);

    // Combined filmography leads with whichever credits match the person's roles
    // (critical for directors, writers, creators and producers whose cast list is empty).
    const allCredits = dedupeByMediaAndId([...castCredits, ...crewCredits])
      .sort((a, b) => Number(b.popularity || 0) - Number(a.popularity || 0))
      .slice(0, 100);

    return {
      id: person.id,
      name: person.name,
      biography: person.biography,
      birthday: person.birthday,
      deathday: person.deathday,
      placeOfBirth: person.place_of_birth,
      profileUrl: person.profile_path ? `https://image.tmdb.org/t/p/w500${person.profile_path}` : null,
      knownFor: person.known_for_department || null,
      knownForDepartment: person.known_for_department || null,
      credits: allCredits,
      castCredits,
      crewCredits,
    };
  } catch (error) {
    logServiceError("getPersonDetails", error, { id });
    throw error;
  }
};