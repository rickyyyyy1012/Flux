/**
 * Likes in the user's Apple Music library.
 *
 * Apple Music API: PUT /v1/me/ratings/library-songs/{id} with `value: 1` adds a
 * like, and DELETE on the same path removes it. Apple has no endpoint that
 * lists ratings, so the Liked Songs page reads a local list and these calls
 * only keep Apple in step in the desktop host with a real account. The demo
 * never reaches this file, because its likes stay in the browser.
 */

import { cachedDeveloperToken } from './ipc'
import { music } from './musickit'

export async function setLibrarySongRating(
  librarySongId: string,
  liked: boolean,
): Promise<void> {
  const userToken = music.userToken
  const developerToken = cachedDeveloperToken()
  if (!librarySongId || !userToken || !developerToken) return

  try {
    await fetch(
      `https://api.music.apple.com/v1/me/ratings/library-songs/${encodeURIComponent(librarySongId)}`,
      {
        method: liked ? 'PUT' : 'DELETE',
        headers: {
          Authorization: `Bearer ${developerToken}`,
          'Music-User-Token': userToken,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: liked
          ? JSON.stringify({
              data: [{ id: librarySongId, type: 'library-songs', attributes: { value: 1 } }],
            })
          : undefined,
      },
    )
  } catch {
    // Offline or refused: the saved list still holds the like.
  }
}
