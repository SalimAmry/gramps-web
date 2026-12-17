/* The review list of changes that relatives made: who may review, and the
revision whose undo should be recorded as a review. */

import {fireEvent} from './util.js'

export const REVIEWS_URL = '/api/transactions/reviews/'

// The id of the revision that was opened from the review list, so that
// undoing it there is recorded and leads back to the list
let openedFromReviews = null

export function openRevisionFromReviews(transactionId) {
  openedFromReviews = Number(transactionId)
}

export function takeOpenedFromReviews(transactionId) {
  const opened = openedFromReviews === Number(transactionId)
  if (opened) {
    openedFromReviews = null
  }
  return opened
}

// Records that the given revisions were looked at. Returns the API result.
export async function markReviewed(appState, transactionIds, outcome) {
  const result = await appState.apiPost(
    REVIEWS_URL,
    {transaction_ids: transactionIds, outcome},
    {saving: false, dbChanged: false}
  )
  fireEvent(window, 'reviews:changed')
  return result
}
